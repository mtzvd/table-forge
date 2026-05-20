<script lang="ts">
	import { untrack } from 'svelte';
	import { scene } from '$lib/state/scene.svelte';
	import { saveSceneToStorage } from '$lib/state/persistence';
	import { snapSquare } from '$lib/grid/square';
	import { snapHex } from '$lib/grid/hex';
	import GridOverlay from './GridOverlay.svelte';
	import ShapeLayer from './ShapeLayer.svelte';
	import Token from './Token.svelte';

	let { readonly = false }: { readonly?: boolean } = $props();

	let svgEl: SVGSVGElement | undefined = $state();
	let viewportW = $state(800);
	let viewportH = $state(600);

	let tx = $state(0);
	let ty = $state(0);
	let zoom = $state(1);

	type DragState =
		| { kind: 'none' }
		| { kind: 'pan'; startX: number; startY: number; startTx: number; startTy: number }
		| { kind: 'token'; id: string; offsetX: number; offsetY: number }
		| { kind: 'draw-pen'; points: { x: number; y: number }[] }
		| { kind: 'draw-line'; x1: number; y1: number; x2: number; y2: number; arrow: boolean }
		| { kind: 'draw-oval'; x1: number; y1: number; x2: number; y2: number; fill: boolean };

	let drag: DragState = $state({ kind: 'none' });

	// Preview of the shape currently being drawn (freehand points).
	let penPreview = $state<{ x: number; y: number }[] | null>(null);
	let linePreview = $state<{ x1: number; y1: number; x2: number; y2: number; arrow: boolean } | null>(null);
	let ovalPreview = $state<{ cx: number; cy: number; rx: number; ry: number; fill: boolean } | null>(null);
	let pendingText = $state<{ x: number; y: number; value: string } | null>(null);
	let textInputEl: HTMLInputElement | undefined = $state();

	const shapesInteractive = $derived(
		scene.drawingMode && (scene.activeTool === 'select' || scene.activeTool === 'eraser')
	);

	function onShapePointerDown(e: PointerEvent, id: string) {
		if (e.button !== 0) return;
		if (scene.activeTool === 'eraser') {
			scene.deleteShape(id);
			saveSceneToStorage();
			return;
		}
		if (scene.activeTool === 'select') {
			scene.selectShape(id);
		}
	}

	$effect(() => {
		if (pendingText) {
			// Autofocus on next tick so the element is actually in the DOM.
			queueMicrotask(() => textInputEl?.focus());
		}
	});

	// Drop any open text draft when the user leaves drawing mode or switches away from text tool.
	$effect(() => {
		if (!scene.drawingMode || scene.activeTool !== 'text') {
			if (pendingText) pendingText = null;
		}
	});

	// Clear shape selection when leaving drawing mode or switching away from select tool.
	$effect(() => {
		if (!scene.drawingMode || scene.activeTool !== 'select') {
			if (scene.selectedShapeId) scene.selectShape(null);
		}
	});

	function commitPendingText() {
		if (!pendingText) return;
		const value = pendingText.value.trim();
		if (value.length > 0) {
			scene.addShape({
				type: 'text',
				x: pendingText.x,
				y: pendingText.y,
				text: value,
				fontSize: scene.drawingStyle.fontSize,
				color: scene.drawingStyle.color,
				strokeWidth: 0,
				opacity: scene.drawingStyle.opacity
			});
			saveSceneToStorage();
		}
		pendingText = null;
	}

	function cancelPendingText() {
		pendingText = null;
	}

	function onTextInputKeyDown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			e.stopPropagation();
			commitPendingText();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			cancelPendingText();
		}
	}

	function screenToWorld(sx: number, sy: number): { x: number; y: number } {
		if (!svgEl) return { x: 0, y: 0 };
		const rect = svgEl.getBoundingClientRect();
		const vx = sx - rect.left;
		const vy = sy - rect.top;
		return {
			x: (vx - tx) / zoom,
			y: (vy - ty) / zoom
		};
	}

	function onWheel(e: WheelEvent) {
		if (!svgEl) return;
		e.preventDefault();
		const rect = svgEl.getBoundingClientRect();
		const mx = e.clientX - rect.left;
		const my = e.clientY - rect.top;
		const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
		const newZoom = Math.min(10, Math.max(0.05, zoom * factor));
		const worldX = (mx - tx) / zoom;
		const worldY = (my - ty) / zoom;
		tx = mx - worldX * newZoom;
		ty = my - worldY * newZoom;
		zoom = newZoom;
	}

	function onBackgroundPointerDown(e: PointerEvent) {
		if (e.button !== 0 && e.button !== 1) return; // left or middle
		// In readonly mode (viewer) all input besides pan is dead.
		if (readonly) {
			drag = {
				kind: 'pan',
				startX: e.clientX,
				startY: e.clientY,
				startTx: tx,
				startTy: ty
			};
			return;
		}
		// If a text draft is open, any click commits it first.
		if (pendingText) {
			commitPendingText();
			// Don't cascade — prevent this click from also starting a new interaction.
			return;
		}
		// Middle button always pans, even in drawing mode.
		if (scene.drawingMode && e.button === 0) {
			if (scene.activeTool === 'pen') {
				const world = screenToWorld(e.clientX, e.clientY);
				const points = [{ x: world.x, y: world.y }];
				drag = { kind: 'draw-pen', points };
				penPreview = points;
				return;
			}
			if (scene.activeTool === 'line' || scene.activeTool === 'arrow') {
				const world = screenToWorld(e.clientX, e.clientY);
				const arrow = scene.activeTool === 'arrow';
				drag = {
					kind: 'draw-line',
					x1: world.x,
					y1: world.y,
					x2: world.x,
					y2: world.y,
					arrow
				};
				linePreview = { x1: world.x, y1: world.y, x2: world.x, y2: world.y, arrow };
				return;
			}
			if (scene.activeTool === 'oval') {
				const world = screenToWorld(e.clientX, e.clientY);
				const fill = scene.drawingStyle.ovalFilled;
				drag = {
					kind: 'draw-oval',
					x1: world.x,
					y1: world.y,
					x2: world.x,
					y2: world.y,
					fill
				};
				ovalPreview = { cx: world.x, cy: world.y, rx: 0, ry: 0, fill };
				return;
			}
			if (scene.activeTool === 'text') {
				const world = screenToWorld(e.clientX, e.clientY);
				pendingText = { x: world.x, y: world.y, value: '' };
				return;
			}
		}
		drag = {
			kind: 'pan',
			startX: e.clientX,
			startY: e.clientY,
			startTx: tx,
			startTy: ty
		};
		scene.select(null);
	}

	function onTokenPointerDown(e: PointerEvent, id: string) {
		if (readonly) return;
		if (scene.drawingMode) return;
		if (e.button !== 0) return;
		e.stopPropagation();
		scene.select(id);
		const token = scene.tokens.find((t) => t.id === id);
		if (!token) return;
		const world = screenToWorld(e.clientX, e.clientY);
		drag = {
			kind: 'token',
			id,
			offsetX: world.x - token.x,
			offsetY: world.y - token.y
		};
	}

	function onTokenDblClick(e: MouseEvent, id: string) {
		if (readonly) return;
		if (scene.drawingMode) return;
		e.stopPropagation();
		scene.edit(id);
	}

	function onPointerMove(e: PointerEvent) {
		if (drag.kind === 'pan') {
			tx = drag.startTx + (e.clientX - drag.startX);
			ty = drag.startTy + (e.clientY - drag.startY);
		} else if (drag.kind === 'draw-pen') {
			const world = screenToWorld(e.clientX, e.clientY);
			const last = drag.points[drag.points.length - 1];
			// Skip near-duplicate points so path stays lean.
			const dx = world.x - last.x;
			const dy = world.y - last.y;
			if (dx * dx + dy * dy < 1) return;
			drag.points.push({ x: world.x, y: world.y });
			penPreview = [...drag.points];
		} else if (drag.kind === 'draw-line') {
			const world = screenToWorld(e.clientX, e.clientY);
			drag.x2 = world.x;
			drag.y2 = world.y;
			linePreview = { x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, arrow: drag.arrow };
		} else if (drag.kind === 'draw-oval') {
			const world = screenToWorld(e.clientX, e.clientY);
			drag.x2 = world.x;
			drag.y2 = world.y;
			ovalPreview = {
				cx: (drag.x1 + drag.x2) / 2,
				cy: (drag.y1 + drag.y2) / 2,
				rx: Math.abs(drag.x2 - drag.x1) / 2,
				ry: Math.abs(drag.y2 - drag.y1) / 2,
				fill: drag.fill
			};
		} else if (drag.kind === 'token') {
			const world = screenToWorld(e.clientX, e.clientY);
			let nx = world.x - drag.offsetX;
			let ny = world.y - drag.offsetY;
			if (scene.grid.snap && scene.grid.size > 0) {
				const dragId = drag.id;
				const tokenForDrag = scene.tokens.find((t) => t.id === dragId);
				const tokenSize = tokenForDrag?.size ?? 1;
				if (scene.grid.type === 'square') {
					const s = snapSquare(
						nx,
						ny,
						scene.grid.size,
						scene.grid.offsetX,
						scene.grid.offsetY,
						tokenSize
					);
					nx = s.x;
					ny = s.y;
				} else {
					const s = snapHex(
						nx,
						ny,
						scene.grid.size,
						scene.grid.offsetX,
						scene.grid.offsetY,
						scene.grid.hexOrientation
					);
					nx = s.x;
					ny = s.y;
				}
			}
			scene.updateToken(drag.id, { x: nx, y: ny });
		}
	}

	function onPointerUp() {
		if (drag.kind === 'draw-pen') {
			if (drag.points.length >= 2) {
				scene.addShape({
					type: 'freehand',
					points: drag.points,
					color: scene.drawingStyle.color,
					strokeWidth: scene.drawingStyle.strokeWidth,
					opacity: scene.drawingStyle.opacity
				});
			}
			penPreview = null;
			drag = { kind: 'none' };
			saveSceneToStorage();
			return;
		}
		if (drag.kind === 'draw-line') {
			const dx = drag.x2 - drag.x1;
			const dy = drag.y2 - drag.y1;
			// Ignore micro-drags (clicks without real movement).
			if (dx * dx + dy * dy >= 4) {
				scene.addShape({
					type: drag.arrow ? 'arrow' : 'line',
					x1: drag.x1,
					y1: drag.y1,
					x2: drag.x2,
					y2: drag.y2,
					color: scene.drawingStyle.color,
					strokeWidth: scene.drawingStyle.strokeWidth,
					opacity: scene.drawingStyle.opacity
				});
			}
			linePreview = null;
			drag = { kind: 'none' };
			saveSceneToStorage();
			return;
		}
		if (drag.kind === 'draw-oval') {
			const rx = Math.abs(drag.x2 - drag.x1) / 2;
			const ry = Math.abs(drag.y2 - drag.y1) / 2;
			if (rx >= 1 && ry >= 1) {
				scene.addShape({
					type: 'oval',
					cx: (drag.x1 + drag.x2) / 2,
					cy: (drag.y1 + drag.y2) / 2,
					rx,
					ry,
					color: scene.drawingStyle.color,
					strokeWidth: scene.drawingStyle.strokeWidth,
					opacity: scene.drawingStyle.opacity,
					fill: drag.fill ? scene.drawingStyle.color : undefined
				});
			}
			ovalPreview = null;
			drag = { kind: 'none' };
			saveSceneToStorage();
			return;
		}
		if (drag.kind !== 'none') {
			drag = { kind: 'none' };
			saveSceneToStorage();
		}
	}

	function onKeyDown(e: KeyboardEvent) {
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
		if (readonly) return;
		if (scene.pendingDeleteTokenId) return; // modal handles its own keys
		if (e.key === 'Delete' || e.key === 'Backspace') {
			if (scene.drawingMode && scene.selectedShapeId) {
				scene.deleteShape(scene.selectedShapeId);
				saveSceneToStorage();
				e.preventDefault();
			} else if (!scene.drawingMode && scene.selectedTokenId) {
				scene.requestDelete(scene.selectedTokenId);
				e.preventDefault();
			}
		} else if (e.key === 'Escape') {
			if (scene.drawingMode) {
				if (scene.selectedShapeId) scene.selectShape(null);
				else scene.setDrawingMode(false);
			} else if (scene.editingTokenId) scene.edit(null);
			else scene.select(null);
		}
	}

	// Fit view to map when the map image changes
	let lastFitMapRef: string | null = null;
	$effect(() => {
		const img = scene.mapImage;
		if (!img || img === lastFitMapRef) return;
		lastFitMapRef = img;
		untrack(() => {
			if (!scene.mapWidth || !scene.mapHeight) return;
			const effectiveW = scene.mapWidth * scene.mapScaleX;
			const effectiveH = scene.mapHeight * scene.mapScaleY;
			const margin = 40;
			const vw = viewportW || (svgEl?.clientWidth ?? 800);
			const vh = viewportH || (svgEl?.clientHeight ?? 600);
			const sx = (vw - margin * 2) / effectiveW;
			const sy = (vh - margin * 2) / effectiveH;
			const s = Math.min(sx, sy, 1);
			zoom = s;
			tx = (vw - effectiveW * s) / 2;
			ty = (vh - effectiveH * s) / 2;
		});
	});

	// ResizeObserver — track viewport size
	$effect(() => {
		if (!svgEl) return;
		viewportW = svgEl.clientWidth;
		viewportH = svgEl.clientHeight;
		const ro = new ResizeObserver((entries) => {
			const e = entries[0];
			viewportW = e.contentRect.width;
			viewportH = e.contentRect.height;
		});
		ro.observe(svgEl);
		return () => ro.disconnect();
	});

	// Non-passive wheel listener so preventDefault works
	$effect(() => {
		if (!svgEl) return;
		const handler = (e: WheelEvent) => onWheel(e);
		svgEl.addEventListener('wheel', handler, { passive: false });
		return () => svgEl!.removeEventListener('wheel', handler);
	});
</script>

<svelte:window onpointermove={onPointerMove} onpointerup={onPointerUp} onkeydown={onKeyDown} />

<div class="board-wrap">
	<svg bind:this={svgEl} class="board" class:drawing={scene.drawingMode} tabindex="-1">
	<rect
		class="bg"
		x="0"
		y="0"
		width="100%"
		height="100%"
		onpointerdown={onBackgroundPointerDown}
	/>
	<g transform="translate({tx} {ty}) scale({zoom})">
		{#if scene.mapImage}
			<image
				href={scene.mapImage}
				x="0"
				y="0"
				width={scene.mapWidth * scene.mapScaleX}
				height={scene.mapHeight * scene.mapScaleY}
				preserveAspectRatio="none"
				style="pointer-events: none;"
			/>
		{/if}
		{#if scene.grid.visible && scene.mapWidth > 0}
			<GridOverlay
				width={scene.mapWidth * scene.mapScaleX}
				height={scene.mapHeight * scene.mapScaleY}
				grid={scene.grid}
			/>
		{/if}
		{#if scene.shapesVisible}
			<g class="shapes-layer" class:interactive={shapesInteractive}>
				<ShapeLayer
					shapes={scene.shapes}
					interactive={shapesInteractive}
					selectedShapeId={scene.selectedShapeId}
					onshapepointerdown={onShapePointerDown}
				/>
			</g>
		{/if}
		{#if penPreview && penPreview.length >= 2}
			<path
				class="draw-preview"
				d={'M ' + penPreview.map((p) => `${p.x} ${p.y}`).join(' L ')}
				fill="none"
				stroke={scene.drawingStyle.color}
				stroke-width={scene.drawingStyle.strokeWidth}
				stroke-linecap="round"
				stroke-linejoin="round"
				opacity={scene.drawingStyle.opacity}
				vector-effect="non-scaling-stroke"
			/>
		{/if}
		{#if linePreview}
			<line
				class="draw-preview"
				x1={linePreview.x1}
				y1={linePreview.y1}
				x2={linePreview.x2}
				y2={linePreview.y2}
				stroke={scene.drawingStyle.color}
				stroke-width={scene.drawingStyle.strokeWidth}
				stroke-linecap="round"
				opacity={scene.drawingStyle.opacity}
				marker-end={linePreview.arrow ? 'url(#shape-arrow-head)' : undefined}
				vector-effect="non-scaling-stroke"
			/>
		{/if}
		{#if ovalPreview}
			<ellipse
				class="draw-preview"
				cx={ovalPreview.cx}
				cy={ovalPreview.cy}
				rx={ovalPreview.rx}
				ry={ovalPreview.ry}
				fill={ovalPreview.fill ? scene.drawingStyle.color : 'none'}
				stroke={scene.drawingStyle.color}
				stroke-width={scene.drawingStyle.strokeWidth}
				opacity={scene.drawingStyle.opacity}
				vector-effect="non-scaling-stroke"
			/>
		{/if}
		<g class="tokens-layer" class:inert={scene.drawingMode}>
			{#each scene.tokens as token (token.id)}
				<Token
					{token}
					selected={scene.selectedTokenId === token.id}
					cellSize={scene.grid.size}
					onpointerdown={(e) => onTokenPointerDown(e, token.id)}
					ondblclick={(e) => onTokenDblClick(e, token.id)}
				/>
			{/each}
		</g>
	</g>
	{#if !scene.mapImage}
		<text class="hint" x="50%" y="50%" text-anchor="middle" dominant-baseline="middle">
			Загрузите карту в панели слева
		</text>
	{/if}
	</svg>

	{#if pendingText}
		<input
			bind:this={textInputEl}
			bind:value={pendingText.value}
			onkeydown={onTextInputKeyDown}
			class="text-draft"
			style:left="{pendingText.x * zoom + tx}px"
			style:top="{pendingText.y * zoom + ty}px"
			style:color={scene.drawingStyle.color}
			style:font-size="{scene.drawingStyle.fontSize * zoom}px"
			style:opacity={scene.drawingStyle.opacity}
			spellcheck="false"
			placeholder="Текст…"
		/>
	{/if}
</div>

<style>
	.board {
		width: 100%;
		height: 100%;
		display: block;
		background: var(--color-board-bg);
		cursor: grab;
		user-select: none;
		outline: none;
		touch-action: none;
	}
	.board:active {
		cursor: grabbing;
	}
	.board.drawing {
		cursor: crosshair;
	}
	.draw-preview {
		pointer-events: none;
	}
	.board-wrap {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.text-draft {
		position: absolute;
		background: rgba(0, 0, 0, 0.25);
		border: 1px dashed var(--color-muted);
		outline: none;
		padding: 1px 4px;
		line-height: 1.2;
		font-family: var(--font-ui);
		min-width: 160px;
		max-width: 600px;
		box-sizing: content-box;
		transform: translateY(-2px);
	}
	.text-draft:focus {
		border-color: var(--color-accent);
	}
	.bg {
		fill: transparent;
	}
	.tokens-layer.inert {
		pointer-events: none;
	}
	.shapes-layer {
		pointer-events: none;
	}
	.shapes-layer.interactive {
		pointer-events: auto;
	}
	.hint {
		fill: var(--color-muted);
		font-size: 14px;
		font-family: var(--font-ui);
		pointer-events: none;
		letter-spacing: 0.02em;
	}
</style>
