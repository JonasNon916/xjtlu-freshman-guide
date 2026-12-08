import { clamp } from './scene-camera.js';
import { geometryAnchor } from './map-geometry.js';

export const maquettePitch = 49 * Math.PI / 180;
export const maquetteBearing = -16 * Math.PI / 180;
export const flatPitch = Math.PI / 2;

const palette = {
  grass: ['#E7E5DD'],
  water: ['#DFE5E9', '#CFD7DD', 1],
  road: ['#E4E1D9'],
  path: ['#FAF9F6', '#DDD9CF', .8],
  court: ['#EBE8E0', '#D9D6CC', .65],
  detail: ['#E1DDD4', '#D7D3C9', .62],
};

const compiledScenes = new WeakMap();
const neutralSides = ['#EEECE6', '#EAE8E2', '#E7E5DE', '#E3E1D9', '#DFDDD5'];
const plumSides = ['#6B1D45', '#651B41', '#5E193D', '#581639', '#521434'];

function prepare(data) {
  if (compiledScenes.has(data)) return compiledScenes.get(data);
  const prepared = {
    layers: data.layers.map(layer => ({ ...layer, path: new Path2D(layer.d) })),
    buildings: data.buildings.map(building => {
      const edges = building.rings.flatMap((ring, index) => {
        const signedArea = ring.reduce((area, [x, y], part) => {
          const [nextX, nextY] = ring[(part + 1) % ring.length];
          return area + x * nextY - nextX * y;
        }, 0);
        const vertices = (signedArea > 0) === (index === 0) ? ring : [...ring].reverse();
        return vertices.map(([x, y], part) => {
          const [lastX, lastY] = vertices[(part + vertices.length - 1) % vertices.length];
          const [nextX, nextY] = vertices[(part + 1) % vertices.length];
          const turn = Math.atan2(nextY - y, nextX - x) - Math.atan2(y - lastY, x - lastX);
          return [x, y, nextX, nextY, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > .38];
        });
      });
      const center = geometryAnchor(building);
      return { ...building, edges, center, path: new Path2D(building.d) };
    }),
  };
  compiledScenes.set(data, prepared);
  return prepared;
}

export function projectMaquette(size, crop, pitch, bearing) {
  const { width, height } = size;
  const [left, top, mapWidth, mapHeight] = crop;
  const centerX = left + mapWidth / 2;
  const centerY = top + mapHeight / 2;
  const narrow = width < 620;
  const cx = width / 2 - (narrow ? 2 : 17);
  const cy = Math.max(height * .31, (height - (narrow ? 76 : 91)) / 2);
  const availableWidth = Math.max(80, width - (narrow ? 13 : 91));
  const availableHeight = Math.max(76, height - (narrow ? 101 : 120));
  const cos = Math.cos(bearing);
  const sin = Math.sin(bearing);
  const tilt = Math.sin(pitch);
  const rise = Math.cos(pitch);
  const extentX = Math.abs(cos) * mapWidth + Math.abs(sin) * mapHeight;
  const extentY = tilt * (Math.abs(sin) * mapWidth + Math.abs(cos) * mapHeight);
  const scale = Math.min(availableWidth / extentX, availableHeight / extentY);
  const a = scale * cos, b = scale * sin * tilt;
  const c = -scale * sin, d = scale * cos * tilt;
  const e = cx - a * centerX - c * centerY;
  const f = cy - b * centerX - d * centerY;
  const determinant = a * d - b * c;

  function point(x, y, z = 0) {
    return [a * x + c * y + e, b * x + d * y + f - rise * scale * z];
  }

  return {
    cx, cy, scale, bearing, rise, focusOffsetY: narrow ? -25 : 0, matrix: [a, b, c, d, e, f], point,
    constrain(camera) {
      const zoom = clamp(camera.zoom, 1, 6.5);
      const worldX = -(d * camera.x - c * camera.y) / (determinant * zoom);
      const worldY = -(-b * camera.x + a * camera.y) / (determinant * zoom);
      const maxX = Math.max(0, mapWidth * .485 * (1 - 1 / zoom));
      const maxY = Math.max(0, mapHeight * .485 * (1 - 1 / zoom));
      const x = clamp(worldX, -maxX, maxX);
      const y = clamp(worldY, -maxY, maxY);
      return { x: -(a * x + c * y) * zoom, y: -(b * x + d * y) * zoom, zoom };
    },
  };
}

function contextMatrix(ctx, projected, camera, ratio, elevation = 0, offsetX = 0, offsetY = 0) {
  const { cx, cy, scale, rise, matrix: [a, b, c, d, e, f] } = projected;
  const { zoom, x, y } = camera;
  const pixelScale = ratio * zoom;
  ctx.setTransform(a * pixelScale, b * pixelScale, c * pixelScale, d * pixelScale,
    (cx + x + (e - cx + offsetX) * zoom) * ratio,
    (cy + y + (f - cy - rise * scale * elevation + offsetY) * zoom) * ratio);
}

function drawGround(ctx, layers, units) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const layer of layers) {
    const [fill, edge, thickness] = layer.tone === 'site' ? ['#ECEAE3'] : palette[layer.kind] ?? palette.detail;
    if (!layer.line) {
      ctx.fillStyle = fill;
      ctx.fill(layer.path, 'evenodd');
    }
    if (layer.line || edge) {
      ctx.strokeStyle = layer.line ? fill : edge;
      ctx.lineWidth = layer.stroke ?? (thickness ?? .65) / units;
      ctx.stroke(layer.path);
    }
  }
}

function drawShadows(ctx, buildings, projected, camera, ratio) {
  if (projected.rise < .012) return;
  for (const building of buildings) {
    const direction = (building.height + (building.elevation ?? 0)) * projected.scale * projected.rise;
    for (const [reach, pt] of [[.84, .035], [.62, .045]]) {
      contextMatrix(ctx, projected, camera, ratio, 0, direction * reach * .65, direction * reach * .48);
      ctx.fillStyle = 'rgba(20,20,19,' + pt + ')';
      ctx.fill(building.path, 'evenodd');
    }
  }
}

function colorBetween(from, to, fraction) {
  if (fraction <= 0) return from;
  if (fraction >= 1) return to;
  const starts = from.slice(1).match(/../g).map(value => parseInt(value, 16));
  const ends = to.slice(1).match(/../g).map(value => parseInt(value, 16));
  return 'rgb(' + starts.map((value, index) => Math.round(value + (ends[index] - value) * fraction)).join(' ') + ')';
}

function drawBuilding(ctx, building, projected, camera, ratio, strength, hovered) {
  const { center, path, height, elevation = 0 } = building;
  const { rise, scale, cx, cy } = projected;
  const facadeHeight = height * rise * scale;
  const roof = colorBetween('#FFFFFF', '#7D2452', strength);
  const edge = strength ? colorBetween('#C8C4BA', '#4B1331', strength) : hovered ? '#A7A398' : 'rgba(200,196,186,.55)';
  const px = ratio * camera.zoom;
  const wrapX = (cx * (1 - camera.zoom) + camera.x) * ratio;
  const wrapY = (cy * (1 - camera.zoom) + camera.y) * ratio;
  if (facadeHeight * camera.zoom >= .25) {
    ctx.setTransform(px, 0, 0, px, wrapX, wrapY);
    const sides = Array.from({ length: 5 }, () => new Path2D());
    const silhouette = new Path2D();
    const corners = new Path2D();
    for (const [x, y, nextX, nextY, corner] of building.edges) {
      const [sx, sy] = projected.point(x, y, elevation);
      const [ex, ey] = projected.point(nextX, nextY, elevation);
      if (ex >= sx - .001) continue;
      const direction = ((nextX - x) * .65 + (nextY - y) * .76) / Math.hypot(nextX - x, nextY - y);
      const band = Math.round(clamp((direction + 1) * 2, 0, 4));
      for (const path of [silhouette, sides[band]]) {
        path.moveTo(sx, sy);
        path.lineTo(ex, ey);
        path.lineTo(ex, ey - facadeHeight);
        path.lineTo(sx, sy - facadeHeight);
        path.closePath();
      }
      if (corner) {
        corners.moveTo(sx, sy);
        corners.lineTo(sx, sy - facadeHeight);
      }
    }
    ctx.strokeStyle = edge;
    ctx.fillStyle = colorBetween('#ECEAE4', '#642043', strength);
    ctx.fill(silhouette);
    sides.forEach((side, index) => {
      ctx.fillStyle = colorBetween(neutralSides[index], plumSides[index], strength);
      ctx.fill(side);
    });
    ctx.lineWidth = .62 / camera.zoom;
    ctx.stroke(corners);
  }

  contextMatrix(ctx, projected, camera, ratio, height + elevation);
  ctx.fillStyle = roof;
  ctx.fill(path, 'evenodd');
  ctx.strokeStyle = edge;
  ctx.lineWidth = (strength || hovered ? 1.05 : .86) / (scale * camera.zoom);
  ctx.stroke(path);
  return projected.point(...center, height + elevation);
}

function onScreen(point, projected, camera) {
  return [
    projected.cx + (point[0] - projected.cx) * camera.zoom + camera.x,
    projected.cy + (point[1] - projected.cy) * camera.zoom + camera.y,
  ];
}

function drawRoadNames(ctx, labels, projected, camera, size, ratio) {
  if (size.width < 520 && camera.zoom < 1.3) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#7C7972';
  ctx.font = (camera.zoom > 2.5 ? 11 : 10) + 'px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const { text, x, y, angle = 0, minZoom = 1 } of labels) {
    if (camera.zoom < minZoom) continue;
    const [tx, ty] = onScreen(projected.point(x, y), projected, camera);
    if (tx < -70 || ty < -12 || tx > size.width + 70 || ty > size.height + 12) continue;
    const radians = angle * Math.PI / 180;
    const [a, b, c, d] = projected.matrix;
    let slope = Math.atan2(b * Math.cos(radians) + d * Math.sin(radians), a * Math.cos(radians) + c * Math.sin(radians));
    if (Math.abs(slope) > Math.PI / 2) slope += slope > 0 ? -Math.PI : Math.PI;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(slope);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

export function paintMaquette(ctx, data, crop, projected, camera, size, ratio, selection, hovered) {
  const { layers, buildings } = prepare(data);
  const { zoom } = camera;
  ctx.resetTransform();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  contextMatrix(ctx, projected, camera, ratio);
  ctx.beginPath();
  ctx.rect(...crop);
  ctx.clip();
  drawGround(ctx, layers, projected.scale * zoom);
  drawRoadNames(ctx, data.roadLabels ?? [], projected, camera, size, ratio);
  drawShadows(ctx, buildings, projected, camera, ratio);
  const ordered = buildings.map((item, index) => ({ item, index, depth: projected.point(...item.center)[1] }))
    .sort((first, second) => first.depth - second.depth);
  const painted = [];
  for (const { item, index } of ordered) {
    const strength = item.id && item.id === selection.current ? selection.progress : item.id && item.id === selection.previous ? 1 - selection.progress : 0;
    painted[index] = onScreen(drawBuilding(ctx, item, projected, camera, ratio, strength, index === hovered), projected, camera);
  }
  ctx.restore();
  return painted;
}

