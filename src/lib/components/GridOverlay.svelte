<script lang="ts">
	import type { GridConfig } from '$lib/types';
	import { hexCorners } from '$lib/grid/hex';

	let {
		width,
		height,
		grid
	}: {
		width: number;
		height: number;
		grid: GridConfig;
	} = $props();

	const SQRT3 = Math.sqrt(3);

	const squareLines = $derived.by(() => {
		if (grid.type !== 'square' || grid.size <= 0) return { v: [], h: [] };
		const v: number[] = [];
		const h: number[] = [];
		let x = grid.offsetX % grid.size;
		if (x < 0) x += grid.size;
		for (; x <= width; x += grid.size) v.push(x);
		let y = grid.offsetY % grid.size;
		if (y < 0) y += grid.size;
		for (; y <= height; y += grid.size) h.push(y);
		return { v, h };
	});

	// Iterate hexes in offset (row, col) coordinates. Unlike axial (q, r), the
	// offset rectangle aligns with the pixel rectangle, so a simple bounding box
	// fully covers the visible area for both orientations.
	const hexCells = $derived.by(() => {
		if (grid.type !== 'hex' || grid.size <= 0) return [];
		const cells: string[] = [];
		const s = grid.size;

		if (grid.hexOrientation === 'pointy') {
			// Rows stacked vertically every 1.5*s; odd rows shifted right by colStep/2.
			const rowStep = 1.5 * s;
			const colStep = SQRT3 * s;
			const rowStart = Math.floor((-s - grid.offsetY) / rowStep);
			const rowEnd = Math.ceil((height + s - grid.offsetY) / rowStep);
			for (let row = rowStart; row <= rowEnd; row++) {
				const y = grid.offsetY + row * rowStep;
				if (y < -s || y > height + s) continue;
				const shift = row & 1 ? colStep / 2 : 0;
				const colStart = Math.floor((-s - grid.offsetX - shift) / colStep);
				const colEnd = Math.ceil((width + s - grid.offsetX - shift) / colStep);
				for (let col = colStart; col <= colEnd; col++) {
					const x = grid.offsetX + col * colStep + shift;
					if (x < -s || x > width + s) continue;
					cells.push(hexCorners(x, y, s, 'pointy'));
				}
			}
		} else {
			// Columns stacked horizontally every 1.5*s; odd cols shifted down by rowStep/2.
			const colStep = 1.5 * s;
			const rowStep = SQRT3 * s;
			const colStart = Math.floor((-s - grid.offsetX) / colStep);
			const colEnd = Math.ceil((width + s - grid.offsetX) / colStep);
			for (let col = colStart; col <= colEnd; col++) {
				const x = grid.offsetX + col * colStep;
				if (x < -s || x > width + s) continue;
				const shift = col & 1 ? rowStep / 2 : 0;
				const rowStart = Math.floor((-s - grid.offsetY - shift) / rowStep);
				const rowEnd = Math.ceil((height + s - grid.offsetY - shift) / rowStep);
				for (let row = rowStart; row <= rowEnd; row++) {
					const y = grid.offsetY + row * rowStep + shift;
					if (y < -s || y > height + s) continue;
					cells.push(hexCorners(x, y, s, 'flat'));
				}
			}
		}
		return cells;
	});
</script>

<g style="opacity: {grid.opacity}; pointer-events: none;">
	{#if grid.type === 'square'}
		{#each squareLines.v as x}
			<line
				x1={x}
				y1={0}
				x2={x}
				y2={height}
				stroke={grid.color}
				stroke-width="1"
				vector-effect="non-scaling-stroke"
			/>
		{/each}
		{#each squareLines.h as y}
			<line
				x1={0}
				y1={y}
				x2={width}
				y2={y}
				stroke={grid.color}
				stroke-width="1"
				vector-effect="non-scaling-stroke"
			/>
		{/each}
	{:else}
		{#each hexCells as points}
			<polygon
				{points}
				fill="none"
				stroke={grid.color}
				stroke-width="1"
				vector-effect="non-scaling-stroke"
			/>
		{/each}
	{/if}
</g>
