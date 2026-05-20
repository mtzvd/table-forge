<script lang="ts">
	let {
		label,
		value = $bindable(),
		min,
		max,
		step = 1,
		suffix = '',
		percent = false,
		onchange
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step?: number;
		suffix?: string;
		percent?: boolean;
		onchange?: () => void;
	} = $props();

	const displaySuffix = $derived(percent ? '%' : suffix);

	function displayValue(v: number): number {
		return percent ? Math.round(v * 100) : v;
	}

	function commit(raw: number) {
		if (!Number.isFinite(raw)) return;
		const clamped = Math.min(max, Math.max(min, raw));
		if (clamped === value) return;
		value = clamped;
		onchange?.();
	}

	function onNumberInput(e: Event) {
		const s = (e.target as HTMLInputElement).value;
		if (s === '' || s === '-') return;
		const n = Number(s);
		if (!Number.isFinite(n)) return;
		commit(percent ? n / 100 : n);
	}

	function onRangeChange() {
		onchange?.();
	}
</script>

<label class="slider">
	<div class="slider-head">
		<span>{label}</span>
		<div class="value">
			<input
				type="number"
				class="mono num"
				min={percent ? 0 : min}
				max={percent ? 100 : max}
				step={percent ? 1 : step}
				value={displayValue(value)}
				oninput={onNumberInput}
			/>
			{#if displaySuffix}<span class="suffix">{displaySuffix}</span>{/if}
		</div>
	</div>
	<input type="range" {min} {max} {step} bind:value onchange={onRangeChange} />
</label>

<style>
	.slider {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.slider-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 12px;
		color: var(--color-muted);
	}
	.value {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.num {
		width: 48px;
		background: var(--color-panel-alt);
		border: 1px solid var(--color-border);
		border-radius: 4px;
		padding: 1px 4px;
		color: var(--color-text);
		font-family: var(--font-mono);
		font-size: 12px;
		text-align: right;
		outline: none;
		transition: border-color 120ms ease;
		-moz-appearance: textfield;
		appearance: textfield;
	}
	.num:focus {
		border-color: var(--color-accent);
	}
	.num::-webkit-outer-spin-button,
	.num::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}
	.suffix {
		font-family: var(--font-mono);
		color: var(--color-muted);
		font-size: 12px;
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--color-accent);
	}
</style>
