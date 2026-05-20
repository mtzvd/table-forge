import type { ClientMessage, ServerMessage } from './protocol';

// Relay URL — required at build time via the VITE_RELAY_URL env variable.
// When empty, the sharing feature is disabled: instantiating RelayClient
// throws so callers can show a clear "set VITE_RELAY_URL" error. See
// .env.example and relay/README.md for setup.
const RELAY_URL = (import.meta.env.VITE_RELAY_URL as string | undefined) ?? '';

export type RelayRole = 'host' | 'guest';

export interface RelayClientOptions {
	code: string;
	role: RelayRole;
	onOpen?: () => void;
	onClose?: (event: CloseEvent) => void;
	onError?: (event: Event) => void;
	onMessage?: (msg: ServerMessage | ClientMessage) => void;
}

const RECONNECT_BASE_MS = 1_000;
const RECONNECT_MAX_MS = 15_000;

/**
 * Thin WebSocket wrapper with auto-reconnect.
 *
 * - Single JSON.parse per inbound message, typed and forwarded via onMessage.
 * - On disconnect: exponential backoff capped at 15 seconds. Only stops when
 *   close() is called explicitly.
 * - Messages sent while the socket is not OPEN are dropped without buffering.
 *   Host re-sends a fresh snapshot on reconnect, so guests recover.
 */
export class RelayClient {
	private ws: WebSocket | null = null;
	private closedByUser = false;
	private retryAttempt = 0;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private opts: RelayClientOptions;

	constructor(opts: RelayClientOptions) {
		if (!RELAY_URL) {
			throw new Error(
				'VITE_RELAY_URL is not set — sharing is disabled. ' +
					'Configure your relay URL in .env to enable it.'
			);
		}
		this.opts = opts;
		this.connect();
	}

	private connect() {
		const url = `${RELAY_URL.replace(/\/+$/, '')}/ws/${this.opts.code.toUpperCase()}${
			this.opts.role === 'host' ? '?role=host' : ''
		}`;
		const ws = new WebSocket(url);
		this.ws = ws;

		ws.addEventListener('open', () => {
			this.retryAttempt = 0;
			this.opts.onOpen?.();
		});

		ws.addEventListener('message', (event) => {
			if (typeof event.data !== 'string') return;
			let parsed: ServerMessage | ClientMessage | null = null;
			try {
				parsed = JSON.parse(event.data);
			} catch {
				return;
			}
			if (parsed) this.opts.onMessage?.(parsed);
		});

		ws.addEventListener('close', (event) => {
			this.opts.onClose?.(event);
			this.ws = null;
			if (this.closedByUser) return;
			// 4001 = "host already connected". Retrying won't help — bail and
			// let the UI decide what to do.
			if (event.code === 4001) return;
			this.scheduleReconnect();
		});

		ws.addEventListener('error', (event) => {
			this.opts.onError?.(event);
		});
	}

	private scheduleReconnect() {
		if (this.reconnectTimer !== null) return;
		const delay = Math.min(
			RECONNECT_MAX_MS,
			RECONNECT_BASE_MS * Math.pow(2, this.retryAttempt)
		);
		this.retryAttempt += 1;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			if (!this.closedByUser) this.connect();
		}, delay);
	}

	send(msg: ServerMessage | ClientMessage) {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
		this.ws.send(JSON.stringify(msg));
	}

	close() {
		this.closedByUser = true;
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.ws?.close();
		this.ws = null;
	}

	get readyState(): number {
		return this.ws?.readyState ?? WebSocket.CLOSED;
	}
}
