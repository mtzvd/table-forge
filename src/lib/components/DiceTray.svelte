<script lang="ts">
	import { fly } from 'svelte/transition';
	import { rollExpression, type RollResult } from '$lib/dice/roll';

	const QUICK = [4, 6, 8, 10, 12, 20, 100];
	const HISTORY_LIMIT = 15;

	let expanded = $state(false);
	let expression = $state('');
	let error = $state<string | null>(null);
	let history = $state<RollResult[]>([]);
	let inputEl: HTMLInputElement | undefined = $state();
	let modifier = $state(0);
	let count = $state(1);

	$effect(() => {
		if (expanded) queueMicrotask(() => inputEl?.focus());
	});

	function doRoll(expr: string) {
		try {
			const r = rollExpression(expr);
			history = [r, ...history].slice(0, HISTORY_LIMIT);
			error = null;
			return r;
		} catch (e) {
			error = (e as Error).message;
			return null;
		}
	}

	function rollFromInput() {
		if (!expression.trim()) return;
		const r = doRoll(expression);
		if (r) expression = '';
	}

	function rollQuick(sides: number) {
		const mod = Number.isFinite(modifier) ? Math.trunc(modifier) : 0;
		const n = Number.isFinite(count) && count >= 1 ? Math.trunc(count) : 1;
		const suffix = mod === 0 ? '' : mod > 0 ? `+${mod}` : `${mod}`;
		doRoll(`${n}d${sides}${suffix}`);
	}

	function bumpMod(delta: number) {
		const v = Number.isFinite(modifier) ? Math.trunc(modifier) : 0;
		modifier = v + delta;
	}

	function onModInput(e: Event) {
		const raw = (e.target as HTMLInputElement).value;
		if (raw === '' || raw === '-') {
			modifier = 0;
			return;
		}
		const n = Number(raw);
		if (Number.isFinite(n)) modifier = Math.trunc(n);
	}

	function bumpCount(delta: number) {
		const v = Number.isFinite(count) ? Math.trunc(count) : 1;
		count = Math.min(100, Math.max(1, v + delta));
	}

	function onCountInput(e: Event) {
		const raw = (e.target as HTMLInputElement).value;
		if (raw === '') {
			count = 1;
			return;
		}
		const n = Number(raw);
		if (Number.isFinite(n)) count = Math.min(100, Math.max(1, Math.trunc(n)));
	}

	function onKeyDown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			rollFromInput();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			expanded = false;
		}
	}

	function clearHistory() {
		history = [];
		error = null;
	}

	const lastRoll = $derived(history[0] ?? null);
</script>

<div class="tray" class:expanded>
	{#if !expanded}
		<button
			class="pill"
			type="button"
			onclick={() => (expanded = true)}
			title="Кубики"
			aria-label="Открыть дайстрей"
		>
			<span class="dice-icon" aria-hidden="true">⬢</span>
			{#if lastRoll}
				<span class="last-total">{lastRoll.total}</span>
				<span class="last-expr">{lastRoll.expression}</span>
			{:else}
				<span class="pill-label">Кубики</span>
			{/if}
		</button>
	{:else}
		<div class="panel" transition:fly={{ y: 20, duration: 160 }}>
			<header>
				<h3>Кубики</h3>
				<button
					type="button"
					class="close"
					onclick={() => (expanded = false)}
					aria-label="Свернуть"
				>
					×
				</button>
			</header>

			<div class="input-row">
				<input
					bind:this={inputEl}
					bind:value={expression}
					onkeydown={onKeyDown}
					type="text"
					placeholder="2d6+3"
					spellcheck="false"
					autocomplete="off"
				/>
				<button type="button" class="btn primary" onclick={rollFromInput}>Бросить</button>
			</div>

			{#if error}
				<div class="error">{error}</div>
			{/if}

			<div class="mod-row">
				<span class="mod-label">Модификатор</span>
				<button type="button" class="mod-btn" onclick={() => bumpMod(-1)} aria-label="−1">−</button>
				<input
					type="number"
					class="mod-input"
					value={modifier}
					oninput={onModInput}
					aria-label="Значение модификатора"
				/>
				<button type="button" class="mod-btn" onclick={() => bumpMod(1)} aria-label="+1">+</button>
			</div>

			<div class="mod-row">
				<span class="mod-label">Костей</span>
				<button type="button" class="mod-btn" onclick={() => bumpCount(-1)} aria-label="−1">−</button>
				<input
					type="number"
					class="mod-input"
					min="1"
					max="100"
					value={count}
					oninput={onCountInput}
					aria-label="Количество костей"
				/>
				<button type="button" class="mod-btn" onclick={() => bumpCount(1)} aria-label="+1">+</button>
			</div>

			<div class="quick">
				{#each QUICK as sides (sides)}
					<button type="button" class="quick-btn" onclick={() => rollQuick(sides)}>
						d{sides}
					</button>
				{/each}
			</div>

			<div class="history" aria-live="polite">
				{#if history.length === 0}
					<div class="empty">Пока ничего не брошено</div>
				{:else}
					{#each history as r, i (i + '-' + r.expression)}
						<div class="roll">
							<span class="expr">{r.expression}</span>
							<span class="breakdown">{r.breakdown}</span>
							<span class="total">{r.total}</span>
						</div>
					{/each}
				{/if}
			</div>

			{#if history.length > 0}
				<button type="button" class="clear" onclick={clearHistory}>Очистить историю</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.tray {
		position: absolute;
		right: 16px;
		bottom: 16px;
		z-index: 30;
		font-family: var(--font-ui);
	}

	.pill {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 999px;
		padding: 8px 14px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 13px;
		cursor: pointer;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
		transition:
			background 120ms ease,
			border-color 120ms ease;
	}
	.pill:hover {
		border-color: var(--color-accent);
	}
	.dice-icon {
		color: var(--color-accent);
		font-size: 16px;
		line-height: 1;
	}
	.last-total {
		font-weight: 600;
		font-size: 15px;
		color: var(--color-text);
	}
	.last-expr {
		font-family: var(--font-mono);
		font-size: 11px;
		color: var(--color-muted);
	}
	.pill-label {
		font-size: 12px;
		color: var(--color-muted);
		letter-spacing: 0.05em;
	}

	.panel {
		width: 300px;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 10px;
		padding: 14px 14px 12px;
		color: var(--color-text);
		display: flex;
		flex-direction: column;
		gap: 10px;
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h3 {
		margin: 0;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-muted);
	}
	.close {
		background: none;
		border: none;
		color: var(--color-muted);
		font-size: 20px;
		line-height: 1;
		cursor: pointer;
		padding: 0 4px;
		border-radius: 4px;
		font-family: inherit;
	}
	.close:hover {
		color: var(--color-text);
		background: var(--color-panel-alt);
	}

	.input-row {
		display: flex;
		gap: 6px;
	}
	input[type='text'] {
		flex: 1;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 7px 10px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 13px;
		outline: none;
		transition: border-color 120ms ease;
	}
	input[type='text']:focus {
		border-color: var(--color-accent);
	}

	.btn {
		background: var(--color-panel-alt);
		color: var(--color-text);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		padding: 7px 12px;
		font-size: 13px;
		font-family: inherit;
		cursor: pointer;
		transition:
			background 120ms ease,
			border-color 120ms ease;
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

	.error {
		font-size: 12px;
		color: var(--color-accent);
	}

	.mod-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.mod-label {
		flex: 1;
		font-size: 11px;
		color: var(--color-muted);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.mod-btn {
		width: 26px;
		height: 26px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		color: var(--color-text);
		font-family: inherit;
		font-size: 14px;
		line-height: 1;
		cursor: pointer;
		transition:
			border-color 120ms ease,
			background 120ms ease;
	}
	.mod-btn:hover {
		border-color: var(--color-accent);
	}
	.mod-input {
		width: 44px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		padding: 4px 6px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 13px;
		text-align: center;
		outline: none;
		transition: border-color 120ms ease;
		-moz-appearance: textfield;
		appearance: textfield;
	}
	.mod-input:focus {
		border-color: var(--color-accent);
	}
	.mod-input::-webkit-outer-spin-button,
	.mod-input::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}

	.quick {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
	}
	.quick-btn {
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 5px;
		padding: 6px 0;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 11px;
		cursor: pointer;
		transition:
			border-color 120ms ease,
			background 120ms ease;
	}
	.quick-btn:hover {
		border-color: var(--color-accent);
	}

	.history {
		max-height: 220px;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 4px;
		border-top: 1px solid var(--color-border);
		padding-top: 8px;
	}
	.empty {
		color: var(--color-muted);
		font-size: 12px;
		padding: 6px 0;
	}
	.roll {
		display: grid;
		grid-template-columns: 70px 1fr auto;
		align-items: baseline;
		gap: 8px;
		padding: 4px 0;
		font-size: 12px;
		border-bottom: 1px solid transparent;
	}
	.roll:not(:last-child) {
		border-bottom-color: var(--color-panel-alt);
	}
	.expr {
		font-family: var(--font-mono);
		color: var(--color-muted);
		white-space: nowrap;
	}
	.breakdown {
		font-family: var(--font-mono);
		color: var(--color-text);
		font-size: 11px;
		word-break: break-word;
	}
	.total {
		font-weight: 600;
		color: var(--color-accent);
		font-size: 14px;
	}

	.clear {
		background: transparent;
		border: none;
		color: var(--color-muted);
		font-size: 11px;
		cursor: pointer;
		padding: 4px;
		align-self: flex-end;
	}
	.clear:hover {
		color: var(--color-text);
	}
</style>
