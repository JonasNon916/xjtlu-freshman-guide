import { campusMapData } from '../data.js';

// The Taicang plan identifies the public library as D 1F–2F. Existing
// illustrative room records remain in the guide data for saved links and reviews.
const mapCampuses = campusMapData.campuses.map(campus => campus.id !== 'taicang' ? campus : {
  ...campus,
  buildings: campus.buildings.map(building => building.id === 'TC-LIB' ? {
    ...building,
    code: 'D',
    floors: building.floors.filter(floor => floor.id === '1F' || floor.id === '2F'),
  } : building),
});
const campusById = new Map(mapCampuses.map(campus => [campus.id, campus]));
const locationsByBuilding = new Map(mapCampuses.flatMap(campus => (
  campus.buildings.map(building => [building.id, { campus, building }])
)));
const compactCode = value => String(value ?? '').normalize('NFKC').toUpperCase().replace(/[\s-]+/g, '');

export const mapRegions = [
  { id: 'garden-north', label: '工业园区·北校区', campusIds: ['north', 'sip-north'] },
  { id: 'garden-south', label: '工业园区·南校区', campusIds: ['south'] },
  { id: 'taicang', label: '太仓校区', campusIds: ['taicang'] },
];

export const mapFacilities = [
  { id: '', label: '全部' },
  { id: 'classroom', label: '教室' },
  { id: 'office', label: '教师办公室' },
  { id: 'study', label: '自习与插座' },
  { id: 'print', label: '打印复印' },
  { id: 'amenity', label: '饮水/卫生间' },
  { id: 'access', label: '电梯与出入口' },
];

export function resolveMapLocation(selection = {}) {
  const { campusId, buildingId, floorId, roomId, roomCode } = selection;
  const location = locationsByBuilding.get(String(buildingId ?? '').toUpperCase());
  const campus = location?.campus ?? campusById.get(campusId) ?? mapCampuses[0];
  const building = location?.building;
  const matchesRoom = roomId || roomCode
    ? point => (roomId && point.id.toUpperCase() === String(roomId).toUpperCase()) || (roomCode && compactCode(point.code) === compactCode(roomCode))
    : () => false;
  const floor = building?.floors.find(level => level.id.toUpperCase() === String(floorId).toUpperCase())
    ?? building?.floors.find(level => level.rooms.some(matchesRoom));
  const room = floor?.rooms.find(matchesRoom);
  return { campus, building, floor, room };
}

export function getMapSelection({ campus, building, floor, room }) {
  return { campusId: campus.id, buildingId: building?.id, floorId: floor?.id, roomId: room?.id };
}

export function getResultLocation(result) {
  if (result.kind === 'faculty') {
    const { office } = result.record;
    return { ...office, label: office.roomCode, office: true };
  }
  if (result.kind !== 'place' || !result.record.map) return null;
  const selection = result.record.map;
  const { room } = resolveMapLocation(selection);
  return { ...selection, label: room?.type === 'office' ? room.code : '在地图查看', office: room?.type === 'office' };
}

export function roomFilterMatches(room, selected) {
  return !selected || room.type === selected || (selected === 'study' && room.type === 'outlet');
}

export function firstBuildingFloor(building) {
  return building.floors.find(floor => floor.id === '1F') ?? building.floors[0];
}
