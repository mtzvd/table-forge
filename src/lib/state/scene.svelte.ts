import type {
	DrawingTool,
	GridConfig,
	SceneExport,
	SceneMeta,
	Shape,
	ShapeInput,
	Token,
	Tracker
} from '../types';
import { normalizeShape, normalizeToken } from '../types';

export const DEFAULT_GRID: GridConfig = {
	type: 'square',
	hexOrientation: 'pointy',
	size: 60,
	offsetX: 0,
	offsetY: 0,
	color: '#e8e8ea',
	opacity: 0.35,
	visible: true,
	snap: true
};

function cloneGrid(g: GridConfig): GridConfig {
	return { ...g };
}

class SceneStore {
	mapImage = $state<string | null>(null);
	mapWidth = $state(0);
	mapHeight = $state(0);
	mapScaleX = $state(1);
	mapScaleY = $state(1);
	grid = $state<GridConfig>(cloneGrid(DEFAULT_GRID));
	tokens = $state<Token[]>([]);
	shapes = $state<Shape[]>([]);
	shapesVisible = $state(true);

	// Multi-scene bookkeeping. The store always reflects exactly one active
	// scene at a time; `scenes` is the short index rendered in the switcher,
	// `activeSceneId` is which record in IDB we persist to.
	scenes = $state<SceneMeta[]>([]);
	activeSceneId = $state<string | null>(null);

	// Network role of the current tab. 'solo' — local-only; 'host' — GM is
	// sharing the scene through the relay; 'guest' — viewing a host's stream.
	networkRole = $state<'solo' | 'host' | 'guest'>('solo');
	sessionCode = $state<string | null>(null);
	selectedTokenId = $state<string | null>(null);
	editingTokenId = $state<string | null>(null);
	pendingDeleteTokenId = $state<string | null>(null);
	selectedShapeId = $state<string | null>(null);

	// Session-only state (not serialized)
	drawingMode = $state(false);
	activeTool = $state<DrawingTool>('pen');
	drawingStyle = $state({
		color: '#c94a4a',
		strokeWidth: 3,
		opacity: 1,
		fontSize: 18,
		ovalFilled: false
	});

	selectedToken = $derived(
		this.selectedTokenId
			? (this.tokens.find((t) => t.id === this.selectedTokenId) ?? null)
			: null
	);

	editingToken = $derived(
		this.editingTokenId
			? (this.tokens.find((t) => t.id === this.editingTokenId) ?? null)
			: null
	);

	pendingDeleteToken = $derived(
		this.pendingDeleteTokenId
			? (this.tokens.find((t) => t.id === this.pendingDeleteTokenId) ?? null)
			: null
	);

	selectedShape = $derived(
		this.selectedShapeId
			? (this.shapes.find((s) => s.id === this.selectedShapeId) ?? null)
			: null
	);

	setMap(dataUrl: string, width: number, height: number) {
		this.mapImage = dataUrl;
		this.mapWidth = width;
		this.mapHeight = height;
		this.mapScaleX = 1;
		this.mapScaleY = 1;
	}

	clearMap() {
		this.mapImage = null;
		this.mapWidth = 0;
		this.mapHeight = 0;
		this.mapScaleX = 1;
		this.mapScaleY = 1;
		this.tokens = [];
		this.shapes = [];
		this.selectedTokenId = null;
		this.editingTokenId = null;
		this.pendingDeleteTokenId = null;
		this.selectedShapeId = null;
	}

	setDrawingMode(on: boolean) {
		this.drawingMode = on;
		if (on) {
			this.selectedTokenId = null;
			this.editingTokenId = null;
		} else {
			this.activeTool = 'select';
		}
	}

	setActiveTool(tool: DrawingTool) {
		this.activeTool = tool;
	}

	addShape(shape: ShapeInput): Shape {
		const s = { ...shape, id: crypto.randomUUID() } as Shape;
		this.shapes.push(s);
		return s;
	}

	selectShape(id: string | null) {
		this.selectedShapeId = id;
	}

	updateShape(id: string, patch: Partial<Shape>) {
		const s = this.shapes.find((s) => s.id === id);
		if (s) Object.assign(s, patch);
	}

	deleteShape(id: string) {
		this.shapes = this.shapes.filter((s) => s.id !== id);
		if (this.selectedShapeId === id) this.selectedShapeId = null;
	}

	clearShapes() {
		this.shapes = [];
		this.selectedShapeId = null;
	}

	addToken(partial: Omit<Token, 'id'>): Token {
		const t: Token = { ...partial, id: crypto.randomUUID() };
		this.tokens.push(t);
		this.selectedTokenId = t.id;
		this.editingTokenId = t.id;
		return t;
	}

	updateToken(id: string, patch: Partial<Omit<Token, 'id'>>) {
		const t = this.tokens.find((t) => t.id === id);
		if (t) Object.assign(t, patch);
	}

	addTracker(tokenId: string): Tracker | null {
		const t = this.tokens.find((t) => t.id === tokenId);
		if (!t) return null;
		const tracker: Tracker = { id: crypto.randomUUID(), name: '', value: 0 };
		t.trackers.push(tracker);
		return tracker;
	}

	updateTracker(tokenId: string, trackerId: string, patch: Partial<Omit<Tracker, 'id'>>) {
		const token = this.tokens.find((t) => t.id === tokenId);
		if (!token) return;
		const tracker = token.trackers.find((tr) => tr.id === trackerId);
		if (tracker) Object.assign(tracker, patch);
	}

	removeTracker(tokenId: string, trackerId: string) {
		const token = this.tokens.find((t) => t.id === tokenId);
		if (!token) return;
		token.trackers = token.trackers.filter((tr) => tr.id !== trackerId);
	}

	deleteToken(id: string) {
		this.tokens = this.tokens.filter((t) => t.id !== id);
		if (this.selectedTokenId === id) this.selectedTokenId = null;
		if (this.editingTokenId === id) this.editingTokenId = null;
		if (this.pendingDeleteTokenId === id) this.pendingDeleteTokenId = null;
	}

	requestDelete(id: string) {
		if (this.tokens.some((t) => t.id === id)) this.pendingDeleteTokenId = id;
	}

	confirmDelete(): string | null {
		const id = this.pendingDeleteTokenId;
		if (!id) return null;
		this.deleteToken(id);
		return id;
	}

	cancelDelete() {
		this.pendingDeleteTokenId = null;
	}

	select(id: string | null) {
		this.selectedTokenId = id;
	}

	edit(id: string | null) {
		this.editingTokenId = id;
	}

	toExport(): SceneExport {
		return {
			version: 1,
			mapImageDataUrl: this.mapImage,
			mapWidth: this.mapWidth,
			mapHeight: this.mapHeight,
			mapScaleX: this.mapScaleX,
			mapScaleY: this.mapScaleY,
			grid: cloneGrid(this.grid),
			tokens: this.tokens.map((t) => ({ ...t })),
			shapes: this.shapes.map((s) => ({ ...s })),
			shapesVisible: this.shapesVisible
		};
	}

	loadExport(data: SceneExport) {
		this.mapImage = data.mapImageDataUrl;
		this.mapWidth = data.mapWidth ?? 0;
		this.mapHeight = data.mapHeight ?? 0;
		this.mapScaleX = Number.isFinite(data.mapScaleX) && data.mapScaleX > 0 ? data.mapScaleX : 1;
		this.mapScaleY = Number.isFinite(data.mapScaleY) && data.mapScaleY > 0 ? data.mapScaleY : 1;
		this.grid = { ...DEFAULT_GRID, ...data.grid };
		this.tokens = (data.tokens ?? []).map((t) => normalizeToken({ ...t }));
		this.shapes = (data.shapes ?? [])
			.map((s) => normalizeShape({ ...s }))
			.filter((s): s is Shape => s !== null);
		this.shapesVisible = data.shapesVisible ?? true;
		this.selectedTokenId = null;
		this.editingTokenId = null;
		this.pendingDeleteTokenId = null;
		this.selectedShapeId = null;
	}
}

export const scene = new SceneStore();
