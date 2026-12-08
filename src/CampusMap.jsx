import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Layers, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import { campuses } from './campus-data.js';
import './campus-map.css';

const officialMap = 'https://www.xjtlu.edu.cn/zh/campus-life/our-campus';
const snapLabels = ['收起', '半屏', '展开'];
const origin = { x: 0, y: 0, zoom: 1 };
const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

function project(x, y, height = 0) {
  return [270 + (x - y) * 2.42, 46 + (x + y) * 1.09 - height * 2.15];
}

function polygon(points) {
  return points.map(point => project(...point).join(',')).join(' ');
}

function activateKey(event, onActivate) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.stopPropagation();
  onActivate();
}

function Block({ building, selected, onSelect }) {
  const { x, y, w, d, h, code, name } = building;
  const nw = [x, y, h], ne = [x + w, y, h], se = [x + w, y + d, h], sw = [x, y + d, h];
  const [textX, textY] = project(x + w / 2, y + d / 2, h);
  return (
    <g className="campus-block" role="button" tabIndex={0} aria-label={name} aria-pressed={selected} onClick={onSelect} onKeyDown={event => activateKey(event, onSelect)}>
      <polygon className="campus-block-side" points={polygon([se, sw, [x, y + d], [x + w, y + d]])} />
      <polygon className="campus-block-side campus-block-side--dark" points={polygon([ne, se, [x + w, y + d], [x + w, y]])} />
      <polygon className="campus-block-top" points={polygon([nw, ne, se, sw])} />
      <text x={textX} y={textY + 4} textAnchor="middle">{code.replaceAll(' / ', '/')}</text>
    </g>
  );
}

function CampusModel({ campus, selected, onSelect }) {
  const [camera, setCamera] = useState(origin);
  const drag = useRef(null);
  const pendingClick = useRef(false);
  const buildings = campus.buildings.toSorted((a, b) => (a.x + a.w + a.y + a.d) - (b.x + b.w + b.y + b.d));

  function zoom(by) {
    setCamera(current => ({ ...current, zoom: clamp(current.zoom + by, .7, 2.05) }));
  }

  function pointerDown(event) {
    if (event.button !== 0 || drag.current) return;
    pendingClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, camera, moving: false };
  }

  function pointerMove(event) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moving && Math.hypot(dx, dy) < 6) return;
    if (!start.moving) {
      start.moving = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(540 / bounds.width, 325 / bounds.height);
    setCamera({ ...start.camera, x: clamp(start.camera.x + dx * ratio, -245, 245), y: clamp(start.camera.y + dy * ratio, -185, 185) });
  }

  function pointerEnd(event) {
    if (drag.current?.id !== event.pointerId) return;
    pendingClick.current = drag.current.moving;
    drag.current = null;
  }

  function keyboard(event) {
    if (event.target !== event.currentTarget) return;
    const moves = { ArrowUp: [0, -22], ArrowDown: [0, 22], ArrowLeft: [-22, 0], ArrowRight: [22, 0] };
    if (moves[event.key]) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      setCamera(current => ({ ...current, x: clamp(current.x + dx, -245, 245), y: clamp(current.y + dy, -185, 185) }));
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault(); zoom(.2);
    } else if (event.key === '-') {
      event.preventDefault(); zoom(-.2);
    } else if (event.key === '0') {
      event.preventDefault(); setCamera(origin);
    }
  }

  const cameraTransform = `translate(${270 + camera.x} ${137 + camera.y}) scale(${camera.zoom}) translate(-270 -137)`;
  return (
    <>
      <svg className="campus-model" viewBox="0 -10 540 325" tabIndex={0} role="group" aria-label={`三维白模示意，${campus.label}。可拖动或用方向键平移。`} onKeyDown={keyboard} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onPointerLeave={event => { if (!drag.current?.moving) pointerEnd(event); }} onClickCapture={event => {
        if (!pendingClick.current) return;
        pendingClick.current = false;
        event.stopPropagation();
      }}>
        <g transform={cameraTransform}>
          <polygon className="campus-ground" points={polygon([[-5, -5], [104, -5], [104, 104], [-5, 104]])} />
          {[15, 35, 55, 75, 95].map(position => {
            const horizontal = [project(0, position), project(100, position)];
            const vertical = [project(position, 0), project(position, 100)];
            return <g className="campus-grid" key={position}><line x1={horizontal[0][0]} y1={horizontal[0][1]} x2={horizontal[1][0]} y2={horizontal[1][1]} /><line x1={vertical[0][0]} y1={vertical[0][1]} x2={vertical[1][0]} y2={vertical[1][1]} /></g>;
          })}
          {buildings.map(building => <Block key={building.id} building={building} selected={selected === building.id} onSelect={() => onSelect(building.id)} />)}
        </g>
      </svg>
      <div className="campus-zoom" aria-label="地图缩放">
        <button type="button" aria-label="放大地图" onClick={() => zoom(.2)} disabled={camera.zoom >= 2.05}><Plus size={18} strokeWidth={1.6} /></button>
        <button type="button" aria-label="缩小地图" onClick={() => zoom(-.2)} disabled={camera.zoom <= .7}><Minus size={18} strokeWidth={1.6} /></button>
        <button type="button" aria-label="重置地图视角" onClick={() => { pendingClick.current = false; setCamera(origin); }}><RotateCcw size={15} strokeWidth={1.6} /></button>
      </div>
    </>
  );
}

function FloorPlan({ floor, selected, onSelect }) {
  return (
    <svg viewBox="0 0 440 234" className="campus-floor-svg" role="group" aria-label={`${floor.label} 室内平面示意`}>
      <rect className="campus-floor-outline" x="9" y="9" width="422" height="215" rx="7" />
      <path className="campus-floor-centerline" d="M18 113H422" />
      <text className="campus-floor-hall" x="220" y="108" textAnchor="middle">走廊 · 示意</text>
      {floor.rooms.map(room => {
        const x = room.custom ? 9 + room.x * 4.22 : room.x * 4.3 + 5;
        const y = room.custom ? 9 + room.y * 2.15 : room.y * 2.16 + 7;
        const width = room.w * 4.3, height = room.d * 2.16;
        return (
          <g key={room.id} className="campus-room" data-room={room.id} data-custom={room.custom || undefined} role="button" tabIndex={0} aria-label={room.code === room.name ? room.name : `${room.code} ${room.name}`} aria-pressed={selected === room.id} onClick={() => onSelect(room.id)} onKeyDown={event => activateKey(event, () => onSelect(room.id))}>
            {room.custom ? <><title>{room.name}</title><circle cx={x} cy={y} r="11" /><circle className="campus-local-dot" cx={x} cy={y} r="3.4" /></> : <>
              <rect x={x} y={y} width={width} height={height} rx="4" />
              <text x={x + width / 2} y={y + height / 2 + 5} textAnchor="middle">{room.code}</text>
            </>}
          </g>
        );
      })}
    </svg>
  );
}

function DrawerHandle({ snap, setSnap, stageRef, sheetRef }) {
  const gesture = useRef(null);
  const moved = useRef(false);

  function pointerDown(event) {
    if (event.button !== 0 || !sheetRef.current || !stageRef.current) return;
    moved.current = false;
    gesture.current = { id: event.pointerId, y: event.clientY, sheet: sheetRef.current.clientHeight, stage: stageRef.current.clientHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return;
    const delta = start.y - event.clientY;
    if (Math.abs(delta) < 5 && !moved.current) return;
    moved.current = true;
    sheetRef.current?.style.setProperty('--campus-sheet-drag', `${clamp(start.sheet + delta, 88, start.stage * .89)}px`);
  }

  function end(event, cancelled = false) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return;
    const delta = start.y - event.clientY;
    sheetRef.current?.style.removeProperty('--campus-sheet-drag');
    if (!cancelled && Math.abs(delta) >= 20) {
      const progress = clamp(start.sheet + delta, 88, start.stage * .89);
      const heightTargets = [92, start.stage * .52, start.stage * .89];
      const nearest = heightTargets.reduce((best, height, index) => Math.abs(height - progress) < Math.abs(heightTargets[best] - progress) ? index : best, snap);
      setSnap(nearest === snap ? clamp(snap + Math.sign(delta), 0, 2) : nearest);
    }
    gesture.current = null;
  }

  return <button type="button" className="campus-sheet-handle" aria-label={`地点抽屉：${snapLabels[snap]}。点击切换，或使用方向键。`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={end} onPointerCancel={event => end(event, true)} onClick={() => {
    if (!moved.current) setSnap((snap + 1) % 3);
    moved.current = false;
  }} onKeyDown={event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      setSnap(clamp(snap + (event.key === 'ArrowUp' ? 1 : -1), 0, 2));
    }
  }}><span aria-hidden="true" /></button>;
}

export function CampusMap({ selection, onSelection, onOpenEntity, getEntity, customPlaces = [], onAddPoint }) {
  const campus = campuses.find(item => item.id === selection?.campusId) ?? campuses[0];
  const building = campus.buildings.find(item => item.id === selection?.buildingId);
  const officialFloor = building?.floors.find(item => item.id === selection?.floorId);
  const floor = officialFloor && {
    ...officialFloor,
    rooms: [...officialFloor.rooms, ...customPlaces.filter(place => place.map?.roomId && place.map.campusId === campus.id && place.map.buildingId === building.id && place.map.floorId === officialFloor.id).map(({ title, map }, index) => ({
      id: map.roomId, code: title, name: title, custom: true,
      x: clamp(Number.isFinite(map.x) ? map.x : 30 + index % 4 * 10, 5, 95),
      y: clamp(Number.isFinite(map.y) ? map.y : 43, 5, 95),
    }))],
  };
  const room = floor?.rooms.find(item => item.id === selection?.roomId);
  const [snap, setSnap] = useState(building ? 1 : 0);
  const stageRef = useRef(null);
  const sheetRef = useRef(null);
  const active = {
    campusId: campus.id,
    ...(building && { buildingId: building.id }),
    ...(floor && { floorId: floor.id }),
    ...(room && { roomId: room.id }),
  };
  const entity = building && getEntity?.(active);
  const caption = entity?.title || room?.name || (floor && `${building.name} ${floor.label}`) || building?.name || campus.label;
  const summary = entity?.summary || (room ? '室内点位和设施信息为示意。' : building ? '选择楼层查看室内示意与关联词条。' : '选择楼宇，查看楼层和地点词条。');

  useEffect(() => {
    if (room) setSnap(2);
    else if (building) setSnap(previous => Math.max(previous, 1));
    else setSnap(0);
  }, [building?.id, room?.id]);

  function selectBuilding(id) {
    onSelection({ campusId: campus.id, buildingId: id });
    setSnap(1);
  }

  function selectFloor(id) {
    if (!building) return;
    onSelection({ campusId: campus.id, buildingId: building.id, floorId: id });
    setSnap(1);
  }

  function selectRoom(id) {
    onSelection({ campusId: campus.id, buildingId: building.id, floorId: floor.id, roomId: id });
    setSnap(2);
  }

  return (
    <section className="campus-map" aria-labelledby="campus-map-heading">
      <header className="campus-map-header">
        <div><h1 id="campus-map-heading">校园地图</h1><p>从楼宇、楼层到室内点位，定位对应词条。</p></div>
        <a href={officialMap} target="_blank" rel="noreferrer">校方地图</a>
      </header>
      <div className="campus-map-areas" role="group" aria-label="选择校园">
        {campuses.map(item => <button type="button" key={item.id} aria-pressed={campus.id === item.id} onClick={() => { onSelection({ campusId: item.id }); setSnap(0); }}>{item.shortLabel}</button>)}
      </div>
      <div ref={stageRef} className="campus-map-stage" data-campus={campus.id} data-sheet-snap={snap}>
        <div className="campus-map-caption"><span>{floor ? '室内楼层示意' : '3D 建筑白模'}</span><span>设施与位置为示意</span></div>
        {floor ? (
          <div className="campus-floor-view">
            <div className="campus-floor-navigation"><button type="button" onClick={() => selectBuilding(building.id)}>返回白模</button><span>{building.code} · {floor.label}</span></div>
            <FloorPlan floor={floor} selected={room?.id} onSelect={selectRoom} />
          </div>
        ) : <CampusModel key={campus.id} campus={campus} selected={building?.id} onSelect={selectBuilding} />}

        <section ref={sheetRef} className="campus-sheet" data-snap={snap} aria-label="地点抽屉">
          <DrawerHandle snap={snap} setSnap={setSnap} stageRef={stageRef} sheetRef={sheetRef} />
          <div className="campus-sheet-scroll">
            <div className="campus-sheet-title">
              <div><div className="campus-sheet-heading"><MapPin size={17} strokeWidth={1.6} aria-hidden="true" /><h2>{caption}</h2></div><p>{summary}</p></div>
              <div className="campus-sheet-snap" role="group" aria-label="抽屉位置">{snapLabels.map((label, index) => <button type="button" key={label} aria-label={`${label}地点抽屉`} title={label} aria-pressed={snap === index} onClick={() => setSnap(index)}>{index === 0 ? <ChevronDown size={14} /> : index === 2 ? <ChevronUp size={14} /> : <Layers size={14} />}</button>)}</div>
            </div>
            <div className="campus-sheet-content" hidden={!snap}>
              {building ? (
                <>
                  <div className="campus-sheet-tools">
                    <button type="button" className="campus-open-entity" onClick={event => onOpenEntity(active, event.currentTarget)}>查看{room ? '地点' : floor ? '楼层' : '楼宇'}词条</button>
                    {floor && onAddPoint && <button type="button" className="campus-open-entity" onClick={event => onAddPoint({ campusId: campus.id, buildingId: building.id, floorId: floor.id }, event.currentTarget)}>补充点位</button>}
                  </div>
                  <div className="campus-levels" role="group" aria-label="选择楼层">
                    {building.floors.map(item => <button type="button" key={item.id} aria-label={`查看 ${item.label} 楼层`} aria-pressed={floor?.id === item.id} onClick={() => selectFloor(item.id)}>{item.label}</button>)}
                  </div>
                  {floor ? <ul className="campus-sheet-items" aria-label="本层地点">{floor.rooms.map(item => <li key={item.id}><button type="button" data-room={item.id} aria-pressed={room?.id === item.id} onClick={() => selectRoom(item.id)}><span>{item.name}</span><small>{item.custom ? '本地补充' : item.code}</small></button></li>)}</ul> : <p className="campus-sheet-help">选择楼层后，平面图会标出这层的教室、办公室和其他演示点位。</p>}
                </>
              ) : <ul className="campus-sheet-items" aria-label="本校区楼宇">{campus.buildings.map(item => <li key={item.id}><button type="button" onClick={() => selectBuilding(item.id)}><span>{item.name}</span><small>{item.code}</small></button></li>)}</ul>}
            </div>
          </div>
        </section>
      </div>
      <p className="campus-map-disclosure">建筑体量、室内位置和路线均为示意。查找实际教室或办公室时，请以学校地图和现场指引为准。</p>
    </section>
  );
}
