<script lang="ts">
	import { scene } from '$lib/state/scene.svelte';
	import { saveSceneToStorage } from '$lib/state/persistence';

	const shape = $derived(scene.selectedShape);

	function updateColor(e: Event) {
		if (!shape) return;
		scene.updateShape(shape.id, { color: (e.target as HTMLInputElement).value });
		saveSceneToStorage();
	}

	function updateStrokeWidth(e: Event) {
		if (!shape) return;
		const v = Number((e.target as HTMLInputElement).value);
		if (Number.isFinite(v)) {
			scene.updateShape(shape.id, { strokeWidth: v });
			saveSceneToStorage();
		}
	}

	function updateOpacity(e: Event) {
		if (!shape) return;
		const v = Number((e.target as HTMLInputElement).value);
		if (Number.isFinite(v)) {
			scene.updateShape(shape.id, { opacity: v });
			saveSceneToStorage();
		}
	}

	function updateFontSize(e: Event) {
		if (!shape || shape.type !== 'text') return;
		const v = Number((e.target as HTMLInputElement).value);
		if (Number.isFinite(v)) {
			scene.updateShape(shape.id, { fontSize: v });
			saveSceneToStorage();
		}
	}

	function updateText(e: Event) {
		if (!shape || shape.type !== 'text') return;
		scene.updateShape(shape.id, { text: (e.target as HTMLTextAreaElement).value });
		saveSceneToStorage();
	}

	function toggleFill(e: Event) {
		if (!shape || shape.type !== 'oval') return;
		const checked = (e.target as HTMLInputElement).checked;
		scene.updateShape(shape.id, { fill: checked ? shape.color : undefined });
		saveSceneToStorage();
	}

	function del() {
		if (!shape) return;
		scene.deleteShape(shape.id);
		saveSceneToStorage();
	}

	function close() {
		scene.selectShape(null);
	}

	const typeLabel: Record<string, string> = {
		freehand: 'Линия карандашом',
		line: 'Линия',
		arrow: 'Стрелка',
		oval: 'Овал',
		text: 'Текст'
	};
</script>

{#if shape}
	<aside class="editor">
		<header>
			<h2>{typeLabel[shape.type] ?? shape.type}</h2>
			<button class="close" onclick={close} aria-label="Закрыть">×</button>
		</header>

		{#if shape.type === 'text'}
			<label class="field">
				<span class="label">Текст</span>
				<textarea
					rows="3"
					value={shape.text}
					oninput={updateText}
					spellcheck="false"
				></textarea>
			</label>

			<label class="slider">
				<div class="slider-head">
					<span>Размер шрифта</span>
					<span class="mono">{shape.fontSize}px</span>
				</div>
				<input type="range" min="10" max="72" step="1" value={shape.fontSize} oninput={updateFontSize} />
			</label>
		{:else}
			<label class="slider">
				<div class="slider-head">
					<span>Толщина</span>
					<span class="mono">{shape.strokeWidth}px</span>
				</div>
				<input type="range" min="1" max="20" step="1" value={shape.strokeWidth} oninput={updateStrokeWidth} />
			</label>
		{/if}

		<label class="slider">
			<div class="slider-head">
				<span>Прозрачность</span>
				<span class="mono">{Math.round(shape.opacity * 100)}%</span>
			</div>
			<input type="range" min="0.1" max="1" step="0.05" value={shape.opacity} oninput={updateOpacity} />
		</label>

		<label class="color-label">
			<span class="label">Цвет</span>
			<input type="color" value={shape.color} oninput={updateColor} />
		</label>

		{#if shape.type === 'oval'}
			<label class="check">
				<input type="checkbox" checked={!!shape.fill} onchange={toggleFill} />
				<span>Заливка</span>
			</label>
		{/if}

		<button class="btn danger" onclick={del}>Удалить</button>
	</aside>
{/if}

<style>
	.editor {
		width: 320px;
		background: var(--color-panel);
		border-left: 1px solid var(--color-border);
		padding: 20px 18px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		font-family: var(--font-ui);
		overflow-y: auto;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h2 {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-muted);
		margin: 0;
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
	textarea {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 10px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 13px;
		line-height: 1.4;
		outline: none;
		resize: vertical;
		min-height: 60px;
		transition: border-color 120ms ease;
	}
	textarea:focus {
		border-color: var(--color-accent);
	}
	.slider {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.slider-head {
		display: flex;
		justify-content: space-between;
		font-size: 12px;
		color: var(--color-muted);
	}
	.slider .mono {
		font-family: var(--font-mono);
		color: var(--color-text);
	}
	.slider input[type='range'] {
		width: 100%;
		accent-color: var(--color-accent);
	}
	.color-label {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 12px;
		color: var(--color-muted);
	}
	.color-label input[type='color'] {
		width: 40px;
		height: 26px;
		border: 1px solid var(--color-border);
		border-radius: 4px;
		background: transparent;
		cursor: pointer;
		padding: 0;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
		font-size: 13px;
	}
	.check input {
		accent-color: var(--color-accent);
	}
	.btn {
		background: var(--color-panel-alt);
		color: var(--color-text);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 9px 12px;
		font-size: 13px;
		font-family: inherit;
		cursor: pointer;
		transition:
			background 120ms ease,
			border-color 120ms ease;
	}
	.btn.danger {
		margin-top: auto;
	}
	.btn.danger:hover {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #ffffff;
	}
	@media (max-width: 900px) {
		.editor {
			width: 100%;
			border-left: none;
			border-top: 1px solid var(--color-border);
		}
	}
</style>
