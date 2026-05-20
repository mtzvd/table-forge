<script lang="ts">
	import { scene } from '$lib/state/scene.svelte';
	import { saveSceneToStorage } from '$lib/state/persistence';
	import type { TokenSize } from '$lib/types';
	import { fileToDownscaledDataUrl } from '$lib/utils/image';

	const PALETTE = [
		'#c94a4a',
		'#d98e3a',
		'#c9b04a',
		'#6fa84a',
		'#4a8fa8',
		'#5b6fd9',
		'#9a5bd9',
		'#d95bb4',
		'#e8e8ea',
		'#8a8a92',
		'#2a2a30',
		'#ffffff'
	];

	const token = $derived(scene.editingToken);

	function updateName(e: Event) {
		if (!token) return;
		scene.updateToken(token.id, { name: (e.target as HTMLInputElement).value });
		saveSceneToStorage();
	}

	function setColor(color: string) {
		if (!token) return;
		scene.updateToken(token.id, { color });
		saveSceneToStorage();
	}

	function setSize(size: TokenSize) {
		if (!token) return;
		scene.updateToken(token.id, { size });
		saveSceneToStorage();
	}

	function updateDescription(e: Event) {
		if (!token) return;
		scene.updateToken(token.id, { description: (e.target as HTMLTextAreaElement).value });
		saveSceneToStorage();
	}

	function addTracker() {
		if (!token) return;
		scene.addTracker(token.id);
		saveSceneToStorage();
	}

	function removeTracker(trackerId: string) {
		if (!token) return;
		scene.removeTracker(token.id, trackerId);
		saveSceneToStorage();
	}

	function setTrackerName(trackerId: string, e: Event) {
		if (!token) return;
		scene.updateTracker(token.id, trackerId, { name: (e.target as HTMLInputElement).value });
		saveSceneToStorage();
	}

	function setTrackerValue(trackerId: string, value: number) {
		if (!token) return;
		scene.updateTracker(token.id, trackerId, { value });
		saveSceneToStorage();
	}

	function onTrackerValueInput(trackerId: string, e: Event) {
		const raw = (e.target as HTMLInputElement).value;
		const n = raw === '' || raw === '-' ? 0 : Number(raw);
		if (Number.isFinite(n)) setTrackerValue(trackerId, n);
	}

	function onTrackerMaxInput(trackerId: string, e: Event) {
		if (!token) return;
		const raw = (e.target as HTMLInputElement).value;
		const max = raw === '' ? undefined : Number(raw);
		if (max === undefined || Number.isFinite(max)) {
			scene.updateTracker(token.id, trackerId, { max });
			saveSceneToStorage();
		}
	}

	function bumpTracker(trackerId: string, current: number, delta: number) {
		setTrackerValue(trackerId, current + delta);
	}

	let imageInput: HTMLInputElement | undefined = $state();
	let imageError = $state<string | null>(null);
	let imageBusy = $state(false);

	async function onImageChange(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || !token) return;
		imageError = null;
		imageBusy = true;
		try {
			const dataUrl = await fileToDownscaledDataUrl(file, 256);
			scene.updateToken(token.id, { image: dataUrl });
			saveSceneToStorage();
		} catch (err) {
			imageError = (err as Error).message;
		} finally {
			imageBusy = false;
		}
	}

	function clearImage() {
		if (!token) return;
		scene.updateToken(token.id, { image: undefined });
		saveSceneToStorage();
	}

	function del() {
		if (!token) return;
		scene.requestDelete(token.id);
	}

	function close() {
		scene.edit(null);
	}
</script>

{#if token}
	<aside class="editor">
		<header>
			<h2>Токен</h2>
			<button class="close" onclick={close} aria-label="Закрыть">×</button>
		</header>

		<label class="field">
			<span class="label">Имя</span>
			<input type="text" value={token.name} oninput={updateName} spellcheck="false" />
		</label>

		<div class="field">
			<span class="label">Картинка</span>
			<div class="image-row">
				<div class="image-preview" style="border-color: {token.color};">
					{#if token.image}
						<img src={token.image} alt="Портрет токена" />
					{:else}
						<span class="image-placeholder">нет</span>
					{/if}
				</div>
				<div class="image-actions">
					<button
						type="button"
						class="btn subtle"
						onclick={() => imageInput?.click()}
						disabled={imageBusy}
					>
						{imageBusy ? 'Загрузка…' : token.image ? 'Сменить' : 'Загрузить'}
					</button>
					{#if token.image}
						<button type="button" class="btn subtle" onclick={clearImage}>Убрать</button>
					{/if}
				</div>
				<input
					bind:this={imageInput}
					type="file"
					accept="image/*"
					onchange={onImageChange}
					hidden
				/>
			</div>
			{#if imageError}
				<div class="image-error">{imageError}</div>
			{/if}
		</div>

		<div class="field">
			<span class="label">Размер</span>
			<div class="sizes" role="radiogroup" aria-label="Размер токена">
				{#each [1, 2, 3] as s (s)}
					<button
						type="button"
						class="size-btn"
						class:active={token.size === s}
						role="radio"
						aria-checked={token.size === s}
						onclick={() => setSize(s as TokenSize)}
					>
						{s}×{s}
					</button>
				{/each}
			</div>
		</div>

		<label class="field">
			<span class="label">Описание</span>
			<textarea
				rows="4"
				value={token.description ?? ''}
				oninput={updateDescription}
				spellcheck="false"
				placeholder="Заметки, статы, состояния…"
			></textarea>
		</label>

		<div class="field">
			<span class="label">Трекеры</span>
			<div class="trackers">
				{#each token.trackers as tr (tr.id)}
					<div class="tracker">
						<div class="tracker-row">
							<input
								class="tracker-name"
								type="text"
								value={tr.name}
								oninput={(e) => setTrackerName(tr.id, e)}
								placeholder="Имя"
								spellcheck="false"
							/>
							<button
								type="button"
								class="tracker-del"
								onclick={() => removeTracker(tr.id)}
								aria-label="Удалить трекер"
								title="Удалить"
							>
								×
							</button>
						</div>
						<div class="tracker-row tracker-values">
							<button
								type="button"
								class="bump"
								onclick={() => bumpTracker(tr.id, tr.value, -1)}
								aria-label="−1"
							>
								−
							</button>
							<input
								class="tracker-num"
								type="number"
								value={tr.value}
								oninput={(e) => onTrackerValueInput(tr.id, e)}
								aria-label="Значение"
							/>
							<button
								type="button"
								class="bump"
								onclick={() => bumpTracker(tr.id, tr.value, 1)}
								aria-label="+1"
							>
								+
							</button>
							<span class="sep">/</span>
							<input
								class="tracker-num"
								type="number"
								value={tr.max ?? ''}
								oninput={(e) => onTrackerMaxInput(tr.id, e)}
								placeholder="max"
								aria-label="Максимум"
							/>
						</div>
					</div>
				{/each}
				<button type="button" class="tracker-add" onclick={addTracker}>+ трекер</button>
			</div>
		</div>

		<div class="field">
			<span class="label">Цвет</span>
			<div class="palette">
				{#each PALETTE as c}
					<button
						type="button"
						class="swatch"
						class:active={token.color.toLowerCase() === c.toLowerCase()}
						style="background: {c}"
						onclick={() => setColor(c)}
						aria-label={c}
					></button>
				{/each}
				<label class="swatch custom" title="Свой цвет">
					<input
						type="color"
						value={token.color}
						oninput={(e) => setColor((e.target as HTMLInputElement).value)}
					/>
				</label>
			</div>
		</div>

		<div class="field">
			<span class="label">Координаты</span>
			<div class="coords">
				<span class="mono">x: {Math.round(token.x)}</span>
				<span class="mono">y: {Math.round(token.y)}</span>
			</div>
		</div>

		<button class="btn danger" onclick={del}>Удалить токен</button>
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
		gap: 18px;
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

	input[type='text'] {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 10px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 14px;
		outline: none;
		transition: border-color 120ms ease;
	}
	input[type='text']:focus {
		border-color: var(--color-accent);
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
		min-height: 72px;
		transition: border-color 120ms ease;
	}
	textarea:focus {
		border-color: var(--color-accent);
	}

	.sizes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.size-btn {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 8px 0;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 13px;
		cursor: pointer;
		transition:
			border-color 120ms ease,
			background 120ms ease;
	}
	.size-btn:hover {
		border-color: var(--color-border-hi);
	}
	.size-btn.active {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 18%, var(--color-panel-alt));
	}

	.image-row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.image-preview {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		border: 2px solid var(--color-border);
		background: var(--color-panel-alt);
		overflow: hidden;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.image-preview img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.image-placeholder {
		font-size: 10px;
		color: var(--color-muted);
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.image-actions {
		display: flex;
		flex-direction: column;
		gap: 6px;
		flex: 1;
	}
	.btn.subtle {
		flex: 1;
	}
	.image-error {
		margin-top: 6px;
		color: var(--color-accent);
		font-size: 12px;
	}

	.trackers {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.tracker {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 8px;
	}
	.tracker-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.tracker-name {
		flex: 1;
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: 5px;
		padding: 6px 8px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 13px;
		outline: none;
		transition: border-color 120ms ease;
	}
	.tracker-name:focus {
		border-color: var(--color-accent);
	}
	.tracker-del {
		background: none;
		border: none;
		color: var(--color-muted);
		font-size: 18px;
		line-height: 1;
		width: 24px;
		height: 24px;
		cursor: pointer;
		border-radius: 4px;
		font-family: inherit;
	}
	.tracker-del:hover {
		color: var(--color-accent);
		background: var(--color-panel);
	}
	.tracker-values {
		justify-content: flex-start;
	}
	.bump {
		flex: 0 0 28px;
		height: 28px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 15px;
		line-height: 1;
		cursor: pointer;
		transition:
			background 120ms ease,
			border-color 120ms ease;
	}
	.bump:hover {
		border-color: var(--color-accent);
	}
	.tracker-num {
		width: 56px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		padding: 5px 6px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 13px;
		outline: none;
		text-align: center;
		transition: border-color 120ms ease;
	}
	.tracker-num:focus {
		border-color: var(--color-accent);
	}
	.tracker-num::-webkit-outer-spin-button,
	.tracker-num::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}
	.tracker-num {
		-moz-appearance: textfield;
		appearance: textfield;
	}
	.sep {
		color: var(--color-muted);
		font-family: var(--font-mono);
	}
	.tracker-add {
		background: transparent;
		border: 1px dashed var(--color-border);
		border-radius: 6px;
		padding: 8px;
		color: var(--color-muted);
		font-family: inherit;
		font-size: 13px;
		cursor: pointer;
		transition:
			color 120ms ease,
			border-color 120ms ease;
	}
	.tracker-add:hover {
		color: var(--color-text);
		border-color: var(--color-border-hi);
	}

	.palette {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 6px;
	}
	.swatch {
		aspect-ratio: 1;
		border-radius: 6px;
		border: 2px solid var(--color-border);
		cursor: pointer;
		padding: 0;
		transition:
			transform 120ms ease,
			border-color 120ms ease;
	}
	.swatch:hover {
		transform: translateY(-1px);
		border-color: var(--color-border-hi);
	}
	.swatch.active {
		border-color: #ffffff;
		box-shadow: 0 0 0 2px var(--color-panel);
	}
	.swatch.custom {
		background: linear-gradient(135deg, #c94a4a, #d98e3a, #6fa84a, #4a8fa8, #5b6fd9, #9a5bd9);
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.swatch.custom input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
		width: 100%;
		height: 100%;
	}

	.coords {
		display: flex;
		gap: 12px;
		font-size: 12px;
		color: var(--color-muted);
	}
	.mono {
		font-family: var(--font-mono);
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
			border-color 120ms ease,
			color 120ms ease;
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
