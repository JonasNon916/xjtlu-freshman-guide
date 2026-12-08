import seed from './data/campus.seed.json' with { type: 'json' };

// Building names use school references. Geometry, offices and floor layouts are demo data.
export const { campuses, faculty, facilityTypes, reviewTags, seedReviews } = seed;

const buildingsById = new Map(campuses.flatMap(campus => campus.buildings.map(building => [building.id, building])));

export const findBuilding = id => buildingsById.get(String(id ?? '').toUpperCase());
export const findFloor = (building, floorId) => building?.floors.find(floor => floor.id === floorId);
export const findRoom = (building, floorId, roomId) => findFloor(building, floorId)?.rooms.find(room => room.id === roomId);
