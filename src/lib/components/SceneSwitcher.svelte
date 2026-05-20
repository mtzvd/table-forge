<script lang="ts">
	import { fly } from 'svelte/transition';
	import { scene } from '$lib/state/scene.svelte';
	import {
		createScene,
		deleteScene,
		renameScene,
		switchScene
	} from '$lib/state/persistence';
	import Confirm from './Confirm.svelte';

	let open = $state(false);
	let renamingId = $state<string | null>(null);
	let renameValue = $state('');
	let renameInput: HTMLInputElement | undefined = $state();
	let pendingDeleteId = $state<string | null>(null);
	let rootEl: HTMLDivElement | undefined = $state();

	const activeName = $derived(
		scene.scenes.find((s) => s.id === scene.activeSceneId)?.name ?? 'Без названия'
	);

	const pendingDeleteName = $derived(
		pendingDeleteId
			? (scene.scenes.find((s) => s.id === pendingDeleteId)?.name ?? '')
			: ''
	);

	$effect(() => {
		if (renamingId) queueMicrotask(() => renameInput?.select());
	});

	// Close dropdown on outside click or Esc.
	$effect(() => {
		if (!open) return;
		const onDocClick = (e: MouseEvent) => {
			if (rootEl && !rootEl.contains(e.target as Node)) {
				open = false;
				renamingId = null;
			}
		};
		const onDocKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && !pendingDeleteId && !renamingId) {
				open = false;
			}
		};
		document.addEventListener('mousedown', onDocClick);
		document.addEventListener('keydown', onDocKey);
		return () => {
			document.removeEventListener('mousedown', onDocClick);
			document.removeEventListener('keydown', onDocKey);
		};
	});

	async function onSelect(id: string) {
		if (id === scene.activeSceneId) {
			open = false;
			return;
		}
		await switchScene(id);
		open = false;
	}

	function startRename(id: string, currentName: string) {
		renamingId = id;
		renameValue = currentName;
	}

	async function commitRename() {
		if (!renamingId) return;
		const trimmed = renameValue.trim();
		if (trimmed.length > 0) {
			await renameScene(renamingId, trimmed);
		}
		renamingId = null;
	}

	function cancelRename() {
		renamingId = null;
	}

	function onRenameKey(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			e.stopPropagation();
			void commitRename();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			cancelRename();
		}
	}

	async function onCreate() {
		await createScene();
		open = false;
	}

	function askDelete(id: string) {
		pendingDeleteId = id;
	}

	async function doDelete() {
		if (!pendingDeleteId) return;
		await deleteScene(pendingDeleteId);
		pendingDeleteId = null;
	}
</script>

<div class="switcher" bind:this={rootEl}>
	<button
		type="button"
		class="trigger"
		class:open
		onclick={() => (open = !open)}
		aria-haspopup="listbox"
		aria-expanded={open}
	>
		<span class="name">{activeName}</span>
		<svg
			class="chev"
			class:flipped={open}
			viewBox="0 0 16 16"
			aria-hidden="true"
		>
			<path
				d="M4 6 L8 10 L12 6"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>

	{#if open}
		<div
			class="menu"
			role="listbox"
			transition:fly={{ y: -4, duration: 140 }}
		>
			{#each scene.scenes as s (s.id)}
				{@const isActive = s.id === scene.activeSceneId}
				{@const isRenaming = renamingId === s.id}
				<div class="item" class:active={isActive}>
					<span class="marker" aria-hidden="true">{isActive ? '●' : '○'}</span>
					{#if isRenaming}
						<input
							bind:this={renameInput}
							bind:value={renameValue}
							onkeydown={onRenameKey}
							onblur={commitRename}
							class="rename-input"
							spellcheck="false"
						/>
					{:else}
						<button
							type="button"
							class="item-name"
							onclick={() => onSelect(s.id)}
							disabled={isActive}
						>
							{s.name}
						</button>
						<button
							type="button"
							class="icon-btn"
							onclick={(e) => {
								e.stopPropagation();
								startRename(s.id, s.name);
							}}
							aria-label="Переименовать"
							title="Переименовать"
						>
							<svg viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M11 2 L14 5 L5 14 L2 14 L2 11 Z"
									fill="none"
									stroke="currentColor"
									stroke-width="1.5"
									stroke-linejoin="round"
								/>
							</svg>
						</button>
						{#if !isActive}
							<button
								type="button"
								class="icon-btn danger"
								onclick={(e) => {
									e.stopPropagation();
									askDelete(s.id);
								}}
								aria-label="Удалить"
								title="Удалить сцену"
							>
								<svg viewBox="0 0 16 16" aria-hidden="true">
									<path
										d="M4 4 L12 12 M12 4 L4 12"
										fill="none"
										stroke="currentColor"
										stroke-width="1.5"
										stroke-linecap="round"
									/>
								</svg>
							</button>
						{/if}
					{/if}
				</div>
			{/each}
			<button type="button" class="new-btn" onclick={onCreate}>
				+ Новая сцена
			</button>
		</div>
	{/if}
</div>

<Confirm
	open={pendingDeleteId !== null}
	title="Удалить сцену?"
	detail={pendingDeleteName}
	onconfirm={doDelete}
	oncancel={() => (pendingDeleteId = null)}
/>

<style>
	.switcher {
		position: absolute;
		top: 16px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 15;
		font-family: var(--font-ui);
	}

	.trigger {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 999px;
		padding: 8px 14px 8px 18px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 14px;
		cursor: pointer;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
		transition:
			background 120ms ease,
			border-color 120ms ease;
		max-width: 320px;
	}
	.trigger:hover,
	.trigger.open {
		border-color: var(--color-accent);
	}
	.name {
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chev {
		width: 14px;
		height: 14px;
		color: var(--color-muted);
		transition: transform 120ms ease;
	}
	.chev.flipped {
		transform: rotate(180deg);
	}

	.menu {
		position: absolute;
		top: calc(100% + 6px);
		left: 50%;
		transform: translateX(-50%);
		min-width: 280px;
		max-width: 360px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 10px;
		padding: 6px;
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.item {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 6px;
		border-radius: 6px;
	}
	.item:hover:not(.active) {
		background: var(--color-panel-alt);
	}
	.item.active {
		background: color-mix(in srgb, var(--color-accent) 14%, var(--color-panel));
	}
	.marker {
		width: 14px;
		font-size: 12px;
		color: var(--color-accent);
		text-align: center;
	}
	.item:not(.active) .marker {
		color: var(--color-muted);
	}
	.item-name {
		flex: 1;
		text-align: left;
		background: none;
		border: none;
		color: var(--color-text);
		font-family: inherit;
		font-size: 13px;
		padding: 4px 2px;
		cursor: pointer;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.item-name:disabled {
		cursor: default;
		font-weight: 600;
	}
	.rename-input {
		flex: 1;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-accent);
		border-radius: 4px;
		padding: 3px 6px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 13px;
		outline: none;
	}

	.icon-btn {
		width: 22px;
		height: 22px;
		background: none;
		border: none;
		color: var(--color-muted);
		cursor: pointer;
		border-radius: 4px;
		padding: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			color 120ms ease,
			background 120ms ease;
	}
	.icon-btn:hover {
		color: var(--color-text);
		background: var(--color-panel-alt);
	}
	.icon-btn.danger:hover {
		color: var(--color-accent);
	}
	.icon-btn svg {
		width: 12px;
		height: 12px;
	}

	.new-btn {
		margin-top: 4px;
		background: transparent;
		border: 1px dashed var(--color-border);
		border-radius: 6px;
		padding: 7px 8px;
		color: var(--color-muted);
		font-family: inherit;
		font-size: 12px;
		cursor: pointer;
		transition:
			color 120ms ease,
			border-color 120ms ease;
	}
	.new-btn:hover {
		color: var(--color-text);
		border-color: var(--color-border-hi);
	}
</style>
