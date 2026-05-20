import type { SceneExport, SceneMeta, Shape } from '../types';
import { normalizeShape, normalizeToken } from '../types';
import { DEFAULT_GRID, scene } from './scene.svelte';
import { publishCurrentScene } from '../sharing/host';

// localStorage keys: index of scenes + pointer to the currently-open one.
//
// Names are kept under the project's historical slug (vtt-simple) on
// purpose — renaming would orphan existing users' data. The product is
// branded Table Forge but the storage layer still lives under the old
// names. Same applies to IDB_NAME below.
const SCENES_INDEX_KEY = 'vtt-simple:scene-index';
const ACTIVE_SCENE_KEY = 'vtt-simple:active-scene-id';

// Legacy (single-scene) keys; kept only for one-time migration on boot.
const LEGACY_LS_KEY = 'vtt-simple:scene';
const LEGACY_IDB_STORE = 'map';
const LEGACY_IDB_KEY = 'current';

const IDB_NAME = 'vtt-simple';
const IDB_SCENES_STORE = 'scenes';
const IDB_VERSION = 2;

interface PersistedScene {
	id: string;
	name: string;
	updatedAt: number;
	data: SceneExport;
}

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(IDB_NAME, IDB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(IDB_SCENES_STORE)) {
				db.createObjectStore(IDB_SCENES_STORE);
			}
			// The legacy 'map' store (if any) is left intact so we can read it
			// during migration on first open after the upgrade.
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

async function idbGetScene(id: string): Promise<PersistedScene | null> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(IDB_SCENES_STORE, 'readonly');
		const req = tx.objectStore(IDB_SCENES_STORE).get(id);
		req.onsuccess = () => resolve((req.result as PersistedScene | undefined) ?? null);
		req.onerror = () => reject(req.error);
	});
}

async function idbPutScene(p: PersistedScene): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(IDB_SCENES_STORE, 'readwrite');
		tx.objectStore(IDB_SCENES_STORE).put(p, p.id);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
}

async function idbDeleteScene(id: string): Promise<void> {
	const db = await openDb();
	return new Promise((resolve, reject) => {
		const tx = db.transaction(IDB_SCENES_STORE, 'readwrite');
		tx.objectStore(IDB_SCENES_STORE).delete(id);
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
}

async function idbGetLegacyMap(): Promise<string | null> {
	const db = await openDb();
	if (!db.objectStoreNames.contains(LEGACY_IDB_STORE)) return null;
	return new Promise((resolve, reject) => {
		const tx = db.transaction(LEGACY_IDB_STORE, 'readonly');
		const req = tx.objectStore(LEGACY_IDB_STORE).get(LEGACY_IDB_KEY);
		req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
		req.onerror = () => reject(req.error);
	});
}

function emptySceneExport(): SceneExport {
	return {
		version: 1,
		mapImageDataUrl: null,
		mapWidth: 0,
		mapHeight: 0,
		mapScaleX: 1,
		mapScaleY: 1,
		grid: { ...DEFAULT_GRID },
		tokens: [],
		shapes: [],
		shapesVisible: true
	};
}

function readSceneIndex(): SceneMeta[] {
	try {
		const raw = localStorage.getItem(SCENES_INDEX_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string')
			.map((x) => ({ id: x.id, name: x.name }));
	} catch {
		return [];
	}
}

function writeSceneIndex(index: SceneMeta[]) {
	localStorage.setItem(SCENES_INDEX_KEY, JSON.stringify(index));
}

function readActiveSceneId(): string | null {
	const v = localStorage.getItem(ACTIVE_SCENE_KEY);
	return typeof v === 'string' && v.length > 0 ? v : null;
}

function writeActiveSceneId(id: string | null) {
	if (id === null) localStorage.removeItem(ACTIVE_SCENE_KEY);
	else localStorage.setItem(ACTIVE_SCENE_KEY, id);
}

function applySceneToStore(data: SceneExport) {
	scene.loadExport({
		...data,
		tokens: (data.tokens ?? []).map((t) => normalizeToken({ ...t })),
		shapes: (data.shapes ?? [])
			.map((s) => normalizeShape({ ...s }))
			.filter((s): s is Shape => s !== null)
	} as SceneExport);
}

// Builds a PersistedScene record from whatever is currently in the store.
//
// JSON.parse(JSON.stringify(...)) deeply unwraps Svelte-5 proxies into
// plain objects. Without it, IndexedDB's structuredClone fails on nested
// arrays (trackers, freehand points) with DataCloneError — the shallow
// spread inside toExport() only flattens the top level. Every scene field
// is JSON-serializable (map as base64, plus numbers/strings).
function snapshotActive(): PersistedScene | null {
	if (!scene.activeSceneId) return null;
	const meta = scene.scenes.find((s) => s.id === scene.activeSceneId);
	if (!meta) return null;
	return {
		id: meta.id,
		name: meta.name,
		updatedAt: Date.now(),
		data: JSON.parse(JSON.stringify(scene.toExport())) as SceneExport
	};
}

async function migrateLegacyIfPresent(): Promise<PersistedScene | null> {
	const legacyLsRaw = localStorage.getItem(LEGACY_LS_KEY);
	const legacyMap = await idbGetLegacyMap();
	if (!legacyLsRaw && !legacyMap) return null;

	let legacy: Partial<SceneExport> = {};
	if (legacyLsRaw) {
		try {
			legacy = JSON.parse(legacyLsRaw) as Partial<SceneExport>;
		} catch {
			legacy = {};
		}
	}

	const p: PersistedScene = {
		id: crypto.randomUUID(),
		name: 'Сцена 1',
		updatedAt: Date.now(),
		data: {
			version: 1,
			mapImageDataUrl: legacyMap,
			mapWidth: legacy.mapWidth ?? 0,
			mapHeight: legacy.mapHeight ?? 0,
			mapScaleX:
				typeof legacy.mapScaleX === 'number' && legacy.mapScaleX > 0 ? legacy.mapScaleX : 1,
			mapScaleY:
				typeof legacy.mapScaleY === 'number' && legacy.mapScaleY > 0 ? legacy.mapScaleY : 1,
			grid: { ...DEFAULT_GRID, ...(legacy.grid ?? {}) },
			tokens: Array.isArray(legacy.tokens) ? legacy.tokens : [],
			shapes: Array.isArray(legacy.shapes) ? legacy.shapes : [],
			shapesVisible: typeof legacy.shapesVisible === 'boolean' ? legacy.shapesVisible : true
		}
	};
	await idbPutScene(p);
	writeSceneIndex([{ id: p.id, name: p.name }]);
	writeActiveSceneId(p.id);
	// Leave the legacy LS entry around in case this migration needs to be
	// re-run. It gets ignored once the new index is present.
	return p;
}

let saveTimer: number | null = null;

/**
 * Debounced persistence of the active scene to IndexedDB. Updates to the
 * scene metadata (name) are written separately via renameScene().
 */
export function saveSceneToStorage() {
	if (saveTimer !== null) clearTimeout(saveTimer);
	saveTimer = window.setTimeout(() => {
		saveTimer = null;
		void persist();
	}, 150);
}

async function persist(): Promise<void> {
	let snap: PersistedScene | null = null;
	try {
		snap = snapshotActive();
		if (!snap) return;
		await idbPutScene(snap);
	} catch (err) {
		console.warn('[table-forge] persist failed', err);
		return;
	}
	// Publish in a separate try so a relay failure can't roll back the
	// IDB write that already succeeded.
	try {
		publishCurrentScene();
	} catch (err) {
		console.warn('[table-forge] publish failed', err);
	}
}

/**
 * Forces any pending debounced save to run immediately. Call this before
 * switching scenes so the outgoing scene's latest edits land in IDB.
 */
export async function flushSave(): Promise<void> {
	if (saveTimer !== null) {
		clearTimeout(saveTimer);
		saveTimer = null;
	}
	await persist();
}

export async function loadSceneFromStorage(): Promise<void> {
	try {
		let index = readSceneIndex();
		let activeId = readActiveSceneId();

		// No new-format index yet — either first run or upgrade from the
		// single-scene format. Migrate if possible, else create an empty scene.
		if (index.length === 0) {
			const migrated = await migrateLegacyIfPresent();
			if (migrated) {
				index = [{ id: migrated.id, name: migrated.name }];
				activeId = migrated.id;
				applySceneToStore(migrated.data);
			} else {
				const id = crypto.randomUUID();
				const name = 'Сцена 1';
				const p: PersistedScene = {
					id,
					name,
					updatedAt: Date.now(),
					data: emptySceneExport()
				};
				await idbPutScene(p);
				index = [{ id, name }];
				activeId = id;
				writeSceneIndex(index);
				writeActiveSceneId(id);
				applySceneToStore(p.data);
			}
			scene.scenes = index;
			scene.activeSceneId = activeId;
			return;
		}

		// Normal path: load the recorded active scene. Guard against the
		// activeId pointing at a deleted record.
		if (!activeId || !index.some((s) => s.id === activeId)) {
			activeId = index[0].id;
			writeActiveSceneId(activeId);
		}

		const p = await idbGetScene(activeId);
		if (p) {
			applySceneToStore(p.data);
		} else {
			// Index said a scene existed, IDB didn't have it — odd. Fall back
			// to an empty scene under the same id.
			applySceneToStore(emptySceneExport());
		}
		scene.scenes = index;
		scene.activeSceneId = activeId;
	} catch (err) {
		console.warn('[table-forge] load failed', err);
	}
}

// --- multi-scene CRUD ---

export async function switchScene(id: string): Promise<void> {
	if (id === scene.activeSceneId) return;
	await flushSave();
	const p = await idbGetScene(id);
	if (!p) {
		console.warn('[table-forge] scene not found in IDB', id);
		return;
	}
	scene.activeSceneId = id;
	writeActiveSceneId(id);
	applySceneToStore(p.data);
	publishCurrentScene({ force: true });
}

export async function createScene(name?: string): Promise<SceneMeta> {
	await flushSave();
	const id = crypto.randomUUID();
	const sceneName = name?.trim() || `Сцена ${scene.scenes.length + 1}`;
	const p: PersistedScene = {
		id,
		name: sceneName,
		updatedAt: Date.now(),
		data: emptySceneExport()
	};
	await idbPutScene(p);
	const next = [...scene.scenes, { id, name: sceneName }];
	scene.scenes = next;
	writeSceneIndex(next);
	scene.activeSceneId = id;
	writeActiveSceneId(id);
	applySceneToStore(p.data);
	publishCurrentScene({ force: true });
	return { id, name: sceneName };
}

export async function renameScene(id: string, name: string): Promise<void> {
	const trimmed = name.trim();
	if (!trimmed) return;
	const next = scene.scenes.map((s) => (s.id === id ? { ...s, name: trimmed } : s));
	scene.scenes = next;
	writeSceneIndex(next);
	const p = await idbGetScene(id);
	if (p) await idbPutScene({ ...p, name: trimmed, updatedAt: Date.now() });
}

export async function deleteScene(id: string): Promise<void> {
	// Refuse to delete the active scene or the last remaining one.
	if (id === scene.activeSceneId) return;
	if (scene.scenes.length <= 1) return;
	const next = scene.scenes.filter((s) => s.id !== id);
	scene.scenes = next;
	writeSceneIndex(next);
	await idbDeleteScene(id);
}

// --- import / export (active scene only) ---

export function downloadScene(): void {
	const json = JSON.stringify(scene.toExport(), null, 2);
	const blob = new Blob([json], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `scene-${new Date().toISOString().slice(0, 10)}.json`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

export async function importSceneFromFile(file: File): Promise<void> {
	const text = await file.text();
	const data = JSON.parse(text) as SceneExport;
	if (!data || data.version !== 1) {
		throw new Error('Неподдерживаемая версия сцены');
	}
	scene.loadExport(data);
	saveSceneToStorage();
}
