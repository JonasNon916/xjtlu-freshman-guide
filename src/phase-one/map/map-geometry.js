import { resolveMapLocation } from './locations.js';

const source = import.meta.glob('./geometry/*.json', { eager: true, import: 'default' });
const sip = source['./geometry/sip.json'];
const taicang = source['./geometry/taicang.json'];

export function geometryForCampus(id) {
  return id === 'taicang' ? taicang : sip?.[id];
}

const campusWithReferences = new WeakMap();

export function resolveMaquetteLocation(selection) {
  const base = resolveMapLocation(selection);
  const { campus } = base;
  if (!campusWithReferences.has(campus)) {
    const records = new Map(campus.buildings.map(item => [item.id, item]));
    for (const item of geometryForCampus(campus.id)?.buildings ?? []) {
      if (!item.id || !item.label || records.has(item.id)) continue;
      const code = item.code ?? item.label.split(' ')[0];
      const name = item.label.startsWith(code + ' ') ? item.label.slice(code.length + 1) : item.label;
      records.set(item.id, { id: item.id, code, name, floors: [], campusId: campus.id, referenceOnly: true });
    }
    campusWithReferences.set(campus, { ...campus, buildings: [...records.values()] });
  }
  const augmented = campusWithReferences.get(campus);
  const building = base.building ?? augmented.buildings.find(item => item.id.toUpperCase() === String(selection?.buildingId ?? '').toUpperCase());
  return { ...base, campus: augmented, building };
}

export function geometryAnchor(building) {
  if (building.labelPosition) return building.labelPosition;
  const outline = building.rings[0];
  const xs = outline.map(([x]) => x);
  const ys = outline.map(([, y]) => y);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

