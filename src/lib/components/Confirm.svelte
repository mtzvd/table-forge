<script lang="ts">
	import { fade, scale } from 'svelte/transition';

	let {
		open,
		title,
		detail,
		hint = 'Действие нельзя отменить.',
		confirmLabel = 'Удалить',
		cancelLabel = 'Отмена',
		onconfirm,
		oncancel
	}: {
		open: boolean;
		title: string;
		detail?: string;
		hint?: string;
		confirmLabel?: string;
		cancelLabel?: string;
		onconfirm: () => void;
		oncancel: () => void;
	} = $props();

	let cancelBtn: HTMLButtonElement | undefined = $state();

	$effect(() => {
		if (open) cancelBtn?.focus();
	});

	function onBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) oncancel();
	}

	function onKeyDown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			oncancel();
		} else if (e.key === 'Enter') {
			e.preventDefault();
			e.stopPropagation();
			onconfirm();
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
			role="alertdialog"
			aria-modal="true"
			aria-label={title}
			tabindex="-1"
			transition:scale={{ duration: 140, start: 0.96 }}
		>
			<h2>{title}</h2>
			{#if detail}
				<p class="detail">{detail}</p>
			{/if}
			{#if hint}
				<p class="hint">{hint}</p>
			{/if}
			<div class="actions">
				<button class="btn" type="button" onclick={oncancel} bind:this={cancelBtn}>
					{cancelLabel}
				</button>
				<button class="btn danger" type="button" onclick={onconfirm}>
					{confirmLabel}
				</button>
			</div>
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
		padding: 22px 22px 18px;
		width: min(360px, calc(100vw - 32px));
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
		font-family: var(--font-ui);
		color: var(--color-text);
	}
	h2 {
		margin: 0 0 12px;
		font-size: 16px;
		font-weight: 600;
	}
	.detail {
		margin: 0 0 6px;
		font-size: 14px;
		color: var(--color-text);
		word-break: break-word;
	}
	.hint {
		margin: 0 0 18px;
		font-size: 12px;
		color: var(--color-muted);
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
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
			border-color 120ms ease,
			color 120ms ease;
	}
	.btn:hover {
		border-color: var(--color-border-hi);
	}
	.btn.danger:hover {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #ffffff;
	}
</style>
