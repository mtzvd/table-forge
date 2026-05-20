// table-forge-relay
//
// Minimal stateless WebSocket relay. Built on Bun's native WebSocket
// support, no npm dependencies.
//
// Topology: star. Each session has one host (GM) and N guests (players):
//   - Host messages fan out to every guest in the room.
//   - Guest messages go only to the host — guests don't see each other.
// Message payloads (JSON) are opaque to the relay; it only routes strings.
//
// Default bind is 127.0.0.1 — expose to the world via a reverse proxy
// (Caddy, Nginx, etc.); see README for an example.

type Role = 'host' | 'guest';

interface ConnData {
	code: string;
	role: Role;
	id: string;
}

interface Room {
	host: WebSocket | null;
	guests: Map<string, WebSocket>;
}

const rooms = new Map<string, Room>();

function getRoom(code: string): Room {
	let r = rooms.get(code);
	if (!r) {
		r = { host: null, guests: new Map() };
		rooms.set(code, r);
	}
	return r;
}

function dropIfEmpty(code: string) {
	const r = rooms.get(code);
	if (r && !r.host && r.guests.size === 0) rooms.delete(code);
}

const PORT = Number(process.env.PORT ?? 8084);
const HOST = process.env.HOST ?? '127.0.0.1';

const server = Bun.serve<ConnData, undefined>({
	port: PORT,
	hostname: HOST,
	fetch(req, srv) {
		const url = new URL(req.url);
		if (url.pathname === '/health') return new Response('ok');

		const m = url.pathname.match(/^\/ws\/([A-Z0-9]{4,12})$/i);
		if (!m) return new Response('Not found', { status: 404 });

		const code = m[1].toUpperCase();
		const role: Role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
		const id = crypto.randomUUID();

		if (srv.upgrade(req, { data: { code, role, id } })) return;
		return new Response('Expected WebSocket upgrade', { status: 426 });
	},
	websocket: {
		open(ws) {
			const { code, role } = ws.data;
			const room = getRoom(code);
			if (role === 'host') {
				if (room.host && room.host !== (ws as unknown as WebSocket)) {
					ws.close(4001, 'host already connected');
					return;
				}
				room.host = ws as unknown as WebSocket;
			} else {
				room.guests.set(ws.data.id, ws as unknown as WebSocket);
			}
		},
		message(ws, raw) {
			if (typeof raw !== 'string') return;
			const room = rooms.get(ws.data.code);
			if (!room) return;
			if (ws.data.role === 'host') {
				for (const g of room.guests.values()) {
					try {
						g.send(raw);
					} catch {
						// ignore — closed sockets are dropped on close handler
					}
				}
			} else {
				try {
					room.host?.send(raw);
				} catch {
					// ignore
				}
			}
		},
		close(ws) {
			const room = rooms.get(ws.data.code);
			if (!room) return;
			if (ws.data.role === 'host') {
				if (room.host === (ws as unknown as WebSocket)) room.host = null;
			} else {
				room.guests.delete(ws.data.id);
			}
			dropIfEmpty(ws.data.code);
		}
	}
});

console.log(`table-forge-relay listening on ${server.hostname}:${server.port}`);
