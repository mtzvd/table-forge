<script lang="ts">
	import type { Token } from '$lib/types';

	let {
		token,
		selected,
		cellSize,
		onpointerdown,
		ondblclick
	}: {
		token: Token;
		selected: boolean;
		cellSize: number;
		onpointerdown: (e: PointerEvent) => void;
		ondblclick: (e: MouseEvent) => void;
	} = $props();

	const radius = $derived(cellSize * token.size * 0.42);

	const initials = $derived.by(() => {
		const parts = token.name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
		const s = parts.map((w) => w[0] ?? '').join('').toUpperCase().slice(0, 2);
		return s || '?';
	});

	const textColor = $derived.by(() => {
		const c = token.color.replace('#', '');
		if (c.length !== 6) return '#ffffff';
		const r = parseInt(c.slice(0, 2), 16);
		const g = parseInt(c.slice(2, 4), 16);
		const b = parseInt(c.slice(4, 6), 16);
		const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
		return lum > 0.6 ? '#0a0a0b' : '#ffffff';
	});
</script>

<g class="token" class:selected {onpointerdown} {ondblclick}>
	{#if selected}
		<circle
			cx={token.x}
			cy={token.y}
			r={radius + 4}
			fill="none"
			stroke="#ffffff"
			stroke-width="2"
			stroke-dasharray="4 3"
			vector-effect="non-scaling-stroke"
			opacity="0.9"
		/>
	{/if}
	{#if token.image}
		<defs>
			<clipPath id={`token-clip-${token.id}`}>
				<circle cx={token.x} cy={token.y} r={radius} />
			</clipPath>
		</defs>
		<image
			href={token.image}
			x={token.x - radius}
			y={token.y - radius}
			width={radius * 2}
			height={radius * 2}
			preserveAspectRatio="xMidYMid slice"
			clip-path="url(#token-clip-{token.id})"
		/>
		<circle
			cx={token.x}
			cy={token.y}
			r={radius}
			fill="none"
			stroke={token.color}
			stroke-width="3"
			vector-effect="non-scaling-stroke"
		/>
	{:else}
		<circle
			cx={token.x}
			cy={token.y}
			r={radius}
			fill={token.color}
			stroke="rgba(0,0,0,0.65)"
			stroke-width="2"
			vector-effect="non-scaling-stroke"
		/>
		<text
			x={token.x}
			y={token.y}
			text-anchor="middle"
			dominant-baseline="central"
			fill={textColor}
			font-size={radius * 0.85}
			font-weight="600"
			class="initials"
		>
			{initials}
		</text>
	{/if}
	{#if token.name}
		<text
			x={token.x}
			y={token.y + radius + 14}
			text-anchor="middle"
			fill="#ffffff"
			stroke="rgba(0,0,0,0.85)"
			stroke-width="3"
			stroke-linejoin="round"
			paint-order="stroke"
			font-size="12"
			font-weight="500"
			class="label"
		>
			{token.name}
		</text>
	{/if}
</g>

<style>
	.token {
		cursor: grab;
	}
	.token:active {
		cursor: grabbing;
	}
	.token circle {
		transition: filter 120ms ease;
	}
	.token:hover circle {
		filter: brightness(1.15);
	}
	.initials,
	.label {
		pointer-events: none;
		user-select: none;
		font-family: var(--font-ui);
	}
</style>
