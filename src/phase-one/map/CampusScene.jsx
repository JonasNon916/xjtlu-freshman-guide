import { BookOpen, DoorOpen, Droplet, GraduationCap, Printer, UserRound, Wrench } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { MaquetteScene } from './MaquetteScene.jsx';
import { SceneControls } from './SceneControls.jsx';
import { clamp, projectFloor, useMapCamera, useMapSize } from './scene-camera.js';
import './scene.css';

const roomIcons = {
  classroom: GraduationCap, office: UserRound, study: BookOpen, print: Printer,
  amenity: Droplet, access: DoorOpen, maker: Wrench,
};

const roomLabels = { '饮水/卫生间': '饮水/卫浴', '入口 / 电梯': '入口/电梯' };

const points = positions => positions.map(position => position.join(',')).join(' ');
const polygon = (project, vertices) => points(vertices.map(vertex => project(...vertex)));
const rectangle = (project, x, y, width, height, z = 0) => [
  project(x, y, z), project(x + width, y, z), project(x + width, y + height, z), project(x, y + height, z),
];

function activate(event, callback) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    callback();
  }
}

function RoomDoor({ room, project }) {
  const onUpperSide = room.y + room.d / 2 < 50;
  const [x, y] = project(room.x + room.w * .59, room.y + (onUpperSide ? room.d : 0));
  const [endX, endY] = project(room.x + room.w * .59 + Math.min(room.w * .22, 5.6), room.y + (onUpperSide ? room.d - 6 : 6));
  const width = endX - x;
  const height = endY - y;
  return (
    <g className="scene-room-door" aria-hidden="true">
      <path d={`M${x} ${y}h${width}`} />
      <path d={`M${x} ${y}v${height}q${width} 1 ${width} ${-height}`} />
    </g>
  );
}

function FloorPlate({ project, showAtrium }) {
  const [hallX, hallY] = project(29, 51);
  const [atriumX, atriumY] = project(53, 51.5);
  return (
    <g className="scene-floor-plate" aria-hidden="true">
      <polygon className="scene-floor-outline" points={points(rectangle(project, 2, 3, 96, 94))} />
      <polygon className="scene-floor-edge" points={points(rectangle(project, 4, 5, 92, 90))} />
      <polygon className="scene-floor-corridor" points={points(rectangle(project, 5, 39, 90, 20))} />
      <polyline className="scene-floor-route" points={polygon(project, showAtrium ? [[7, 53], [40, 53], [45, 56], [60, 56], [64, 53], [93, 53]] : [[7, 53], [93, 53]])} />
      <text x={hallX} y={hallY} className="scene-floor-annotation" textAnchor="middle">主走廊</text>
      {showAtrium && <>
        <polygon className="scene-floor-atrium" points={points(rectangle(project, 46, 42, 14, 13))} />
        <text x={atriumX} y={atriumY} className="scene-floor-annotation" textAnchor="middle">中庭</text>
      </>}
    </g>
  );
}

function Room({ entry, project, scale, filtered, active, focusToken, onSelect }) {
  const { id, x, y, w, d, type, name, code } = entry;
  const [labelX, labelY] = project(x + w / 2, y + d / 2);
  const shape = points(rectangle(project, x, y, w, d));
  const Icon = roomIcons[type] ?? DoorOpen;
  const glyphSize = clamp(scale * 5.3, 12, 20);
  const hasIconRoom = scale * d * .74 >= 31;

  return (
    <g className="scene-room" data-room-id={id} data-filtered={filtered || undefined} data-located={active && Boolean(focusToken) || undefined} role={filtered ? undefined : 'button'} tabIndex={filtered ? undefined : 0} aria-hidden={filtered || undefined} aria-pressed={filtered ? undefined : active} aria-label={filtered ? undefined : `${code}${name === code ? '' : ' ' + name}`} onClick={filtered ? undefined : onSelect} onKeyDown={filtered ? undefined : event => activate(event, onSelect)}>
      <polygon className="scene-room__shape" points={shape} />
      <RoomDoor room={entry} project={project} />
      {hasIconRoom && <Icon className="scene-room__symbol" x={labelX - glyphSize / 2} y={labelY - glyphSize / 2 - 7} width={glyphSize} height={glyphSize} strokeWidth={1.5} aria-hidden="true" />}
      <text className="scene-room__code scene-code" x={labelX} y={labelY + (hasIconRoom ? glyphSize / 2 + 6 : 3)} textAnchor="middle">{roomLabels[code] ?? code}</text>
      {active && focusToken && <polygon key={focusToken} className="scene-room__pulse" points={shape} aria-hidden="true" />}
    </g>
  );
}

function Indoor({ floor, room, facility, projection, focusToken, onSelectRoom }) {
  const rooms = floor?.rooms ?? [];
  const showAtrium = rooms.length >= 5 && !rooms.some(entry => entry.x < 60 && entry.x + entry.w > 46 && entry.y < 55 && entry.y + entry.d > 42);

  return (
    <>
      <FloorPlate project={projection.point} showAtrium={showAtrium} />
      {rooms.map(entry => (
        <Room key={entry.id} entry={entry} project={projection.point} scale={projection.scale} filtered={Boolean(facility && facility !== 'all' && facility !== entry.type)} active={entry.id === room?.id} focusToken={focusToken} onSelect={() => onSelectRoom(entry.id)} />
      ))}
    </>
  );
}

function IndoorScene({ building, floor, room, facility, onSelectRoom, focusToken }) {
  const svgRef = useRef(null);
  const worldRef = useRef(null);
  const zoomRef = useRef(null);
  const size = useMapSize(svgRef);
  const projection = useMemo(() => projectFloor(size), [size]);
  const position = room && projection.point(room.x + room.w / 2, room.y + room.d / 2);
  const focus = position && { x: position[0], y: position[1], zoom: 1.13 };
  const adjust = useMapCamera({ svgRef, worldRef, zoomRef, projection, scope: building.id + '/' + floor.id + '/' + focusToken, focus });
  const noMatches = facility && facility !== 'all' && !floor.rooms.some(item => item.type === facility);

  return (
    <div className="campus-scene" data-room-plan="true">
      <svg ref={svgRef} className="campus-scene__svg" data-mode="indoor" viewBox={'0 0 ' + size.width + ' ' + size.height} role="group" aria-label={building.code + ' ' + floor.id + ' 室内平面示意'} tabIndex={0}>
        <g ref={worldRef} className="campus-scene__world">
          <Indoor floor={floor} room={room} facility={facility} projection={projection} focusToken={focusToken} onSelectRoom={onSelectRoom} />
        </g>
      </svg>
      <SceneControls mode="indoor" zoomRef={zoomRef} adjust={adjust} />
      {noMatches && <p role="status" className="campus-scene__no-points">本层暂无该类示意点位</p>}
    </div>
  );
}

export function CampusScene({ campus, building, floor, room, facility = '', indoor = false, onSelectBuilding, onSelectRoom, focusToken }) {
  const [mode, setMode] = useState('3d');
  if (indoor && floor) return <IndoorScene building={building} floor={floor} room={room} facility={facility} onSelectRoom={onSelectRoom} focusToken={focusToken} />;
  return <MaquetteScene key={campus.id} campus={campus} building={building} mode={mode} onMode={() => setMode(current => current === '3d' ? '2d' : '3d')} onSelectBuilding={onSelectBuilding} />;
}
