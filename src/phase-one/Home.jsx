import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, CircleAlert, GraduationCap, ListChecks, MapPin, MessageCircle, PanelsTopLeft, ThumbsUp, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { notices } from '../forum-notices.js';
import { checklist, entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import { PublicAuthor } from './PublicAuthor.jsx';
import { postPhoto } from './post-media.js';
import './home.css';

const tools = [
  { label: '新生清单', icon: ListChecks, panel: { type: 'checklist' } },
  { label: '系统分工表', icon: PanelsTopLeft, panel: { type: 'systems' } },
  { label: '查课表', icon: CalendarDays, panel: { type: 'entity', id: 'timetable' } },
  { label: '找教室', icon: MapPin, panel: { type: 'entity', id: 'classroom' } },
  { label: '教师速查', icon: GraduationCap, category: 'faculty' },
];
const modes = [
  { id: 'recommended', label: '推荐' },
  { id: 'latest', label: '最新提问' },
  { id: 'pending', label: '待解答' },
  { id: 'experience', label: '避坑经验' },
];
const campuses = ['', '工业园区', '太仓'];
const checklistTotal = checklist.reduce((total, stage) => total + stage.guideIds.length, 0);
const tagNames = {
  lmo: 'LMO', coursework: '交作业', timetable: '查课表', classroom: '找教室', wifi: '校园网',
  account: '校园账号', card: '校园卡', 'student-services': '一站式', 'academic-integrity': 'AI 与引用',
  'class-change-buffer': '跨校区赶课', library: '图书馆',
};
const timing = notices.flatMap(notice => [Date.parse(notice.visibleFrom), Date.parse(notice.visibleUntil)]);

function Toolbox({ count, onOpen, onLibrary }) {
  return (
    <section className="home-toolbox" aria-label="新生常用工具">
      <ul>
        {tools.map(({ label, icon, panel, category }) => (
          <li key={label}>
            <button type="button" className="home-tool" onClick={() => category ? onLibrary(category) : onOpen(panel)}>
              <span className="home-tool-icon"><Icon as={icon} size={20} /></span>
              <span>{label}</span>
              {panel?.type === 'checklist' ? <span className="home-tool-progress" aria-label={`完成 ${count} 项，共 ${checklistTotal} 项`}>{count}/{checklistTotal}</span> : <Icon as={ArrowRight} size={14} className="home-tool-arrow" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ActionNotices({ onOpen }) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const future = timing.filter(boundary => boundary > now);
    if (!future.length) return undefined;

    const delay = Math.min(Math.min(...future) - Date.now() + 50, 86_400_000);
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(delay, 0));
    return () => window.clearTimeout(timer);
  }, [now]);

  const active = notices.filter(notice => (
    Date.parse(notice.visibleFrom) <= now && now < Date.parse(notice.visibleUntil) && entityById.has(notice.postId)
  )).sort((first, second) => first.date.localeCompare(second.date)).slice(0, 2);
  if (!active.length) return null;

  return (
    <section className="home-notices" aria-label="近期行动及截止提醒">
      {active.map(notice => (
        <button key={notice.postId} type="button" className="home-notice" onClick={() => onOpen({ type: 'entity', id: notice.postId })}>
          <Icon as={CircleAlert} size={18} />
          <span className="home-notice-title"><strong>{notice.title}</strong><span>{notice.audience}</span></span>
          <time dateTime={notice.date}>建议 {notice.labelDate}核对</time>
          <Icon as={ChevronRight} size={15} />
        </button>
      ))}
    </section>
  );
}

function postStatus(feed) {
  if (feed.bestAnswer || feed.bestReplyId || feed.status === 'resolved') return { label: '已解决', className: 'feed-state--solved' };
  if (feed.kind === 'question') return { label: '待解答', className: '' };
  if (feed.kind === 'correction') return { label: '词条纠错', className: '' };
  return { label: feed.kind === 'warning' ? '避坑经验' : '经验分享', className: '' };
}

function FeedRow({ feed, store, onOpen, requireAction }) {
  const marked = store.helpfulIds.includes(feed.id);
  const status = postStatus(feed);
  const date = feed.date || feed.createdAt?.slice(0, 10);
  const photo = postPhoto(feed);
  const openPost = () => onOpen({ type: 'feed', id: feed.id });

  return (
    <article className="feed-row">
      {feed.archived && <p className="feed-archive"><Icon as={CircleAlert} size={14} /><span>{feed.anonymous ? '往届帖' : `${feed.year} 级往届帖`} · {feed.archiveNotice || '流程与截止日期请以本学年通知为准。'}</span></p>}
      <div className="feed-row-top">
        <div className="feed-author">
          <span className="feed-avatar"><Icon as={UserRound} size={14} /></span>
          <PublicAuthor author={feed.author} anonymous={feed.anonymous} />
        </div>
        <span className="feed-meta">{!feed.anonymous && <span>{feed.campus}</span>}{date && <time dateTime={date}>{date.replaceAll('-', '.')}</time>}</span>
        <span className={`feed-state ${status.className}`}>{status.label}</span>
      </div>
      <button type="button" className="feed-story" onClick={openPost}>
        <span className="feed-story-text"><strong>{feed.title}</strong>{feed.summary && <span>{feed.summary}</span>}</span>
        {photo && <img className="feed-photo" src={photo} alt="" loading="lazy" />}
        <Icon as={ChevronRight} size={16} />
      </button>
      <div className="feed-row-footer">
        <div className="feed-tags" aria-label="关联词条">
          {feed.entityIds.map(id => {
            const entity = entityById.get(id);
            if (!entity) return null;

            return <button type="button" key={id} title={entity.title} onClick={() => onOpen({ type: 'entity', id })}>#{tagNames[id] || entity.code || entity.title}</button>;
          })}
        </div>
        <div className="feed-actions">
          <button type="button" aria-pressed={marked} aria-label={marked ? '取消有用标记' : '标记有用'} onClick={() => requireAction('helpful', () => store.toggleHelpful(feed.id))}>
            <Icon as={ThumbsUp} size={14} /><span>{store.getVoteCount('post', feed.id)}</span>
          </button>
          <button type="button" aria-label={`查看 ${feed.replies.length} 条评论`} onClick={openPost}>
            <Icon as={MessageCircle} size={14} /><span>{feed.replies.length}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function FeedList({ feeds, store, onOpen, requireAction, emptyText = '当前筛选下没有动态。试试其他视角或校区。' }) {
  if (!feeds.length) return <p className="feed-empty" role="status">{emptyText}</p>;

  return <ul className="feed-list">{feeds.map(feed => <li key={feed.id}><FeedRow feed={feed} store={store} onOpen={onOpen} requireAction={requireAction} /></li>)}</ul>;
}

function FeedSection({ store, onOpen, requireAction }) {
  const [mode, setMode] = useState('recommended');
  const [campus, setCampus] = useState('');
  const feeds = useMemo(() => store.data.feeds.filter(feed => {
    if (campus && feed.campus !== campus && feed.campus !== '通用') return false;
    if (mode === 'latest') return feed.kind === 'question';
    if (mode === 'pending') return feed.kind === 'question' && feed.status !== 'resolved' && !feed.bestReplyId;
    if (mode === 'experience') return feed.kind === 'experience' || feed.kind === 'warning';
    return true;
  }).sort((first, second) => {
    const archiveOrder = Number(Boolean(first.archived)) - Number(Boolean(second.archived));
    if (archiveOrder) return archiveOrder;
    if (mode === 'recommended') {
      const rank = feed => (feed.votes ?? 0) + (feed.status === 'resolved' ? 7 : 0);
      const recommendation = rank(second) - rank(first);
      if (recommendation) return recommendation;
    }
    return (second.createdAt || second.date || '').localeCompare(first.createdAt || first.date || '');
  }), [mode, campus, store.data.feeds]);

  return (
    <section className="home-feed" aria-labelledby="home-feed-heading">
      <div className="home-feed-heading"><h2 id="home-feed-heading">社区动态</h2></div>
      <div className="panel home-feed-panel">
        <div className="home-feed-controls">
          <div className="home-feed-modes" role="group" aria-label="动态视角">
            {modes.map(view => <button key={view.id} type="button" aria-pressed={mode === view.id} onClick={() => setMode(view.id)}>{view.label}</button>)}
          </div>
          <div className="home-campus-control">
            <select value={campus} aria-label="筛选校区" onChange={event => setCampus(event.target.value)}>
              {campuses.map(value => <option value={value} key={value}>{value || '全部'}</option>)}
            </select>
            <Icon as={ChevronDown} size={13} />
          </div>
        </div>
        <FeedList feeds={feeds} store={store} onOpen={onOpen} requireAction={requireAction} />
      </div>
    </section>
  );
}

export function HomePage({ store, onOpen, onLibrary, requireAction }) {
  return (
    <>
      <div className="page-intro home-intro">
        <h1>西浦社区</h1>
        <p>查办事流程、找教室，看看其他同学怎么解决。</p>
      </div>
      <Toolbox count={store.checkedIds.length} onOpen={onOpen} onLibrary={onLibrary} />
      <ActionNotices onOpen={onOpen} />
      <FeedSection store={store} onOpen={onOpen} requireAction={requireAction} />
    </>
  );
}
