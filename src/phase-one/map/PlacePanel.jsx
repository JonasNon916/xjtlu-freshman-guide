import { ArrowUpRight, ChevronRight, Layers3, MapPin, PenLine, Star, ThumbsUp } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { campusMapData } from '../data.js';
import { Icon } from '../Navigation.jsx';
import { PublicAuthor } from '../PublicAuthor.jsx';
import './place-panel.css';

const snapNames = ['收起', '半展开', '全展开'];
const shortTags = { '空调偏冷建议带外套': '空调偏冷', '课间电梯排队久': '电梯排队久', '有安静自习位': '安静自习位' };
const displayTag = tag => shortTags[tag] ?? tag;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const buildingLabel = building => building.code === building.name ? building.name : `${building.code} ${building.name}`;
const roomLabel = room => room.code === room.name ? room.name : `${room.code} ${room.name}`;

function SheetGrip({ snap, setSnap, panelRef }) {
  const drag = useRef(null);
  const moveFrame = useRef(0);
  const blockTap = useRef(false);

  useLayoutEffect(() => () => cancelAnimationFrame(moveFrame.current), []);

  function start(event) {
    if (!panelRef.current || drag.current || event.button !== 0) return;
    const panel = panelRef.current;
    const styles = getComputedStyle(panel);
    const viewport = window.innerHeight;
    const edge = parseFloat(styles.getPropertyValue('--campus-sheet-edge'));
    const available = Math.max(0, panel.parentElement.clientHeight - edge * 2);
    const lower = Math.min(available, parseFloat(styles.getPropertyValue('--campus-sheet-peek')));
    const upper = clamp(viewport * .01 * parseFloat(styles.getPropertyValue('--campus-sheet-full')), lower, available);
    const half = viewport * .01 * parseFloat(styles.getPropertyValue('--campus-sheet-half'));
    const reserveValue = styles.getPropertyValue('--campus-sheet-reserve').trim();
    const reserve = parseFloat(reserveValue) * (reserveValue.endsWith('%') ? panel.parentElement.clientHeight * .01 : 1);
    const heights = [lower, clamp(half, lower, Math.max(lower, upper - reserve)), upper];
    drag.current = { id: event.pointerId, start: event.clientY, size: panel.getBoundingClientRect().height, delta: 0, heights };
    blockTap.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    current.delta = current.start - event.clientY;
    if ((Math.abs(current.delta) < 4 && !panelRef.current?.hasAttribute('data-dragging')) || moveFrame.current) return;
    moveFrame.current = requestAnimationFrame(() => {
      moveFrame.current = 0;
      if (!drag.current) return;
      const height = clamp(current.size + current.delta, current.heights[0], current.heights[2]);
      panelRef.current?.setAttribute('data-dragging', '');
      panelRef.current?.style.setProperty('--place-sheet-drag-height', `${height}px`);
    });
  }

  function stop(event, cancelled = false) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    const delta = cancelled ? current.delta : current.start - event.clientY;
    drag.current = null;
    cancelAnimationFrame(moveFrame.current);
    moveFrame.current = 0;
    panelRef.current?.style.removeProperty('--place-sheet-drag-height');
    panelRef.current?.removeAttribute('data-dragging');
    blockTap.current = true;
    if (cancelled) return;
    if (Math.abs(delta) <= 8) {
      setSnap((snap + 1) % snapNames.length);
      return;
    }
    if (Math.abs(delta) < 22) return;
    const target = current.size + delta;
    const closest = current.heights.reduce((best, value, index) => Math.abs(value - target) < Math.abs(current.heights[best] - target) ? index : best, snap);
    setSnap(closest === snap ? clamp(snap + Math.sign(delta), 0, 2) : closest);
  }

  return <button className="campus-place-grip" type="button" aria-label={`地点抽屉：${snapNames[snap]}，点按或上下拖动切换`} onPointerDown={start} onPointerMove={move}
    onPointerUp={event => stop(event)} onPointerCancel={event => stop(event, true)} onLostPointerCapture={event => stop(event, true)}
    onClick={event => {
      if (blockTap.current && event.detail !== 0) { blockTap.current = false; return; }
      blockTap.current = false;
      setSnap((snap + 1) % snapNames.length);
    }} onKeyDown={event => {
      const destinations = { ArrowUp: Math.min(2, snap + 1), ArrowDown: Math.max(0, snap - 1), Home: 0, End: 2 };
      if (!(event.key in destinations)) return;
      event.preventDefault();
      setSnap(destinations[event.key]);
    }}><span aria-hidden="true" /></button>;
}

function CampusPlaces({ campus, onSelectBuilding, heading }) {
  return <>
    <header className="campus-place-header">
      <div className="campus-place-index-heading"><h2 id={heading}>校园地点</h2><p>点选楼栋查看楼层与评价</p></div>
      <div className="campus-place-suggestions" role="group" aria-label="楼栋快捷入口">{campus.buildings.map(building => (
        <button className="campus-place-chip" type="button" key={building.id} onClick={event => onSelectBuilding(building.id, event.detail === 0)} aria-label={buildingLabel(building)}>{building.code}</button>
      ))}</div>
    </header>
    <div className="campus-place-body">
      <ul className="campus-place-building-list">{campus.buildings.map(building => <li key={building.id}>
        <button type="button" className="compact-row" onClick={event => onSelectBuilding(building.id, event.detail === 0)}><span className="campus-place-building-name"><kbd>{building.code}</kbd>{building.name}</span><Icon as={ChevronRight} size={16} /></button>
      </li>)}</ul>
      <p className="campus-place-note">室内楼层与点位为示意，通行请看现场导视。</p>
    </div>
  </>;
}

function FacilitySummary({ building, floor, room, onSelectFloor, onOpenEntity, onCorrection }) {
  const locations = floor ? floor.rooms : building.floors.flatMap(level => level.rooms);
  const counts = campusMapData.facilityTypes.filter(type => type.id !== 'all').map(type => ({ ...type, count: locations.filter(point => point.type === type.id).length })).filter(record => record.count);
  const outlets = typeof room?.outlets === 'boolean' ? (room.outlets ? '有' : '无') : room?.outlets;

  return <>
    {room && <section className="campus-place-room" aria-label="当前点位">
      <div><h3>{roomLabel(room)}</h3>{onOpenEntity && <button className="campus-place-text-action" type="button" onClick={() => onOpenEntity(room.entityId)}>查看词条<Icon as={ChevronRight} size={13} /></button>}</div>
      {room.directions && <p>示意路线 · {room.directions}</p>}
      {(room.capacity != null || outlets != null) && <p className="campus-place-facts">{room.capacity != null && <span>容量 <strong>{room.capacity}{typeof room.capacity === 'number' && ' 人'}</strong></span>}{outlets != null && <span>插座 <strong>{outlets}{typeof outlets === 'number' && ' 处'}</strong></span>}</p>}
    </section>}
    <section className="campus-place-facilities" aria-label="设施概览">
      <h3>设施概览</h3><p>{floor ? `${floor.id} · ${locations.length} 处示意点位` : `${building.floors.length} 个示意楼层 · ${locations.length} 处点位`} {onCorrection && <button type="button" className="campus-place-text-action campus-place-correction" onClick={() => onCorrection(room?.entityId ?? floor?.entityId ?? building.entityId)}>设施勘误</button>}</p>
      {!floor && building.floors.length > 1 && <nav className="campus-place-floors" aria-label="楼层快捷入口">
        {building.floors.map(level => <button key={level.id} type="button" className="campus-place-chip" aria-label={`查看 ${level.label} 楼层`} onClick={() => onSelectFloor(level.id)}>{level.label}</button>)}
      </nav>}
      {!!counts.length && <ul className="campus-place-facility-types">{counts.map(({ id, label, count }) => <li key={id}>{label} <span>{count}</span></li>)}</ul>}
    </section>
  </>;
}

function HelpfulReview({ review, voted, count, onVote, extra }) {
  return <li className={`campus-place-review${extra ? ' campus-place-review--extra' : ''}`} data-review-id={review.id} tabIndex={-1}>
    <div className="campus-place-review-top"><PublicAuthor author={review.author} anonymous={review.verifiedAnonymous} /><span className="campus-place-score" aria-label={`实用评分 ${review.rating} 分，满分 5 分`}>{review.rating}/5</span></div>
    <p className="campus-place-review-location"><Icon as={MapPin} size={13} />{review.place}</p>
    <p className="campus-place-review-text">{review.text}</p>
    <div className="campus-place-review-footer"><time dateTime={review.date}>{review.date}</time><button type="button" className="campus-place-text-action" aria-pressed={voted} onClick={onVote}><Icon as={ThumbsUp} size={14} />{voted ? '已标有用' : '有用 +1'} <span>{count}</span></button></div>
  </li>;
}

function PlaceReviewForm({ building, floor, room, canReviewAnonymously, defaultAnonymous, onSubmit, onCancel, formRef }) {
  const [floorId, setFloorId] = useState(floor?.id ?? building.floors.find(level => level.id === '1F')?.id ?? building.floors[0]?.id ?? '');
  const [roomId, setRoomId] = useState(room?.id ?? '');
  const [rating, setRating] = useState(5);
  const [tags, setTags] = useState([]);
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(defaultAnonymous ?? false);
  const [error, setError] = useState('');
  const groupName = useId();
  const level = building.floors.find(item => item.id === floorId);

  function submit(event) {
    event.preventDefault();
    if (!tags.length) { setError('请选择 1–3 个体验标签。'); return; }
    if (!text.trim()) { setError('请填写你的体验。'); return; }
    const destination = level?.rooms.find(item => item.id === roomId) ?? level;
    if (!destination || !onSubmit({ entityId: destination.entityId, rating, tags, text, anonymous: canReviewAnonymously && anonymous })) setError('无法保存评价，请检查楼层、标签和正文。');
  }

  return <form ref={formRef} onSubmit={submit} className="campus-place-form" noValidate>
    <h3 tabIndex={-1}>发表地点体验</h3>
    <div className="campus-place-form-row">
      <label>评价楼层<select value={floorId} onChange={event => { setFloorId(event.target.value); setRoomId(''); }}>{building.floors.map(item => <option key={item.id} value={item.id}>{item.id}</option>)}</select></label>
      <label>具体点位<select value={roomId} onChange={event => setRoomId(event.target.value)}><option value="">整层</option>{level?.rooms.map(item => <option key={item.id} value={item.id}>{roomLabel(item)}</option>)}</select></label>
    </div>
    <fieldset className="campus-place-rating"><legend>实用评分</legend><div>{[1, 2, 3, 4, 5].map(value => <label key={value}><input type="radio" name={groupName} value={value} checked={rating === value} onChange={() => setRating(value)} /><span>{value}</span></label>)}</div></fieldset>
    <fieldset><legend>体验标签（选 1–3 个）</legend><div className="campus-place-review-tags campus-place-review-tags--form">{campusMapData.reviewTags.map(tag => {
      const selected = tags.includes(tag);
      return <button type="button" key={tag} className="campus-place-chip" aria-pressed={selected} disabled={!selected && tags.length >= 3} onClick={() => { setTags(selected ? tags.filter(item => item !== tag) : [...tags, tag]); setError(''); }}>{displayTag(tag)}</button>;
    })}</div></fieldset>
    <label>体验内容<textarea value={text} rows={3} maxLength={800} placeholder="例如，哪些座位旁边有插座？" onChange={event => { setText(event.target.value); setError(''); }} /></label>
    {canReviewAnonymously && <label className="campus-place-anonymous"><input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />认证匿名发布</label>}
    {error && <p className="campus-place-error" role="alert">{error}</p>}
    <div className="campus-place-actions"><button className="ui-button ui-button--primary" type="submit">提交评价</button><button className="ui-button" type="button" onClick={onCancel}>取消</button></div>
  </form>;
}

function BuildingPlacePanel({ campus, building, floor, room, indoor, store, setSnap, onShowFloor, onSelectFloor, onOpenEntity, onCorrection, requireAction, heading, headingRef, referenceNote }) {
  const [scope, setScope] = useState('all');
  const [activeTag, setActiveTag] = useState('');
  const [writing, setWriting] = useState(false);
  const [publishedId, setPublishedId] = useState('');
  const [feedback, setFeedback] = useState('');
  const formRef = useRef(null);
  const reviewListRef = useRef(null);
  const writeButton = useRef(null);
  const reviews = store.getPlaceReviews(building.id);
  const currentFloor = indoor ? floor : null;
  const visibleScope = currentFloor && scope === 'floor' ? 'floor' : 'all';
  const inScope = visibleScope === 'floor' ? reviews.filter(review => review.floorId === currentFloor.id) : reviews;
  const tagCounts = new Map(activeTag ? [[activeTag, 0]] : []);
  for (const review of inScope) for (const tag of review.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]);
  const useful = review => store.getVoteCount('review', review.id);
  const score = review => useful(review) + (review.author?.level >= 3 ? 2 : 0);
  const matches = inScope.filter(review => !activeTag || review.tags.includes(activeTag)).sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date));
  const rating = reviews.length ? (reviews.reduce((total, review) => total + review.rating, 0) / reviews.length).toFixed(1) : null;
  const canWrite = building.floors.length > 0;

  useLayoutEffect(() => {
    if (writing) {
      formRef.current?.scrollIntoView({ block: 'nearest' });
      formRef.current?.querySelector('h3')?.focus({ preventScroll: true });
    }
  }, [writing]);

  useLayoutEffect(() => {
    if (!publishedId) return;
    const row = reviewListRef.current?.querySelector(`[data-review-id="${publishedId}"]`);
    row?.scrollIntoView({ block: 'nearest' });
    row?.focus({ preventScroll: true });
  }, [publishedId]);

  function publish(fields) {
    const review = store.addPlaceReview(fields);
    if (!review) return false;
    setWriting(false);
    setActiveTag('');
    setScope('all');
    setSnap(2);
    setPublishedId(review.id);
    setFeedback('评价已加入本机演示。');
    return true;
  }

  function switchScope(value) {
    setScope(value);
    setActiveTag('');
  }

  return <>
    <header className="campus-place-header">
      <h2 id={heading} ref={headingRef} tabIndex={-1}>{buildingLabel(building)}</h2><p>{campus.shortLabel || campus.label}{currentFloor && ` · ${currentFloor.id} 室内示意`}</p>
      <div className="campus-place-header-bar">
        <span className="campus-place-rating-summary">{rating ? <><Icon as={Star} size={15} /><strong>{rating}/5</strong><span>{reviews.length} 条</span></> : '暂无评价'}</span>
        {canWrite && <div className="campus-place-actions"><button className="ui-button" type="button" onClick={onShowFloor}><Icon as={Layers3} size={14} />看楼层</button><button type="button" ref={writeButton} className="ui-button ui-button--primary" onClick={() => requireAction('review', () => { setPublishedId(''); setFeedback(''); setSnap(2); setWriting(true); })}><Icon as={PenLine} size={14} />写评价</button></div>}
      </div>
    </header>
    <div className="campus-place-body">
      {referenceNote && <p className="campus-reference-note">{referenceNote.text}{referenceNote.source && <a href={referenceNote.source} target="_blank" rel="noreferrer">信息来源<Icon as={ArrowUpRight} size={13} /></a>}</p>}
      {building.referenceOnly
        ? <p className="campus-place-source-only">{building.locationNote ?? '原图楼栋 · 暂无室内楼层资料'}</p>
        : <FacilitySummary building={building} floor={currentFloor} room={indoor ? room : null} onSelectFloor={onSelectFloor} onOpenEntity={onOpenEntity} onCorrection={onCorrection} />}
      {writing && <PlaceReviewForm building={building} floor={floor} room={room} canReviewAnonymously={store.identity.verified} defaultAnonymous={store.profile?.defaultAnonymous} onSubmit={fields => requireAction('review', () => publish(fields))} onCancel={() => { setWriting(false); requestAnimationFrame(() => writeButton.current?.focus()); }} formRef={formRef} />}
      <section className="campus-place-review-section" aria-label="地点评价">
        <h3>地点评价 <span>{inScope.length}</span></h3>
        <p className="campus-place-feedback" role="status">{feedback}</p>
        <div className="campus-place-review-tags" role="group" aria-label="按楼层筛选评价">
          <button type="button" className="campus-place-chip" aria-pressed={visibleScope === 'all'} onClick={() => switchScope('all')}>全部楼层评价</button>
          {currentFloor && <button type="button" className="campus-place-chip" aria-pressed={visibleScope === 'floor'} onClick={() => switchScope('floor')}>仅看当前楼层 {currentFloor.id}</button>}
        </div>
        {!!tags.length && <div className="campus-place-impressions"><h4>高频印象</h4><div className="campus-place-review-tags" role="group" aria-label="按标签筛选评价">{tags.map(([tag, count]) => <button type="button" key={tag} className="campus-place-chip" aria-pressed={activeTag === tag} onClick={() => setActiveTag(activeTag === tag ? '' : tag)}>{displayTag(tag)} <span>{count}</span></button>)}</div></div>}
        {matches.length ? <ul className="campus-place-reviews" ref={reviewListRef}>{matches.map((review, index) => <HelpfulReview review={review} key={review.id} voted={store.reviewHelpfulIds.includes(review.id)} count={useful(review)} onVote={() => requireAction('helpful', () => store.toggleReviewHelpful(review.id))} extra={index > 1} />)}</ul> : <p className="campus-place-note" role="status">{visibleScope === 'floor' || activeTag ? '当前筛选下没有评价。' : '还没有这栋楼的地点体验。'}</p>}
        {matches.length > 2 && <button className="campus-place-chip campus-place-all" type="button" onClick={() => setSnap(2)}>查看全部 {matches.length} 条评价</button>}
      </section>
    </div>
  </>;
}

export function PlacePanel(props) {
  const panelRef = useRef(null);
  const heading = useId();
  return <aside className={`campus-place-panel${props.building ? '' : ' campus-place-panel--index'}`} data-snap={props.snap} ref={panelRef} aria-labelledby={heading}>
    <SheetGrip snap={props.snap} setSnap={props.setSnap} panelRef={panelRef} />
    {props.building ? <BuildingPlacePanel key={props.building.id} {...props} heading={heading} /> : <CampusPlaces {...props} heading={heading} />}
  </aside>;
}
