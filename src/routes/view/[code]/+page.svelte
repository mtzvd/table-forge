<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import Board from '$lib/components/Board.svelte';
	import { scene } from '$lib/state/scene.svelte';
	import { RelayClient } from '$lib/sharing/relay';
	import type { ServerMessage } from '$lib/sharing/protocol';

	const code = $derived((page.params.code ?? '').toUpperCase());

	type Status = 'connecting' | 'live' | 'disconnected' | 'rejected' | 'unconfigured';
	let status = $state<Status>('connecting');
	let errorMessage = $state<string | null>(null);

	let client: RelayClient | null = null;

	function applySnapshot(msg: ServerMessage) {
		if (msg.type === 'snapshot') {
			scene.loadExport(msg.scene);
		} else if (msg.type === 'update') {
			// `update` carries no map; reuse the last one we have in store.
			scene.loadExport({ ...msg.scene, mapImageDataUrl: scene.mapImage });
		}
	}

	$effect(() => {
		if (!code) return;
		scene.networkRole = 'guest';
		scene.sessionCode = code;
		try {
			client = new RelayClient({
				code,
				role: 'guest',
				onOpen: () => {
					status = 'connecting';
					client?.send({ type: 'hello' });
				},
				onMessage: (msg) => {
					const sm = msg as ServerMessage;
					if (sm.type === 'snapshot' || sm.type === 'update') {
						status = 'live';
						applySnapshot(sm);
					}
				},
				onClose: (e) => {
					if (e.code === 4001) status = 'rejected';
					else status = 'disconnected';
				}
			});
		} catch (err) {
			status = 'unconfigured';
			errorMessage = (err as Error).message;
		}
		return () => {
			client?.close();
			client = null;
			scene.networkRole = 'solo';
			scene.sessionCode = null;
		};
	});

	onDestroy(() => {
		client?.close();
	});
</script>

<svelte:head>
	<title>Table Forge — просмотр сцены {code}</title>
</svelte:head>

<div class="view-app">
	<main class="board-container">
		<Board readonly />
	</main>

	<div class="status" data-status={status} role="status" aria-live="polite">
		{#if status === 'connecting'}
			Подключение к сессии…
		{:else if status === 'live'}
			Подключено · {code}
		{:else if status === 'rejected'}
			Сессия занята другим хостом
		{:else if status === 'unconfigured'}
			Шеринг не настроен: {errorMessage}
		{:else}
			Соединение потеряно. Восстанавливаем…
		{/if}
	</div>
</div>

<style>
	.view-app {
		display: grid;
		grid-template-rows: 100vh;
		height: 100vh;
		overflow: hidden;
	}
	.board-container {
		position: relative;
		overflow: hidden;
	}
	.status {
		position: absolute;
		top: 16px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 25;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 999px;
		padding: 6px 14px;
		font-family: var(--font-ui);
		font-size: 12px;
		color: var(--color-muted);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
	}
	.status[data-status='live'] {
		color: var(--color-text);
		border-color: var(--color-accent);
	}
	.status[data-status='rejected'],
	.status[data-status='unconfigured'] {
		color: var(--color-accent);
		border-color: var(--color-accent);
	}
</style>
