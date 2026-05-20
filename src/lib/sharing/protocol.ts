import type { SceneExport } from '../types';

// Wire protocol between VTT clients exchanged through the relay. The relay
// is opaque to this format — it just routes strings. The "host broadcasts
// to guests / guest sends only to host" semantics come from the connection
// role chosen by the client at WebSocket upgrade time (?role=host or none).
//
// Currently (read-only sharing) the host emits two message kinds: snapshot
// (full scene including the map image) and update (no map, to save
// bandwidth). Guest-to-host messages for movement and dice will land in
// later phases.

export const SESSION_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SESSION_CODE_LEN = 6;

export type SnapshotMessage = {
	type: 'snapshot';
	scene: SceneExport;
};

export type UpdateMessage = {
	type: 'update';
	scene: SceneExport;
};

// host → all guests
export type ServerMessage = SnapshotMessage | UpdateMessage;

// guest → host. Currently a single "I've connected, give me the current
// snapshot" handshake. moveToken / diceRoll will be added later.
export type HelloMessage = { type: 'hello' };
export type ClientMessage = HelloMessage;

export function generateSessionCode(): string {
	const bytes = new Uint8Array(SESSION_CODE_LEN);
	crypto.getRandomValues(bytes);
	let s = '';
	for (let i = 0; i < SESSION_CODE_LEN; i++) {
		s += SESSION_CODE_ALPHABET[bytes[i] % SESSION_CODE_ALPHABET.length];
	}
	return s;
}
