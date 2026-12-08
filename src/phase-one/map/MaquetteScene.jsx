import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { referenceForCampus } from './campus-reference.js';
import { geometryAnchor, geometryForCampus } from './map-geometry.js';
import { flatPitch, maquetteBearing, maquettePitch, paintMaquette, projectMaquette } from './maquette-drawing.js';
import { useMapCamera, useMapSize } from './scene-camera.js';
import { SceneControls } from './SceneControls.jsx';

const primary = new Set(['FB', 'BB-CB', 'SA', 'SB', 'SC-SD', 'LS', 'BS', 'HS-IR', 'IR', 'IA', 'ES', 'DB', 'GYM', 'TC-CORE', 'TC-LIB', 'TC-MAKER', 'TC-S', 'TC-J', 'TC-H']);
const bearingAt = mode => mode === '3d' ? maquetteBearing : 0;
const pitchAt = mode => mode === '3d' ? maquettePitch : flatPitch;
const labelWidth = code => Math.max(30, code.length * 7.2 + 13);

function easeOut(progress) {
  return 1 - (1 - progress) ** 3;
}

function placeLabels(labels, anchors, active, zoom, visible, width, height) {
  const placed = [];
  const order = labels.map((label, index) => ({ label, index })).sort((first, second) => {
    const priority = item => (item.label.id === active ? 4 : primary.has(item.label.id) ? 2 : 0) - item.index / 1000;
    return priority(second) - priority(first);
  });
  for (const { label, index } of order) {
    if (!label.element || !anchors[index]) continue;
    const [x, y] = anchors[index];
    const half = label.width / 2;
    const box = [x - half, y - 23, x + half, y - 3];
    const crowded = placed.some(other => box[0] <= other[2] + 3 && box[2] + 3 >= other[0] && box[1] <= other[3] + 3 && box[3] + 3 >= other[1]);
    const inView = box[0] >= 3 && box[1] >= 10 && box[2] <= width - 3 && box[3] < height - 10;
    const shouldShow = visible && inView && !crowded && (width >= 620 || zoom >= 1.22 || primary.has(label.id) || label.id === active);
    label.element.dataset.visible = String(shouldShow);
    if (shouldShow) placed.push(box);
    label.element.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
  }
}

function positionFeatures(features, nodes, projected, camera, visible) {
  nodes.forEach((node, index) => {
    if (!node) return;
    const feature = features[index];
    const [x, y] = projected.point(feature.x, feature.y);
    const dx = projected.cx + (x - projected.cx) * camera.zoom + camera.x;
    const dy = projected.cy + (y - projected.cy) * camera.zoom + camera.y;
    node.dataset.visible = String(visible && camera.zoom >= 1.85);
    node.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
  });
}

function hitMatrix(projected, camera, z) {
  const { cx, cy, scale, rise, matrix: [a, b, c, d, e, f] } = projected;
  const { zoom, x, y } = camera;
  return 'matrix(' + [a * zoom, b * zoom, c * zoom, d * zoom, cx + x + (e - cx) * zoom, cy + y + (f - cy - rise * scale * z) * zoom].join(' ') + ')';
}

export function MaquetteScene({ campus, building, mode, onMode, onSelectBuilding }) {
  const reference = referenceForCampus(campus.id);
  const data = geometryForCampus(campus.id);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const worldRef = useRef(null);
  const zoomRef = useRef(null);
  const labelsRef = useRef([]);
  const hitsRef = useRef([]);
  const featuresRef = useRef([]);
  const [showMarkers, setShowMarkers] = useState(true);
  const activeId = reference.focusAliases?.[building?.id] ?? building?.id;
  const appearance = useRef({ mode, pitch: pitchAt(mode), bearing: bearingAt(mode), hovered: null, showMarkers, selection: { current: activeId, progress: 1 } });
  const size = useMapSize(svgRef);
  const crop = reference.crop;
  const projection = useMemo(() => projectMaquette(size, crop, maquettePitch, maquetteBearing), [size, crop]);
  const outlines = data?.buildings;
  const known = useMemo(() => new Map(campus.buildings.map(item => [item.id, item])), [campus]);
  const labels = useMemo(() => outlines?.map(item => {
    const location = known.get(item.id);
    const code = item.code ?? item.label?.split(' ')[0];
    return { id: item.id, code, width: code ? labelWidth(code) : 0, name: item.label ?? (location && location.code + ' ' + location.name) };
  }), [known, outlines]);

  const renderer = useMemo(() => data && ({
    projection(now) {
      const view = appearance.current;
      if (view.transition) {
        const elapsed = Math.min(1, (now - view.transition.start) / 280);
        const fraction = easeOut(Math.max(0, elapsed));
        view.pitch = view.transition.pitch + (pitchAt(view.mode) - view.transition.pitch) * fraction;
        view.bearing = view.transition.bearing + (bearingAt(view.mode) - view.transition.bearing) * fraction;
        if (elapsed >= 1) view.transition = null;
      }
      const selection = view.selection;
      if (selection.progress < 1) selection.progress = easeOut(Math.min(1, Math.max(0, (now - selection.start) / 120)));
      const next = projectMaquette(size, crop, view.pitch, view.bearing);
      next.animating = Boolean(view.transition) || selection.progress < 1;
      return next;
    },
    draw(projected, camera) {
      const view = appearance.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.8);
      const width = Math.round(size.width * ratio);
      const height = Math.round(size.height * ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) return;
      const anchors = paintMaquette(context, data, crop, projected, camera, size, ratio, view.selection, view.hovered);
      const nodes = labels.map((item, index) => ({ ...item, element: labelsRef.current[index] }));
      placeLabels(nodes, anchors, view.selection.current, camera.zoom, view.showMarkers, size.width, size.height);
      hitsRef.current.forEach((node, index) => {
        if (!node || !outlines[index]) return;
        const item = outlines[index];
        node.setAttribute('transform', hitMatrix(projected, camera, item.height + (item.elevation ?? 0)));
      });
      positionFeatures(data.features ?? [], featuresRef.current, projected, camera, view.showMarkers);
      svgRef.current.dataset.bearing = (projected.bearing * 180 / Math.PI).toFixed(1);
      svgRef.current.dataset.tilt = (appearance.current.pitch * 180 / Math.PI).toFixed(1);
    },
    rotate(delta) {
      const view = appearance.current;
      if (view.mode !== '3d') return;
      view.transition = null;
      view.pitch = maquettePitch;
      const nextBearing = view.bearing + delta;
      view.bearing = Math.atan2(Math.sin(nextBearing), Math.cos(nextBearing));
    },
    reset() {
      const view = appearance.current;
      view.transition = null;
      view.bearing = bearingAt(view.mode);
      view.pitch = pitchAt(view.mode);
    },
  }), [crop, data, labels, outlines, size]);

  const shape = activeId && (outlines?.find(item => item.id === activeId && item.labelPosition)
    ?? outlines?.find(item => item.id === activeId));
  const anchor = shape && geometryAnchor(shape);
  const focus = anchor ? { x: anchor[0], y: anchor[1], zoom: 1.65, elevation: shape.height + (shape.elevation ?? 0) } : null;
  const adjust = useMapCamera({ svgRef, worldRef, zoomRef, projection, scope: campus.id + '/' + (building?.id ?? ''), focus, renderer });

  useLayoutEffect(() => {
    const view = appearance.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (view.mode !== mode) {
      view.mode = mode;
      if (reducedMotion) renderer?.reset();
      else view.transition = { start: performance.now(), pitch: view.pitch, bearing: view.bearing };
    }
    view.showMarkers = showMarkers;
    if (view.selection.current !== activeId) {
      view.selection = { current: activeId, previous: view.selection.current, start: performance.now(), progress: reducedMotion ? 1 : 0 };
    }
    adjust('repaint');
  }, [mode, showMarkers, activeId, adjust, renderer]);

  function hover(index) {
    if (appearance.current.hovered !== index) {
      appearance.current.hovered = index;
      adjust('repaint');
    }
  }

  return (
    <div className="campus-scene">
      <canvas ref={canvasRef} className="campus-scene__canvas" data-geometry="vector" aria-hidden="true" />
      <svg ref={svgRef} className="campus-scene__svg" data-mode={mode} viewBox={'0 0 ' + size.width + ' ' + size.height} role="group" aria-label={campus.label + (mode === '3d' ? ' 3D 建筑白模。可拖动、双指缩放和旋转。' : ' 2D 矢量平面图。可拖动和缩放。')} tabIndex={0}>
        <g ref={worldRef} className="campus-scene__hit-layer">
          {outlines?.map((item, index) => {
            const tag = labels[index];
            if (!item.id || !known.has(item.id)) return null;
            const selected = item.id === activeId;
            const onSelect = () => onSelectBuilding(item.id);
            return (
              <g key={index} className="scene-maquette-building" data-building-id={item.id} role={tag.code ? 'button' : undefined} aria-label={tag.code ? tag.name ?? item.id : undefined} aria-pressed={tag.code ? selected : undefined} tabIndex={tag.code ? 0 : undefined}
                onClick={onSelect} onPointerEnter={() => hover(index)} onPointerLeave={() => hover(null)} onFocus={() => hover(index)} onBlur={() => hover(null)}
                onKeyDown={event => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  event.stopPropagation();
                  onSelect();
                }}>
                <path ref={node => { hitsRef.current[index] = node; }} d={item.d} className="scene-maquette-hit" fillRule="evenodd" />
                {tag.code && <g ref={node => { labelsRef.current[index] = node; }} className="scene-maquette-label" aria-hidden="true">
                  <rect x={-tag.width / 2} y="-24" width={tag.width} height="21" rx="4" />
                  <text className="scene-code" x="0" y="-13.4" textAnchor="middle" dominantBaseline="central">{tag.code}</text>
                </g>}
              </g>
            );
          })}
          {data?.features?.map((feature, index) => <g key={index} ref={node => { featuresRef.current[index] = node; }} className="scene-maquette-feature" aria-hidden="true">
            <path d={feature.type === 'parking' ? 'M-2.5 4V-4H.5a2.1 2.1 0 0 1 0 4.2h-3' : 'M-4 1V-4H4v8H0m-4-.5h5m0 0-2-2m2 2-2 2'} />
          </g>)}
        </g>
      </svg>
      <SceneControls mode={mode} zoomRef={zoomRef} onMode={onMode} adjust={adjust} showMarkers={showMarkers} onMarkers={() => setShowMarkers(value => !value)} />
      {!data && <p className="campus-scene__no-points" role="status">暂无此校区的矢量地图。</p>}
    </div>
  );
}


