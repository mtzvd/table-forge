export function snapSquare(
	x: number,
	y: number,
	size: number,
	offsetX: number,
	offsetY: number,
	tokenSize: number = 1
): { x: number; y: number } {
	// Even footprint → snap to grid-line intersection so the NxN block aligns to cells.
	// Odd footprint → snap to cell center.
	const even = tokenSize % 2 === 0;
	const col = Math.floor((x - offsetX) / size + (even ? 0.5 : 0));
	const row = Math.floor((y - offsetY) / size + (even ? 0.5 : 0));
	const k = even ? 0 : 0.5;
	return {
		x: offsetX + (col + k) * size,
		y: offsetY + (row + k) * size
	};
}
