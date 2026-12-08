import { campuses, faculty, facilityTypes } from './campus-data.js';

const normalized = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function relevance(query, identity, context = []) {
  const target = normalized(query);
  if (!target) return 0;
  const names = identity.map(normalized).filter(Boolean);
  const fields = [...names, ...context.map(normalized).filter(Boolean)];
  if (names.includes(target)) return 100;
  if (names.some(field => field.startsWith(target))) return 80;
  if (names.some(field => field.includes(target))) return 60;
  if (fields.some(field => field.includes(target))) return 45;
  const terms = query.trim().split(/[\s,，/]+/u).map(normalized).filter(Boolean);
  return terms.length > 1 && terms.every(term => fields.some(field => field.includes(term))) ? 30 : 0;
}

export function searchFaculty(query) {
  return faculty.map(person => ({
    person,
    rank: relevance(query, [person.name, person.zh, person.abbr, ...person.courses, person.office.code, person.office.roomId], [person.school, person.email, person.role]),
  })).filter(item => item.rank).sort((a, b) => b.rank - a.rank).map(item => item.person);
}

export function searchPlaces(query) {
  const results = [];
  const target = normalized(query);
  const includeRoomCodes = /\d/u.test(target) || /[a-z]{3,}\d/u.test(target);
  for (const campus of campuses) {
    for (const building of campus.buildings) {
      const context = [campus.label, campus.shortLabel, ...(campus.aliases ?? []), ...(building.aliases ?? [])];
      const rank = relevance(query, [building.code, building.name, building.en], context);
      if (rank) results.push({ campus, building, rank });
      for (const floor of building.floors) {
        for (const room of floor.rooms) {
          const category = facilityTypes.find(item => item.id === room.type)?.label;
          const hits = relevance(query, [room.name, includeRoomCodes ? room.code : '', includeRoomCodes ? room.id : ''], [category]);
          if (hits) results.push({ campus, building, floor, room, rank: hits + (normalized(room.code) === target ? 20 : 0) });
        }
      }
    }
  }
  return results.sort((a, b) => b.rank - a.rank);
}

export function mapHref({ campusId, buildingId, floorId, roomId } = {}) {
  const params = new URLSearchParams();
  if (campusId) params.set('campus', campusId);
  if (buildingId) params.set('building', buildingId);
  if (floorId) params.set('floor', floorId);
  if (roomId) params.set('room', roomId);
  const suffix = params.toString();
  return `#campus${suffix ? `?${suffix}` : ''}`;
}

export function mapSelectionFromHash(hash) {
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  return {
    campusId: params.get('campus'), buildingId: params.get('building'),
    floorId: params.get('floor'), roomId: params.get('room'),
  };
}
