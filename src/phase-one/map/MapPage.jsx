import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, ArrowUpRight, Copy, FileImage, Mail, MapPin, Plug, UserRound, Users, X } from 'lucide-react';
import { facultyMailLink } from '../faculty-contact.js';
import { Icon } from '../Navigation.jsx';
import { referenceForCampus } from './campus-reference.js';
import { CampusScene } from './CampusScene.jsx';
import { firstBuildingFloor, mapFacilities, mapRegions, roomFilterMatches } from './locations.js';
import { resolveMaquetteLocation } from './map-geometry.js';
import { PlacePanel } from './PlacePanel.jsx';
import './map-page.css';

function ReferenceDialog({ reference }) {
  if (!reference) return null;

  return (
    <Dialog.Root>
      <Dialog.Trigger className="campus-source-button"><Icon as={FileImage} size={15} />查看原图</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="modal-panel campus-original-dialog">
          <header className="modal-heading">
            <div>
              <Dialog.Title>校园地图原图</Dialog.Title>
              <Dialog.Description className="modal-description">{reference.name}</Dialog.Description>
            </div>
            <Dialog.Close className="close-button" aria-label="关闭原图"><Icon as={X} size={20} /></Dialog.Close>
          </header>
          <div className="modal-body campus-original-body">
            <a href={reference.originalUrl ?? reference.url} target="_blank" rel="noreferrer">在新窗口打开原始 {reference.medium.toUpperCase()}<Icon as={ArrowUpRight} size={15} /></a>
            <img src={reference.url} width={reference.width} height={reference.height} alt={`${reference.name}，含完整图例`} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RegionPicker({ campus, onCampus }) {
  const region = mapRegions.find(item => item.campusIds.includes(campus.id));

  return (
    <>
      <nav className="campus-region-nav" aria-label="校区">
        {mapRegions.map(item => <button type="button" key={item.id} aria-pressed={region.id === item.id} onClick={() => {
          if (region.id !== item.id) onCampus(item.campusIds[0]);
        }}>{item.label}</button>)}
      </nav>
      {region.id === 'garden-north' && <div className="campus-location-tabs" role="group" aria-label="园区北部校园区域">
        <button type="button" aria-pressed={campus.id === 'north'} onClick={() => { if (campus.id !== 'north') onCampus('north'); }}>中校区<span>（原北校区）</span></button>
        <button type="button" aria-pressed={campus.id === 'sip-north'} onClick={() => { if (campus.id !== 'sip-north') onCampus('sip-north'); }}>现北校区</button>
      </div>}
    </>
  );
}

function FloorRail({ building, floor, onFloor }) {
  const levels = [...building.floors].reverse();
  return (
    <nav className="campus-floor-rail" aria-label="切换楼层">
      {levels.map(level => <button type="button" key={level.id} aria-pressed={floor?.id === level.id} onClick={() => onFloor(level.id)}>{level.label}</button>)}
    </nav>
  );
}

function RoomCard({ room, person, onClose, onOpen }) {
  const [copy, setCopy] = useState('');

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopy('copied');
    } catch {
      setCopy('manual');
    }
  }

  return (
    <section className="campus-room-card" aria-label="室内地点详情">
      <header className="campus-room-card-heading">
        <div><strong>{room.code}</strong>{room.code !== room.name && <span>{room.name}</span>}</div>
        <button className="campus-card-close" type="button" aria-label="关闭地点浮卡" onClick={onClose}><Icon as={X} size={17} /></button>
      </header>
      {person ? (
        <div className="campus-office-contact">
          <div className="campus-office-person"><strong>{person.name}</strong><span className={`pill${person.role === 'Module Leader' ? ' pill--accent' : ''}`}>{person.role}</span></div>
          <p><span lang="en">Office Hour</span> <kbd>{person.officeHour}</kbd></p>
          <p>{person.bookingRule} · 示例邮箱</p>
          <div className="campus-room-actions">
            <button type="button" onClick={copyEmail}><Icon as={Copy} size={14} />复制邮箱</button>
            <a href={facultyMailLink(person)}><Icon as={Mail} size={14} />发邮件</a>
            <button type="button" onClick={() => onOpen({ type: 'faculty', id: person.id })}><Icon as={UserRound} size={14} />教师资料</button>
          </div>
          {copy === 'copied' && <p className="campus-copy-note" role="status">示例邮箱已复制。</p>}
          {copy === 'manual' && <input className="campus-copy-input" aria-label="手动复制示例邮箱" readOnly value={person.email} onFocus={event => event.currentTarget.select()} />}
        </div>
      ) : (
        <>
          {room.directions && <p className="campus-room-route"><Icon as={MapPin} size={15} /><span>示意路线 · {room.directions}</span></p>}
          {(room.capacity || room.outlets) && <div className="campus-room-facts">
            {room.capacity && <span><Icon as={Users} size={14} />约 {room.capacity} 人</span>}
            {room.outlets && <span><Icon as={Plug} size={14} />{room.outlets}</span>}
          </div>}
          <div className="campus-room-actions"><button type="button" onClick={() => onOpen({ type: 'entity', id: room.entityId })}>查看词条<Icon as={ArrowUpRight} size={14} /></button></div>
        </>
      )}
    </section>
  );
}

export function MapPage({ store, selection, onSelection, onOpen, requireAction }) {
  const { campus, building, floor, room } = resolveMaquetteLocation(selection);
  const reference = referenceForCampus(campus.id);
  const referenceNote = reference?.markerNotes?.[building?.id];
  const [sheet, setSheet] = useState(null);
  const [filter, setFilter] = useState({ key: '', id: '' });
  const placeHeading = useRef(null);
  const indoor = Boolean(floor);
  const sheetKey = `${campus.id}:${building?.id ?? ''}:${indoor}`;
  const snap = sheet?.key === sheetKey ? sheet.snap : Number(Boolean(building && !indoor));
  const floorKey = floor ? `${building.id}:${floor.id}` : '';
  const requestedFacility = filter.key === floorKey ? filter.id : '';
  const facility = room && !roomFilterMatches(room, requestedFacility) ? '' : requestedFacility;
  const teacher = room?.type === 'office' && store.data.faculty.find(person => person.id === room.facultyId);
  const focusToken = room ? `${campus.id}:${building.id}:${floor.id}:${room.id}` : '';

  function setSnap(nextSnap) {
    setSheet({ key: sheetKey, snap: nextSnap });
  }

  function switchCampus(campusId) {
    setSheet(null);
    onSelection({ campusId });
  }

  function selectBuilding(buildingId, focusDetails = false) {
    setSheet(null);
    onSelection({ campusId: campus.id, buildingId, referenceOnly: campus.buildings.some(item => item.id === buildingId && item.referenceOnly) });
    if (focusDetails === true) requestAnimationFrame(() => placeHeading.current?.focus({ preventScroll: true }));
  }

  function selectFloor(floorId) {
    setSheet(null);
    onSelection({ campusId: campus.id, buildingId: building.id, floorId });
  }

  function selectRoom(roomId) {
    setSheet(null);
    onSelection({ campusId: campus.id, buildingId: building.id, floorId: floor.id, roomId });
  }

  function filterRooms(id) {
    setFilter({ key: floorKey, id });
    if (room && !roomFilterMatches(room, id)) selectRoom(null);
  }

  function showFloor() {
    if (!building) return;
    if (floor) setSnap(0);
    else selectFloor(firstBuildingFloor(building)?.id);
  }

  return (
    <section className="campus-map-page" data-sheet-snap={snap} data-indoor={indoor || undefined} aria-labelledby="campus-map-title">
      <header className="campus-map-header">
        <div className="campus-map-heading">
          <h1 id="campus-map-title">校园地图</h1>
          <ReferenceDialog reference={reference} />
        </div>
        <RegionPicker campus={campus} onCampus={switchCampus} />
      </header>
      <div className="campus-map-layout">
        <div className="campus-map-viewport">
          {building && <div className="campus-map-toolbar">
            <button type="button" className="campus-overview-action" onClick={() => (indoor ? selectBuilding(building.id) : switchCampus(campus.id))}><Icon as={ArrowLeft} size={15} />{indoor ? '回到地图' : '校区总览'}</button>
            <div className="campus-map-location" role="status">
              <strong>{building.code}</strong> {building.name}{floor && <span className="campus-location-floor">{floor.label}</span>}
            </div>
          </div>}
          {floor && <div className="campus-facility-filters" role="group" aria-label="筛选室内设施">
            {mapFacilities.map(option => <button type="button" key={option.id} aria-pressed={facility === option.id} onClick={() => filterRooms(option.id)}>{option.label}</button>)}
          </div>}
          <div className="campus-map-stage">
            <div className="campus-scene-host"><CampusScene campus={campus} building={building} floor={floor} room={room} facility={facility} indoor={indoor} onSelectBuilding={selectBuilding} onSelectRoom={selectRoom} focusToken={focusToken} /></div>
            {indoor && building.floors.length > 0 && <FloorRail building={building} floor={floor} onFloor={selectFloor} />}
            {selectedFacilitiesMissing(floor, facility) && <p className="campus-empty-facility" role="status">本层没有该类示意点位。</p>}
            {room && <RoomCard key={room.id} room={room} person={teacher} onClose={() => selectRoom(null)} onOpen={onOpen} />}
          </div>
        </div>
        <PlacePanel key={campus.id} campus={campus} building={building} floor={floor} room={room} indoor={indoor} store={store} snap={snap} setSnap={setSnap} onSelectBuilding={selectBuilding} onSelectFloor={selectFloor} onShowFloor={showFloor} onOpenEntity={id => onOpen({ type: 'entity', id })} requireAction={requireAction} onCorrection={id => onOpen({ type: 'suggestion', kind: 'mapCorrection', id })} referenceNote={referenceNote} headingRef={placeHeading} />
      </div>
    </section>
  );
}

function selectedFacilitiesMissing(floor, facility) {
  return floor && facility && !floor.rooms.some(room => roomFilterMatches(room, facility));
}
