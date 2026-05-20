<script lang="ts">
	import type { Shape } from '$lib/types';

	let {
		shapes,
		interactive = false,
		selectedShapeId = null,
		onshapepointerdown
	}: {
		shapes: Shape[];
		interactive?: boolean;
		selectedShapeId?: string | null;
		onshapepointerdown?: (e: PointerEvent, id: string) => void;
	} = $props();

	function freehandPath(points: { x: number; y: number }[]): string {
		if (points.length === 0) return '';
		let d = `M ${points[0].x} ${points[0].y}`;
		for (let i = 1; i < points.length; i++) {
			d += ` L ${points[i].x} ${points[i].y}`;
		}
		return d;
	}

	function hit(e: PointerEvent, id: string) {
		if (!interactive || !onshapepointerdown) return;
		e.stopPropagation();
		onshapepointerdown(e, id);
	}

	// Bounding box of a shape, used for the selection outline.
	function bbox(s: Shape): { x: number; y: number; w: number; h: number } | null {
		if (s.type === 'freehand') {
			if (s.points.length === 0) return null;
			let minX = s.points[0].x, maxX = s.points[0].x;
			let minY = s.points[0].y, maxY = s.points[0].y;
			for (const p of s.points) {
				if (p.x < minX) minX = p.x;
				if (p.x > maxX) maxX = p.x;
				if (p.y < minY) minY = p.y;
				if (p.y > maxY) maxY = p.y;
			}
			return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
		}
		if (s.type === 'line' || s.type === 'arrow') {
			const minX = Math.min(s.x1, s.x2);
			const maxX = Math.max(s.x1, s.x2);
			const minY = Math.min(s.y1, s.y2);
			const maxY = Math.max(s.y1, s.y2);
			return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
		}
		if (s.type === 'oval') {
			return { x: s.cx - s.rx, y: s.cy - s.ry, w: s.rx * 2, h: s.ry * 2 };
		}
		if (s.type === 'text') {
			// Approximate: width = fontSize * 0.6 per char, height = fontSize * 1.2.
			return {
				x: s.x,
				y: s.y,
				w: Math.max(s.text.length * s.fontSize * 0.6, s.fontSize),
				h: s.fontSize * 1.2
			};
		}
		return null;
	}
</script>

<defs>
	<marker
		id="shape-arrow-head"
		viewBox="0 0 10 10"
		refX="9"
		refY="5"
		markerWidth="6"
		markerHeight="6"
		markerUnits="strokeWidth"
		orient="auto-start-reverse"
	>
		<path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
	</marker>
</defs>

{#each shapes as s (s.id)}
	<g class="shape" class:interactive data-shape-id={s.id}>
		{#if s.type === 'freehand'}
			<!-- Wider transparent hit-target so thin strokes are easy to click. -->
			{#if interactive}
				<path
					d={freehandPath(s.points)}
					fill="none"
					stroke="transparent"
					stroke-width={Math.max(s.strokeWidth + 10, 14)}
					stroke-linecap="round"
					stroke-linejoin="round"
					onpointerdown={(e) => hit(e, s.id)}
				/>
			{/if}
			<path
				d={freehandPath(s.points)}
				fill="none"
				stroke={s.color}
				stroke-width={s.strokeWidth}
				stroke-linecap="round"
				stroke-linejoin="round"
				opacity={s.opacity}
				vector-effect="non-scaling-stroke"
				pointer-events="none"
			/>
		{:else if s.type === 'line'}
			{#if interactive}
				<line
					x1={s.x1}
					y1={s.y1}
					x2={s.x2}
					y2={s.y2}
					stroke="transparent"
					stroke-width={Math.max(s.strokeWidth + 10, 14)}
					stroke-linecap="round"
					onpointerdown={(e) => hit(e, s.id)}
				/>
			{/if}
			<line
				x1={s.x1}
				y1={s.y1}
				x2={s.x2}
				y2={s.y2}
				stroke={s.color}
				stroke-width={s.strokeWidth}
				stroke-linecap="round"
				opacity={s.opacity}
				vector-effect="non-scaling-stroke"
				pointer-events="none"
			/>
		{:else if s.type === 'arrow'}
			{#if interactive}
				<line
					x1={s.x1}
					y1={s.y1}
					x2={s.x2}
					y2={s.y2}
					stroke="transparent"
					stroke-width={Math.max(s.strokeWidth + 10, 14)}
					stroke-linecap="round"
					onpointerdown={(e) => hit(e, s.id)}
				/>
			{/if}
			<line
				x1={s.x1}
				y1={s.y1}
				x2={s.x2}
				y2={s.y2}
				stroke={s.color}
				stroke-width={s.strokeWidth}
				stroke-linecap="round"
				opacity={s.opacity}
				marker-end="url(#shape-arrow-head)"
				vector-effect="non-scaling-stroke"
				pointer-events="none"
			/>
		{:else if s.type === 'oval'}
			<ellipse
				cx={s.cx}
				cy={s.cy}
				rx={Math.abs(s.rx)}
				ry={Math.abs(s.ry)}
				fill={s.fill ?? 'none'}
				stroke={s.color}
				stroke-width={s.strokeWidth}
				opacity={s.opacity}
				vector-effect="non-scaling-stroke"
				pointer-events={interactive ? (s.fill ? 'all' : 'visibleStroke') : 'none'}
				onpointerdown={interactive ? (e) => hit(e, s.id) : undefined}
			/>
		{:else if s.type === 'text'}
			<text
				x={s.x}
				y={s.y}
				fill={s.color}
				font-size={s.fontSize}
				opacity={s.opacity}
				font-family="var(--font-ui)"
				dominant-baseline="hanging"
				pointer-events={interactive ? 'all' : 'none'}
				onpointerdown={interactive ? (e) => hit(e, s.id) : undefined}
			>
				{s.text}
			</text>
		{/if}

		{#if selectedShapeId === s.id}
			{@const b = bbox(s)}
			{#if b}
				<rect
					class="shape-selection"
					x={b.x - 4}
					y={b.y - 4}
					width={b.w + 8}
					height={b.h + 8}
					fill="none"
					stroke="#ffffff"
					stroke-width="1.5"
					stroke-dasharray="4 3"
					vector-effect="non-scaling-stroke"
					pointer-events="none"
				/>
			{/if}
		{/if}
	</g>
{/each}

<style>
	.shape.interactive {
		cursor: pointer;
	}
	.shape-selection {
		opacity: 0.9;
	}
</style>
