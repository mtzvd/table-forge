<script lang="ts">
	import { onMount } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Board from '$lib/components/Board.svelte';
	import Toolbar from '$lib/components/Toolbar.svelte';
	import TokenEditor from '$lib/components/TokenEditor.svelte';
	import ShapeEditor from '$lib/components/ShapeEditor.svelte';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import DiceTray from '$lib/components/DiceTray.svelte';
	import SceneSwitcher from '$lib/components/SceneSwitcher.svelte';
	import { loadSceneFromStorage } from '$lib/state/persistence';
	import { scene } from '$lib/state/scene.svelte';

	// Storage key kept under the historical vtt-simple slug — renaming
	// would orphan the saved panel-collapsed state for existing users.
	const PANEL_KEY = 'vtt-simple:panel-collapsed';

	let ready = $state(false);
	let panelCollapsed = $state(false);

	onMount(async () => {
		try {
			if (localStorage.getItem(PANEL_KEY) === '1') panelCollapsed = true;
		} catch {
			// ignore
		}
		await loadSceneFromStorage();
		ready = true;
	});

	function setPanelCollapsed(value: boolean) {
		panelCollapsed = value;
		try {
			localStorage.setItem(PANEL_KEY, value ? '1' : '0');
		} catch {
			// ignore
		}
	}

	const tokenEditorOpen = $derived(scene.editingTokenId !== null);
	const shapeEditorOpen = $derived(scene.selectedShapeId !== null);
	const editorOpen = $derived(tokenEditorOpen || shapeEditorOpen);
</script>

<div class="app" class:with-editor={editorOpen}>
	<main class="board-container">
		<Board />
		<SceneSwitcher />
		{#if panelCollapsed}
			<button
				class="show-panel"
				onclick={() => setPanelCollapsed(false)}
				aria-label="Показать панель"
				title="Показать панель"
				transition:fade={{ duration: 150 }}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path
						d="M6 3 L11 8 L6 13"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		{/if}
		{#if !panelCollapsed}
			<div
				class="toolbar-overlay"
				transition:fly={{ x: -300, duration: 220, easing: cubicOut }}
			>
				<Toolbar oncollapse={() => setPanelCollapsed(true)} />
			</div>
		{/if}
		{#if !ready}
			<div class="boot">Загрузка…</div>
		{/if}
		<DiceTray />
	</main>
	{#if tokenEditorOpen}
		<TokenEditor />
	{:else if shapeEditorOpen}
		<ShapeEditor />
	{/if}
</div>

<ConfirmDelete />

<style>
	.app {
		display: grid;
		grid-template-columns: 1fr;
		grid-template-rows: 100vh;
		height: 100vh;
		overflow: hidden;
	}
	.app.with-editor {
		grid-template-columns: 1fr 320px;
	}
	.board-container {
		position: relative;
		overflow: hidden;
		min-width: 0;
	}
	.toolbar-overlay {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: 280px;
		z-index: 20;
		box-shadow: 4px 0 24px rgba(0, 0, 0, 0.45);
	}
	.show-panel {
		position: absolute;
		top: 12px;
		left: 12px;
		z-index: 10;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px;
		color: var(--color-muted);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			color 120ms ease,
			border-color 120ms ease,
			background 120ms ease;
	}
	.show-panel:hover {
		color: var(--color-text);
		border-color: var(--color-border-hi);
		background: var(--color-panel-alt);
	}
	.show-panel svg {
		width: 16px;
		height: 16px;
	}
	.boot {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--color-muted);
		font-size: 13px;
		pointer-events: none;
	}

	@media (max-width: 900px) {
		.app,
		.app.with-editor {
			grid-template-columns: 1fr;
			grid-template-rows: auto 1fr auto;
			height: 100vh;
		}
		.toolbar-overlay {
			width: 100%;
		}
	}
</style>
