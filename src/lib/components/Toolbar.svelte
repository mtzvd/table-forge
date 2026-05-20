<script lang="ts">
	import { scene } from '$lib/state/scene.svelte';
	import {
		saveSceneToStorage,
		downloadScene,
		importSceneFromFile
	} from '$lib/state/persistence';
	import { fileToDataUrl, getImageDimensions } from '$lib/utils/image';
	import Confirm from './Confirm.svelte';
	import SliderField from './SliderField.svelte';
	import ShareDialog from './ShareDialog.svelte';

	let {
		oncollapse
	}: {
		oncollapse?: () => void;
	} = $props();

	const TOKEN_PALETTE = [
		'#c94a4a',
		'#d98e3a',
		'#c9b04a',
		'#6fa84a',
		'#4a8fa8',
		'#5b6fd9',
		'#9a5bd9',
		'#d95bb4',
		'#8a8a92',
		'#2a2a30'
	];

	let mapInput: HTMLInputElement | undefined = $state();
	let sceneInput: HTMLInputElement | undefined = $state();
	let importError = $state<string | null>(null);

	async function onMapChange(e: Event) {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;
		try {
			const dataUrl = await fileToDataUrl(file);
			const { width, height } = await getImageDimensions(dataUrl);
			scene.setMap(dataUrl, width, height);
			saveSceneToStorage();
		} catch (err) {
			alert('Не удалось загрузить картинку: ' + (err as Error).message);
		}
		(e.target as HTMLInputElement).value = '';
	}

	function addToken() {
		const n = scene.tokens.length + 1;
		const color = TOKEN_PALETTE[scene.tokens.length % TOKEN_PALETTE.length];
		scene.addToken({
			x: scene.mapWidth / 2,
			y: scene.mapHeight / 2,
			name: `Токен ${n}`,
			color,
			size: 1,
			trackers: []
		});
		saveSceneToStorage();
	}

	async function onSceneImport(e: Event) {
		importError = null;
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;
		try {
			await importSceneFromFile(file);
		} catch (err) {
			importError = (err as Error).message;
		}
		(e.target as HTMLInputElement).value = '';
	}

	function persist() {
		saveSceneToStorage();
	}

	function parseScale(raw: string): number | null {
		if (raw === '') return null;
		const n = Number(raw);
		if (!Number.isFinite(n) || n <= 0) return null;
		return Math.min(20, Math.max(0.001, n));
	}

	let scalesLinked = $state(true);

	function onScaleXInput(e: Event) {
		const n = parseScale((e.target as HTMLInputElement).value);
		if (n === null) return;
		if (scalesLinked && scene.mapScaleX > 0) {
			const factor = n / scene.mapScaleX;
			const newY = Math.min(20, Math.max(0.001, scene.mapScaleY * factor));
			scene.mapScaleY = newY;
		}
		scene.mapScaleX = n;
		persist();
	}

	function onScaleYInput(e: Event) {
		const n = parseScale((e.target as HTMLInputElement).value);
		if (n === null) return;
		if (scalesLinked && scene.mapScaleY > 0) {
			const factor = n / scene.mapScaleY;
			const newX = Math.min(20, Math.max(0.001, scene.mapScaleX * factor));
			scene.mapScaleX = newX;
		}
		scene.mapScaleY = n;
		persist();
	}

	let clearConfirmOpen = $state(false);
	let shareDialogOpen = $state(false);

	function askClearShapes() {
		if (scene.shapes.length === 0) return;
		clearConfirmOpen = true;
	}

	function doClearShapes() {
		scene.clearShapes();
		saveSceneToStorage();
		clearConfirmOpen = false;
	}
</script>

<aside class="panel">
	<header class="brand">
		<svg class="logo" viewBox="0 0 32 32" aria-hidden="true">
			<polygon points="16,3 28,10 28,22 16,29 4,22 4,10" fill="none" stroke="var(--color-accent)" stroke-width="2" />
			<circle cx="16" cy="16" r="3.5" fill="var(--color-accent)" />
		</svg>
		<div>
			<h1>Table Forge</h1>
			<div class="tag">VTT</div>
		</div>
		{#if oncollapse}
			<button
				class="collapse-btn"
				onclick={oncollapse}
				aria-label="Скрыть панель"
				title="Скрыть панель"
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path
						d="M10 3 L5 8 L10 13"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		{/if}
	</header>

	<section class="group">
		<h2>Карта</h2>
		<button class="btn" onclick={() => mapInput?.click()}>
			{scene.mapImage ? 'Сменить карту' : 'Загрузить карту'}
		</button>
		<input
			bind:this={mapInput}
			type="file"
			accept="image/*"
			onchange={onMapChange}
			hidden
		/>
		{#if scene.mapWidth > 0}
			<div class="meta">{scene.mapWidth} × {scene.mapHeight} px</div>

			<div class="scale-row">
				<label class="scale-field">
					<span>Коэф. X</span>
					<input
						type="number"
						step="0.001"
						min="0.001"
						max="20"
						value={scene.mapScaleX}
						oninput={onScaleXInput}
					/>
				</label>
				<button
					type="button"
					class="link-btn"
					class:active={scalesLinked}
					onclick={() => (scalesLinked = !scalesLinked)}
					aria-pressed={scalesLinked}
					aria-label={scalesLinked ? 'Расцепить коэффициенты' : 'Сцепить коэффициенты'}
					title={scalesLinked ? 'Сцеплено — меняется вместе' : 'Расцеплено — по отдельности'}
				>
					{#if scalesLinked}
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M6.5 9.5 L9.5 6.5 M5 11 a3 3 0 0 1 0-4 l1.5-1.5 a3 3 0 0 1 4.2 0 M11 5 a3 3 0 0 1 0 4 l-1.5 1.5 a3 3 0 0 1-4.2 0"
								fill="none"
								stroke="currentColor"
								stroke-width="1.5"
								stroke-linecap="round"
							/>
						</svg>
					{:else}
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M5 11 a3 3 0 0 1 0-4 l1.2-1.2 M11 5 a3 3 0 0 1 0 4 l-1.2 1.2 M2.5 2.5 L5.5 5.5 M10.5 10.5 L13.5 13.5"
								fill="none"
								stroke="currentColor"
								stroke-width="1.5"
								stroke-linecap="round"
							/>
						</svg>
					{/if}
				</button>
				<label class="scale-field">
					<span>Коэф. Y</span>
					<input
						type="number"
						step="0.001"
						min="0.001"
						max="20"
						value={scene.mapScaleY}
						oninput={onScaleYInput}
					/>
				</label>
			</div>
		{/if}
	</section>

	<section class="group">
		<h2>Сетка</h2>

		<label class="check">
			<input type="checkbox" bind:checked={scene.grid.visible} onchange={persist} />
			<span>Показывать</span>
		</label>

		<div class="segmented" role="group">
			<button
				class:active={scene.grid.type === 'square'}
				onclick={() => {
					scene.grid.type = 'square';
					persist();
				}}
			>
				Квадрат
			</button>
			<button
				class:active={scene.grid.type === 'hex'}
				onclick={() => {
					scene.grid.type = 'hex';
					persist();
				}}
			>
				Гекс
			</button>
		</div>

		{#if scene.grid.type === 'hex'}
			<div class="segmented" role="group">
				<button
					class:active={scene.grid.hexOrientation === 'pointy'}
					onclick={() => {
						scene.grid.hexOrientation = 'pointy';
						persist();
					}}
					title="Pointy-top"
				>
					Вершина ↑
				</button>
				<button
					class:active={scene.grid.hexOrientation === 'flat'}
					onclick={() => {
						scene.grid.hexOrientation = 'flat';
						persist();
					}}
					title="Flat-top"
				>
					Сторона ↑
				</button>
			</div>
		{/if}

		<SliderField
			label="Размер"
			bind:value={scene.grid.size}
			min={15}
			max={200}
			suffix="px"
			onchange={persist}
		/>

		<SliderField
			label="Смещение X"
			bind:value={scene.grid.offsetX}
			min={-200}
			max={200}
			onchange={persist}
		/>

		<SliderField
			label="Смещение Y"
			bind:value={scene.grid.offsetY}
			min={-200}
			max={200}
			onchange={persist}
		/>

		<SliderField
			label="Прозрачность"
			bind:value={scene.grid.opacity}
			min={0}
			max={1}
			step={0.05}
			percent
			onchange={persist}
		/>

		<div class="row">
			<label class="color-label">
				<span>Цвет</span>
				<input type="color" bind:value={scene.grid.color} onchange={persist} />
			</label>
			<label class="check inline">
				<input type="checkbox" bind:checked={scene.grid.snap} onchange={persist} />
				<span>Прилипание</span>
			</label>
		</div>
	</section>

	<section class="group">
		<h2>Токены</h2>
		<button class="btn primary" onclick={addToken} disabled={!scene.mapImage}>
			＋ Добавить токен
		</button>
		<div class="meta">{scene.tokens.length} на карте</div>
	</section>

	<section class="group">
		<h2>Разметка</h2>
		<button
			class="btn"
			class:active={scene.drawingMode}
			onclick={() => scene.setDrawingMode(!scene.drawingMode)}
			disabled={!scene.mapImage}
		>
			{scene.drawingMode ? 'Выйти из режима рисования' : 'Режим рисования'}
		</button>

		{#if scene.drawingMode}
			<div class="tools">
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'select'}
					onclick={() => scene.setActiveTool('select')}
					title="Выбор"
				>
					Выбор
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'pen'}
					onclick={() => scene.setActiveTool('pen')}
					title="Карандаш"
				>
					Карандаш
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'line'}
					onclick={() => scene.setActiveTool('line')}
					title="Линия"
				>
					Линия
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'arrow'}
					onclick={() => scene.setActiveTool('arrow')}
					title="Стрелка"
				>
					Стрелка
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'oval'}
					onclick={() => scene.setActiveTool('oval')}
					title="Овал"
				>
					Овал
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'text'}
					onclick={() => scene.setActiveTool('text')}
					title="Текст"
				>
					Текст
				</button>
				<button
					class="tool-btn"
					class:active={scene.activeTool === 'eraser'}
					onclick={() => scene.setActiveTool('eraser')}
					title="Ластик"
				>
					Ластик
				</button>
			</div>

			{#if scene.activeTool === 'oval'}
				<label class="check">
					<input type="checkbox" bind:checked={scene.drawingStyle.ovalFilled} />
					<span>Заливка</span>
				</label>
			{/if}

			{#if scene.activeTool === 'text'}
				<SliderField
					label="Размер шрифта"
					bind:value={scene.drawingStyle.fontSize}
					min={10}
					max={72}
					suffix="px"
				/>
			{/if}

			{#if scene.activeTool !== 'select' && scene.activeTool !== 'eraser'}
				<SliderField
					label="Толщина"
					bind:value={scene.drawingStyle.strokeWidth}
					min={1}
					max={20}
					suffix="px"
				/>

				<SliderField
					label="Прозрачность"
					bind:value={scene.drawingStyle.opacity}
					min={0.1}
					max={1}
					step={0.05}
					percent
				/>

				<label class="color-label">
					<span>Цвет</span>
					<input type="color" bind:value={scene.drawingStyle.color} />
				</label>
			{/if}

			<button class="btn subtle" onclick={askClearShapes} disabled={scene.shapes.length === 0}>
				Очистить всю разметку
			</button>
		{/if}

		<label class="check">
			<input
				type="checkbox"
				bind:checked={scene.shapesVisible}
				onchange={persist}
			/>
			<span>Показывать разметку</span>
		</label>
		<div class="meta">{scene.shapes.length} элементов</div>
	</section>

	<section class="group">
		<h2>Сессия</h2>
		<button
			class="btn"
			class:active={scene.networkRole === 'host'}
			onclick={() => (shareDialogOpen = true)}
			disabled={!scene.mapImage}
		>
			{scene.networkRole === 'host' ? `Делитесь · ${scene.sessionCode}` : 'Поделиться с игроками'}
		</button>
	</section>

	<section class="group">
		<h2>Сцена</h2>
		<div class="row split">
			<button class="btn subtle" onclick={downloadScene}>Экспорт</button>
			<button class="btn subtle" onclick={() => sceneInput?.click()}>Импорт</button>
		</div>
		<input
			bind:this={sceneInput}
			type="file"
			accept="application/json"
			onchange={onSceneImport}
			hidden
		/>
		{#if importError}
			<div class="error">{importError}</div>
		{/if}
	</section>

	<footer class="hints">
		<div><kbd>2×клик</kbd> настройки токена</div>
		<div><kbd>Del</kbd> удалить</div>
		<div><kbd>Esc</kbd> закрыть / снять выбор</div>
		<div><kbd>Колесо</kbd> зум, <kbd>drag</kbd> пан</div>
	</footer>
</aside>

<Confirm
	open={clearConfirmOpen}
	title="Очистить всю разметку?"
	detail="{scene.shapes.length} эл. будет удалено"
	onconfirm={doClearShapes}
	oncancel={() => (clearConfirmOpen = false)}
/>

<ShareDialog open={shareDialogOpen} onclose={() => (shareDialogOpen = false)} />

<style>
	.panel {
		background: var(--color-panel);
		border-right: 1px solid var(--color-border);
		padding: 20px 18px 14px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 22px;
		font-family: var(--font-ui);
		height: 100%;
		box-sizing: border-box;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 12px;
		padding-bottom: 2px;
	}
	.brand h1 {
		font-size: 18px;
		font-weight: 600;
		letter-spacing: 0.03em;
		margin: 0;
		line-height: 1;
	}
	.brand .tag {
		color: var(--color-muted);
		font-size: 11px;
		letter-spacing: 0.15em;
		text-transform: uppercase;
		margin-top: 3px;
	}
	.logo {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
	}

	.collapse-btn {
		margin-left: auto;
		background: none;
		border: 1px solid transparent;
		border-radius: 4px;
		color: var(--color-muted);
		cursor: pointer;
		padding: 6px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			color 120ms ease,
			background 120ms ease,
			border-color 120ms ease;
	}
	.collapse-btn:hover {
		color: var(--color-text);
		background: var(--color-panel-alt);
		border-color: var(--color-border);
	}
	.collapse-btn svg {
		width: 14px;
		height: 14px;
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.group h2 {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-muted);
		margin: 0 0 4px;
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
	.btn:hover:not(:disabled) {
		background: #1f1f28;
		border-color: var(--color-border-hi);
	}
	.btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.btn.active {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 22%, var(--color-panel-alt));
	}
	.tools {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 6px;
	}
	.tool-btn {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 10px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 12px;
		cursor: pointer;
		transition:
			border-color 120ms ease,
			background 120ms ease;
	}
	.tool-btn:hover {
		border-color: var(--color-border-hi);
	}
	.tool-btn.active {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 22%, var(--color-panel-alt));
	}
	.btn.primary {
		background: var(--color-accent);
		border-color: var(--color-accent);
		color: #fff;
	}
	.btn.primary:hover:not(:disabled) {
		background: #d85c5c;
		border-color: #d85c5c;
	}
	.btn.subtle {
		flex: 1;
	}

	.meta {
		color: var(--color-muted);
		font-size: 12px;
		font-family: var(--font-mono);
	}

	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
		font-size: 13px;
	}
	.check.inline {
		margin-left: auto;
	}
	.check input {
		accent-color: var(--color-accent);
		margin: 0;
	}

	.segmented {
		display: flex;
		border: 1px solid var(--color-border);
		border-radius: 6px;
		overflow: hidden;
	}
	.segmented button {
		flex: 1;
		background: transparent;
		color: var(--color-text);
		border: none;
		padding: 8px 10px;
		font-size: 12px;
		font-family: inherit;
		cursor: pointer;
		transition: background 120ms ease;
	}
	.segmented button + button {
		border-left: 1px solid var(--color-border);
	}
	.segmented button:hover {
		background: var(--color-panel-alt);
	}
	.segmented button.active {
		background: var(--color-accent);
		color: #fff;
	}

	.scale-row {
		display: flex;
		align-items: flex-end;
		gap: 6px;
	}
	.link-btn {
		width: 28px;
		height: 30px;
		flex-shrink: 0;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		color: var(--color-muted);
		cursor: pointer;
		padding: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			color 120ms ease,
			border-color 120ms ease,
			background 120ms ease;
	}
	.link-btn:hover {
		color: var(--color-text);
		border-color: var(--color-border-hi);
	}
	.link-btn.active {
		color: var(--color-accent);
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 18%, var(--color-panel-alt));
	}
	.link-btn svg {
		width: 16px;
		height: 16px;
	}
	.scale-field {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-size: 11px;
		color: var(--color-muted);
		letter-spacing: 0.05em;
	}
	.scale-field input[type='number'] {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		padding: 6px 8px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 13px;
		outline: none;
		transition: border-color 120ms ease;
	}
	.scale-field input[type='number']:focus {
		border-color: var(--color-accent);
	}

	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.row.split > * {
		flex: 1;
	}
	.color-label {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		color: var(--color-muted);
	}
	.color-label input[type='color'] {
		width: 28px;
		height: 22px;
		border: 1px solid var(--color-border);
		border-radius: 4px;
		background: transparent;
		cursor: pointer;
		padding: 0;
	}

	.hints {
		margin-top: auto;
		padding-top: 14px;
		border-top: 1px solid var(--color-border);
		font-size: 11px;
		color: var(--color-muted);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	kbd {
		display: inline-block;
		padding: 1px 6px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-bottom-width: 2px;
		border-radius: 3px;
		font-family: var(--font-mono);
		font-size: 10px;
		color: var(--color-text);
	}

	.error {
		color: var(--color-accent);
		font-size: 12px;
	}
</style>
