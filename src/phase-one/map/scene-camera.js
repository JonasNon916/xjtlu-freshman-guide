import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const minZoom = .86;
const maxZoom = 3.25;
const initialCamera = () => ({ x: 0, y: 0, zoom: 1 });
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function useMapSize(svgRef) {
  const [size, setSize] = useState({ width: 700, height: 420 });

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    function measure() {
      const { width, height } = svg.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    }

    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [svgRef]);

  return size;
}

export function projectFloor({ width, height }) {
  const inset = width > 650 ? 24 : 12;
  const usableWidth = Math.max(90, width - inset - 105);
  const cx = inset + usableWidth / 2;
  const cy = height / 2;
  const scale = Math.min(usableWidth / 101, Math.max(65, height - 30) / 82.14);
  return {
    cx, cy,
    scale,
    point: (x, y) => [cx + scale * (x - 50), cy + scale * (y - 50) * .74],
    constrain(camera) {
      const zoom = clamp(camera.zoom, minZoom, maxZoom);
      const margin = Math.min(35, 47 * Math.max(0, zoom - minZoom) / zoom) * scale * zoom;
      return { x: clamp(camera.x, -margin, margin), y: clamp(camera.y, -margin * .74, margin * .74), zoom };
    },
  };
}
export function useMapCamera({ svgRef, worldRef, zoomRef, projection, scope, focus, renderer }) {
  const camera = useRef(initialCamera());
  const controller = useRef(null);
  const { cx, cy } = projection;

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const world = worldRef.current;
    if (!svg || !world) return undefined;
    const pointers = new Map();
    let frame = 0;
    let suppressUntil = 0;
    let bounds;

    function paint(now = performance.now()) {
      frame = 0;
      const view = renderer?.projection(now);
      camera.current = (view ?? projection).constrain(camera.current);
      const { x, y, zoom } = camera.current;
      if (view) {
        renderer.draw(view, camera.current);
        if (view.animating) schedule();
      } else {
        world.setAttribute('transform', `translate(${cx + x} ${cy + y}) scale(${zoom}) translate(${-cx} ${-cy})`);
      }
      svg.setAttribute('data-zoom', zoom.toFixed(3));
      if (zoomRef.current) zoomRef.current.textContent = `${Math.round(zoom * 100)}%`;
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function zoomAt(multiplier, x = cx, y = cy) {
      const current = camera.current;
      const next = clamp(current.zoom * multiplier, renderer ? 1 : minZoom, renderer ? 6.5 : maxZoom);
      const factor = 1 - next / current.zoom;
      current.x += (x - cx - current.x) * factor;
      current.y += (y - cy - current.y) * factor;
      current.zoom = next;
    }

    function capture(pointerId) {
      try { svg.setPointerCapture(pointerId); } catch { /* The pointer may have ended or be synthetic. */ }
    }

    function pointerDown(event) {
      if (pointers.size >= 2 || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if (!pointers.size) {
        bounds = svg.getBoundingClientRect();
        suppressUntil = 0;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false });
      if (pointers.size === 2) {
        for (const [id, pointer] of pointers) {
          pointer.moved = true;
          pointer.dx = 0;
          pointer.dy = 0;
          capture(id);
        }
        svg.dataset.dragging = 'true';
      }
    }

    function pointerMove(event) {
      const pointer = pointers.get(event.pointerId);
      if (!pointer) return;
      const x = event.clientX;
      const y = event.clientY;
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const current = camera.current;

      if (pointers.size === 2) {
        const other = [...pointers.values()].find(value => value !== pointer);
        const previousDistance = Math.hypot(pointer.x - other.x, pointer.y - other.y);
        const nextDistance = Math.hypot(x - other.x, y - other.y);
        if (previousDistance > 6 && nextDistance > 6) {
          zoomAt(nextDistance / previousDistance, (pointer.x + other.x) / 2 - bounds.left, (pointer.y + other.y) / 2 - bounds.top);
          const previousAngle = Math.atan2(pointer.y - other.y, pointer.x - other.x);
          const nextAngle = Math.atan2(y - other.y, x - other.x);
          renderer?.rotate(Math.atan2(Math.sin(nextAngle - previousAngle), Math.cos(nextAngle - previousAngle)));
        }
        current.x += dx / 2;
        current.y += dy / 2;
      } else if (!pointer.moved) {
        pointer.dx += dx;
        pointer.dy += dy;
        if (Math.hypot(pointer.dx, pointer.dy) >= 5) {
          current.x += pointer.dx;
          current.y += pointer.dy;
          pointer.moved = true;
          capture(event.pointerId);
          svg.dataset.dragging = 'true';
        }
      } else {
        current.x += dx;
        current.y += dy;
      }

      pointer.x = x;
      pointer.y = y;
      if (pointer.moved) schedule();
    }

    function pointerEnd(event) {
      if (event.type === 'lostpointercapture' && event.target !== svg) return;
      const pointer = pointers.get(event.pointerId);
      if (pointer?.moved) suppressUntil = performance.now() + 250;
      pointers.delete(event.pointerId);
      if (!pointers.size) delete svg.dataset.dragging;
    }

    function pointerLeave(event) {
      if (!svg.hasPointerCapture(event.pointerId)) pointerEnd(event);
    }

    function suppressDrag(event) {
      if (event.detail && performance.now() < suppressUntil) {
        event.preventDefault();
        event.stopPropagation();
        suppressUntil = 0;
      }
    }

    function wheel(event) {
      event.preventDefault();
      const viewport = svg.getBoundingClientRect();
      const multiplier = event.deltaMode === 1 ? 14 : 1;
      zoomAt(Math.exp(-clamp(event.deltaY * multiplier, -180, 180) * .002), event.clientX - viewport.left, event.clientY - viewport.top);
      schedule();
    }

    function keyDown(event) {
      if (event.target !== svg) return;
      const current = camera.current;
      switch (event.key) {
        case 'ArrowLeft': current.x += 24; break;
        case 'ArrowRight': current.x -= 24; break;
        case 'ArrowUp': current.y += 24; break;
        case 'ArrowDown': current.y -= 24; break;
        case '+': case '=': zoomAt(1.2); break;
        case '-': zoomAt(1 / 1.2); break;
        case '[': if (!renderer) return; renderer.rotate(-Math.PI / 12); break;
        case ']': if (!renderer) return; renderer.rotate(Math.PI / 12); break;
        case '0': camera.current = initialCamera(); renderer?.reset(); break;
        default: return;
      }
      event.preventDefault();
      schedule();
    }

    controller.current = {
      adjust(action) {
        if (action === 'reset') { camera.current = initialCamera(); renderer?.reset(); }
        else zoomAt(action === 'in' ? 1.2 : 1 / 1.2);
        schedule();
      },
      repaint: schedule,
      focus(x, y, selectedZoom, elevation) {
        const view = renderer?.projection(performance.now());
        if (view && x != null) [x, y] = view.point(x, y, elevation);
        const offset = renderer ? selectedZoom : .57;
        camera.current = x == null ? initialCamera() : { x: (cx - x) * offset, y: (cy - y) * offset + (view?.focusOffsetY ?? 0), zoom: selectedZoom };
        schedule();
      },
    };

    paint();
    const handlers = { pointerdown: pointerDown, pointermove: pointerMove, pointerup: pointerEnd, pointercancel: pointerEnd, pointerleave: pointerLeave, lostpointercapture: pointerEnd, keydown: keyDown };
    for (const [name, handler] of Object.entries(handlers)) svg.addEventListener(name, handler);
    svg.addEventListener('click', suppressDrag, true);
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      controller.current = null;
      delete svg.dataset.dragging;
      for (const [name, handler] of Object.entries(handlers)) svg.removeEventListener(name, handler);
      svg.removeEventListener('click', suppressDrag, true);
      svg.removeEventListener('wheel', wheel);
    };
  }, [svgRef, worldRef, zoomRef, cx, cy, projection, renderer]);

  const { x, y, zoom, elevation } = focus ?? {};
  useLayoutEffect(() => {
    controller.current?.focus(x, y, zoom, elevation);
  }, [scope, x, y, zoom, elevation, projection]);

  return useCallback(action => action === 'repaint' ? controller.current?.repaint() : controller.current?.adjust(action), []);
}
