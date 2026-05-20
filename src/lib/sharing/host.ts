import { scene } from '$lib/state/scene.svelte';
import { generateSessionCode, type ClientMessage, type ServerMessage } from './protocol';
import { RelayClient } from './relay';

// Host-side sharing. One RelayClient per session. On every scene change
// the host publishes either a snapshot (full scene with map) or an update
// (no map) to save bandwidth — the map image weighs orders of magnitude
// more than any token edit.

let client: RelayClient | null = null;
let lastSentMapImage: string | null = null;

function buildAndSend(force: boolean) {
	if (!client) return;
	const exportData = scene.toExport();
	const mapChanged = exportData.mapImageDataUrl !== lastSentMapImage;
	if (force || mapChanged) {
		const msg: ServerMessage = { type: 'snapshot', scene: exportData };
		client.send(msg);
		lastSentMapImage = exportData.mapImageDataUrl;
	} else {
		const msg: ServerMessage = {
			type: 'update',
			scene: { ...exportData, mapImageDataUrl: null }
		};
		client.send(msg);
	}
}

function handleClientMessage(msg: ClientMessage) {
	if (msg.type === 'hello') {
		// A new guest has joined; relay forwards our snapshot to them. We
		// resend to *every* guest because the relay doesn't tell us which
		// guest is new — the wasted bandwidth buys protocol simplicity.
		buildAndSend(true);
	}
}

export function startHosting(): string {
	if (client) return scene.sessionCode ?? '';
	const code = generateSessionCode();
	// Construct first; RelayClient throws if VITE_RELAY_URL is not set, in
	// which case we don't want to flip scene state into a half-hosting mode.
	const next = new RelayClient({
		code,
		role: 'host',
		onOpen: () => {
			// Push a full snapshot immediately, in case guests are already
			// waiting in the room.
			buildAndSend(true);
		},
		onMessage: (msg) => handleClientMessage(msg as ClientMessage)
	});
	client = next;
	lastSentMapImage = null;
	scene.sessionCode = code;
	scene.networkRole = 'host';
	return code;
}

export function stopHosting() {
	if (!client) return;
	client.close();
	client = null;
	lastSentMapImage = null;
	scene.networkRole = 'solo';
	scene.sessionCode = null;
}

/**
 * Called from persistence.ts after every active-scene save.
 * No-op if no host session is active.
 *
 * `force: true` ensures a full snapshot — required after switching or
 * creating a scene, when guests still have the old map cached.
 */
export function publishCurrentScene(opts: { force?: boolean } = {}) {
	if (!client) return;
	buildAndSend(opts.force ?? false);
}
