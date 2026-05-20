<script lang="ts">
	import { fade, scale } from 'svelte/transition';
	import { scene } from '$lib/state/scene.svelte';
	import { startHosting, stopHosting } from '$lib/sharing/host';

	let { open, onclose }: { open: boolean; onclose: () => void } = $props();

	let copyState = $state<'idle' | 'ok' | 'fail'>('idle');
	let startError = $state<string | null>(null);

	const isHosting = $derived(scene.networkRole === 'host' && scene.sessionCode !== null);

	const shareUrl = $derived(
		scene.sessionCode
			? `${typeof window !== 'undefined' ? window.location.origin : ''}/view/${scene.sessionCode}`
			: ''
	);

	function start() {
		startError = null;
		try {
			startHosting();
		} catch (err) {
			startError = (err as Error).message;
		}
	}

	function stop() {
		stopHosting();
		onclose();
	}

	async function copyUrl() {
		if (!shareUrl) return;
		try {
			await navigator.clipboard.writeText(shareUrl);
			copyState = 'ok';
		} catch {
			copyState = 'fail';
		}
		setTimeout(() => (copyState = 'idle'), 1500);
	}

	function onBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) onclose();
	}

	function onKeyDown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		}
	}
</script>

<svelte:window onkeydown={onKeyDown} />

{#if open}
	<div
		class="backdrop"
		role="presentation"
		onclick={onBackdropClick}
		transition:fade={{ duration: 120 }}
	>
		<div
			class="dialog"
			role="dialog"
			aria-modal="true"
			aria-labelledby="share-title"
			tabindex="-1"
			transition:scale={{ duration: 140, start: 0.96 }}
		>
			<header>
				<h2 id="share-title">Поделиться сценой</h2>
				<button class="close" type="button" onclick={onclose} aria-label="Закрыть">×</button>
			</header>

			{#if !isHosting}
				<p class="hint">
					Игроки увидят карту, токены, разметку и сетку. На этом этапе — только
					просмотр; движение токенов и общие кубики появятся в следующих обновлениях.
				</p>
				<button class="btn primary" type="button" onclick={start}>
					Начать сессию
				</button>
				{#if startError}
					<p class="hint error">{startError}</p>
				{/if}
			{:else}
				<div class="field">
					<span class="label">Код сессии</span>
					<div class="code">{scene.sessionCode}</div>
				</div>

				<div class="field">
					<span class="label">Ссылка для игроков</span>
					<div class="url-row">
						<input class="url" type="text" readonly value={shareUrl} />
						<button class="btn" type="button" onclick={copyUrl}>
							{copyState === 'ok' ? 'Скопировано' : copyState === 'fail' ? 'Ошибка' : 'Копировать'}
						</button>
					</div>
				</div>

				<p class="hint">
					Сессия живёт, пока эта вкладка открыта. Закроешь — игроки увидят
					«отключение». Можно держать вкладку в фоне.
				</p>

				<button class="btn danger" type="button" onclick={stop}>Завершить сессию</button>
			{/if}
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.55);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		backdrop-filter: blur(2px);
	}
	.dialog {
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 10px;
		padding: 22px;
		width: min(420px, calc(100vw - 32px));
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
		font-family: var(--font-ui);
		color: var(--color-text);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h2 {
		margin: 0;
		font-size: 16px;
		font-weight: 600;
	}
	.close {
		background: none;
		border: none;
		color: var(--color-muted);
		font-size: 22px;
		line-height: 1;
		cursor: pointer;
		padding: 0 6px;
		border-radius: 4px;
		font-family: inherit;
	}
	.close:hover {
		color: var(--color-text);
		background: var(--color-panel-alt);
	}
	.hint {
		margin: 0;
		font-size: 12px;
		color: var(--color-muted);
		line-height: 1.45;
	}
	.hint.error {
		color: var(--color-accent);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.label {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-muted);
	}
	.code {
		font-family: var(--font-mono);
		font-size: 24px;
		letter-spacing: 0.18em;
		color: var(--color-accent);
		padding: 10px 14px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		text-align: center;
	}
	.url-row {
		display: flex;
		gap: 6px;
	}
	.url {
		flex: 1;
		min-width: 0;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 10px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 12px;
		outline: none;
	}
	.btn {
		background: var(--color-panel-alt);
		color: var(--color-text);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 14px;
		font-size: 13px;
		font-family: inherit;
		cursor: pointer;
		transition:
			background 120ms ease,
			border-color 120ms ease;
	}
	.btn:hover {
		border-color: var(--color-border-hi);
	}
	.btn.primary {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #fff;
	}
	.btn.primary:hover {
		background: #d85c5c;
		border-color: #d85c5c;
	}
	.btn.danger {
		margin-top: auto;
	}
	.btn.danger:hover {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #fff;
	}
</style>
