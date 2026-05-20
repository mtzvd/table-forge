import type { HexOrientation } from '../types';

const SQRT3 = Math.sqrt(3);

/**
 * Hex math following the Red Blob Games conventions.
 * `size` is the hex radius (distance from center to vertex).
 */

export function hexToPixel(
	q: number,
	r: number,
	size: number,
	offsetX: number,
	offsetY: number,
	orientation: HexOrientation
): { x: number; y: number } {
	let x: number;
	let y: number;
	if (orientation === 'pointy') {
		x = size * (SQRT3 * q + (SQRT3 / 2) * r);
		y = size * (1.5 * r);
	} else {
		x = size * (1.5 * q);
		y = size * ((SQRT3 / 2) * q + SQRT3 * r);
	}
	return { x: x + offsetX, y: y + offsetY };
}

export function pixelToHex(
	x: number,
	y: number,
	size: number,
	offsetX: number,
	offsetY: number,
	orientation: HexOrientation
): { q: number; r: number } {
	const px = x - offsetX;
	const py = y - offsetY;
	let q: number;
	let r: number;
	if (orientation === 'pointy') {
		q = ((SQRT3 / 3) * px - (1 / 3) * py) / size;
		r = ((2 / 3) * py) / size;
	} else {
		q = ((2 / 3) * px) / size;
		r = ((-1 / 3) * px + (SQRT3 / 3) * py) / size;
	}
	return cubeRound(q, r);
}

export function snapHex(
	x: number,
	y: number,
	size: number,
	offsetX: number,
	offsetY: number,
	orientation: HexOrientation
): { x: number; y: number } {
	const { q, r } = pixelToHex(x, y, size, offsetX, offsetY, orientation);
	return hexToPixel(q, r, size, offsetX, offsetY, orientation);
}

function cubeRound(q: number, r: number): { q: number; r: number } {
	const s = -q - r;
	let rq = Math.round(q);
	let rr = Math.round(r);
	const rs = Math.round(s);
	const dq = Math.abs(rq - q);
	const dr = Math.abs(rr - r);
	const ds = Math.abs(rs - s);
	if (dq > dr && dq > ds) rq = -rr - rs;
	else if (dr > ds) rr = -rq - rs;
	return { q: rq, r: rr };
}

export function hexCorners(
	cx: number,
	cy: number,
	size: number,
	orientation: HexOrientation
): string {
	const pts: string[] = [];
	for (let i = 0; i < 6; i++) {
		const deg = orientation === 'pointy' ? 60 * i - 30 : 60 * i;
		const angle = (Math.PI / 180) * deg;
		pts.push(`${cx + size * Math.cos(angle)},${cy + size * Math.sin(angle)}`);
	}
	return pts.join(' ');
}

/**
 * Step distances between hex centers for iterating a grid.
 * For pointy-top: columns spaced by SQRT3*size, rows by 1.5*size (offset).
 * For flat-top:   columns spaced by 1.5*size (offset), rows by SQRT3*size.
 */
export function hexStep(size: number, orientation: HexOrientation) {
	if (orientation === 'pointy') {
		return { colStep: SQRT3 * size, rowStep: 1.5 * size };
	}
	return { colStep: 1.5 * size, rowStep: SQRT3 * size };
}
