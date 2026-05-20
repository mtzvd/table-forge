export type TokenSize = 1 | 2 | 3;

export interface Tracker {
	id: string;
	name: string;
	value: number;
	max?: number;
}

export interface Token {
	id: string;
	x: number;
	y: number;
	name: string;
	color: string;
	size: TokenSize;
	description?: string;
	trackers: Tracker[];
	image?: string;
}

export type GridType = 'square' | 'hex';
export type HexOrientation = 'pointy' | 'flat';

export interface GridConfig {
	type: GridType;
	hexOrientation: HexOrientation;
	size: number;
	offsetX: number;
	offsetY: number;
	color: string;
	opacity: number;
	visible: boolean;
	snap: boolean;
}

export function normalizeTokenSize(v: unknown): TokenSize {
	return v === 2 || v === 3 ? v : 1;
}

export function normalizeTracker(t: Tracker): Tracker {
	const value = Number.isFinite(t.value) ? t.value : 0;
	const max = Number.isFinite(t.max) ? t.max : undefined;
	return { id: t.id, name: t.name ?? '', value, max };
}

export function normalizeToken(t: Token): Token {
	return {
		...t,
		size: normalizeTokenSize(t.size),
		trackers: Array.isArray(t.trackers) ? t.trackers.map(normalizeTracker) : []
	};
}

export interface ShapeBase {
	id: string;
	color: string;
	strokeWidth: number;
	opacity: number;
}

export interface FreehandShape extends ShapeBase {
	type: 'freehand';
	points: { x: number; y: number }[];
}

export interface LineShape extends ShapeBase {
	type: 'line';
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}

export interface ArrowShape extends ShapeBase {
	type: 'arrow';
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}

export interface OvalShape extends ShapeBase {
	type: 'oval';
	cx: number;
	cy: number;
	rx: number;
	ry: number;
	fill?: string;
}

export interface TextShape extends ShapeBase {
	type: 'text';
	x: number;
	y: number;
	text: string;
	fontSize: number;
}

export type Shape = FreehandShape | LineShape | ArrowShape | OvalShape | TextShape;

export type ShapeInput = Shape extends infer S ? (S extends Shape ? Omit<S, 'id'> : never) : never;

export type DrawingTool = 'select' | 'pen' | 'line' | 'arrow' | 'oval' | 'text' | 'eraser';

export function normalizeShape(s: Shape): Shape | null {
	if (!s || typeof s.id !== 'string') return null;
	const base = {
		id: s.id,
		color: typeof s.color === 'string' ? s.color : '#ffffff',
		strokeWidth: Number.isFinite(s.strokeWidth) ? s.strokeWidth : 2,
		opacity: Number.isFinite(s.opacity) ? s.opacity : 1
	};
	switch (s.type) {
		case 'freehand':
			return { ...base, type: 'freehand', points: Array.isArray(s.points) ? s.points : [] };
		case 'line':
			return { ...base, type: 'line', x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 };
		case 'arrow':
			return { ...base, type: 'arrow', x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 };
		case 'oval':
			return {
				...base,
				type: 'oval',
				cx: s.cx,
				cy: s.cy,
				rx: s.rx,
				ry: s.ry,
				fill: typeof s.fill === 'string' ? s.fill : undefined
			};
		case 'text':
			return {
				...base,
				type: 'text',
				x: s.x,
				y: s.y,
				text: typeof s.text === 'string' ? s.text : '',
				fontSize: Number.isFinite(s.fontSize) ? s.fontSize : 18
			};
		default:
			return null;
	}
}

export interface SceneMeta {
	id: string;
	name: string;
}

export interface SceneExport {
	version: 1;
	mapImageDataUrl: string | null;
	mapWidth: number;
	mapHeight: number;
	mapScaleX: number;
	mapScaleY: number;
	grid: GridConfig;
	tokens: Token[];
	shapes: Shape[];
	shapesVisible: boolean;
}
