import { useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Bookmark, CalendarDays, ChevronRight, ClipboardList, House, LibraryBig, Map, MessageSquare, Search, Share2, ThumbsUp, UserRound, Wifi } from 'lucide-react';
import { categories, entities, entityById, searchEntities } from './entity-data.js';
import { notices } from './forum-notices.js';
import { stages } from './guide-data.js';
import campusPhoto from './assets/campus.jpg';

const navItems = [
  ['home', '首页', House], ['library', '资料库', LibraryBig], ['map', '地图', Map], ['profile', '我的', UserRound],
];
const browseModes = [['recommended', '推荐'], ['latest', '最新动态'], ['questions', '求助问答']];
const categoryTypes = { system: '官方系统', process: '办事流程', building: '教学楼宇', faculty: '教师示例', life: '生活后勤' };
const spotlightIds = ['timetable', 'registration', 'card', 'wifi', 'coursework'];
const guideTags = { timetable: '课表', registration: '学籍注册', card: '校园卡', wifi: '校园网', coursework: '交作业', classroom: '找教室', repair: '宿舍报修', account: '激活账号', library: '图书馆', attendance: '请假', modules: '选课', 'move-in': '宿舍入住', help: '学生服务' };
export const checklistIds = [...new Set(stages.flatMap(stage => stage.guideIds))];
export const entityTag = entity => entity.code || guideTags[entity.id] || entity.title;

export function Brand({ onHome }) {
  return <a className="app-brand" href="#home" onClick={event => { event.preventDefault(); onHome(); }}>
    <span className="app-symbol" aria-hidden="true"><BookOpen size={18} strokeWidth={1.5} /></span><span><strong>XIPUGW</strong><small>学生共建</small></span>
  </a>;
}

function NavItems({ tab, onChange }) {
  return navItems.map(([id, label, Icon]) => <button className="app-nav-item" type="button" key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => onChange(id)}><Icon size={20} strokeWidth={1.5} aria-hidden="true" /><span>{label}</span></button>);
}

export function SideNav({ tab, onChange }) {
  return <aside className="side-nav"><Brand onHome={() => onChange('home')} /><nav aria-label="桌面主导航"><NavItems tab={tab} onChange={onChange} /></nav></aside>;
}

export function BottomNav({ tab, onChange }) {
  return <nav className="bottom-nav" aria-label="手机主导航"><NavItems tab={tab} onChange={onChange} /></nav>;
}

export function SearchInput({ inputRef, query, onChange, id = 'entity-search', placeholder = '搜系统、楼宇、教师或办事流程' }) {
  return <label className="global-search" htmlFor={id}>
    <Search size={17} strokeWidth={1.5} aria-hidden="true" />
    <span className="sr-only">搜索资料库</span>
    <input id={id} ref={inputRef} aria-keyshortcuts="/" type="search" placeholder={placeholder} value={query} maxLength={100} autoComplete="off" onChange={event => onChange(event.target.value)} />
    {!query && <kbd aria-hidden="true">/</kbd>}
  </label>;
}

export function Tools({ checked, onTool }) {
  const count = checklistIds.filter(id => checked.has(id)).length;
  const buttons = [
    ['checklist', '新生清单', ClipboardList], ['systems', '办事速查', BookOpen],
    ['calendar', '校历/课表', CalendarDays], ['wifi', '校园网指南', Wifi],
  ];
  return (
    <section className="tool-grid" aria-label="常用工具">
      {buttons.map(([id, label, Icon]) => <button key={id} type="button" className="tool-item" onClick={event => onTool(id, event.currentTarget)}>
        <span className="tool-icon"><Icon size={22} strokeWidth={1.5} aria-hidden="true" /></span><strong>{label}</strong>
        {id === 'checklist' && <span className="tool-progress"><progress value={count} max={checklistIds.length} aria-label="全部新生任务进度" /><span className="mono">{count}/{checklistIds.length}</span></span>}
      </button>)}
    </section>
  );
}

export function ActionNotice({ onOpenEntity }) {
  const now = Date.now();
  const item = notices.find(notice => now >= Date.parse(notice.visibleFrom) && now < Date.parse(notice.visibleUntil) && entityById.has(notice.postId));
  if (!item) return null;
  return <button className="action-notice" type="button" onClick={event => onOpenEntity(item.postId, event.currentTarget)}>
    <span className="notice-dot" aria-hidden="true" /><strong>{item.title}</strong><span className="notice-audience">{item.audience}</span><time className="mono" dateTime={item.date}>{item.labelDate}</time><ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" />
  </button>;
}

const feedKind = { question: '求助', experience: '经验', warning: '避坑', correction: '纠错' };

export function FeedCard({ post, onOpenEntity, onOpenPost, onVote, onShare, voted, catalog = entityById }) {
  const authorInitial = Array.from(post.author.label.replace(/^\d+\s*级\s*/u, ''))[0] ?? '生';
  const associated = post.entityIds.map(id => catalog.get(id)).filter(Boolean);
  const postCaption = post.kind === 'question' && post.bestReplyId ? '已解决' : feedKind[post.kind];
  return (
    <article className="feed-card" data-feed-post={post.id} aria-label={post.title}>
      <div className="feed-author-row">
        <span className="avatar" aria-hidden="true">{authorInitial}</span>
        <div className="feed-author"><strong>{post.author.label}</strong><time className="mono" dateTime={post.date}>{post.date}</time></div>
        <span className={`feed-kind${post.bestReplyId ? ' feed-kind--resolved' : ''}`}>{postCaption}</span>
      </div>
      <div className="feed-story">
        <div className="feed-story-copy">
          <a className="feed-title" href={`#post-${post.id}`} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onOpenPost(post, event.currentTarget); }}><h3>{post.title}</h3></a>
          <p>{post.summary}</p>
        </div>
        {post.media === 'campus' && <button type="button" className="feed-photo" aria-label={`查看动态：${post.title}`} onClick={event => onOpenPost(post, event.currentTarget)}><img src={campusPhoto} alt="西浦中心楼外观" width="1280" height="960" loading="lazy" /></button>}
      </div>
      <div className="feed-tags" aria-label="关联词条">
        {associated.map(entity => <button type="button" key={entity.id} onClick={event => onOpenEntity(entity.id, event.currentTarget)}>#{entityTag(entity)}</button>)}
      </div>
      <div className="feed-actions">
        <button type="button" aria-pressed={voted} aria-label={`${voted ? '取消有用' : '标记有用'}：${post.title}`} onClick={event => onVote(post, event.currentTarget)}><ThumbsUp size={17} strokeWidth={1.5} aria-hidden="true" /><span className="mono">{post.votes}</span><span>有用</span></button>
        <button type="button" aria-label={`查看回复：${post.title}`} onClick={event => onOpenPost(post, event.currentTarget, 'replies')}><MessageSquare size={17} strokeWidth={1.5} aria-hidden="true" /><span className="mono">{post.replies.length}</span><span>回复</span></button>
        <button type="button" aria-label={`分享：${post.title}`} onClick={event => onShare(post, event.currentTarget)}><Share2 size={16} strokeWidth={1.5} aria-hidden="true" /><span>分享</span></button>
      </div>
    </article>
  );
}

export function HomeFeed({ store, onTool, onOpenEntity, onOpenPost, onVote, onShare, onCatalog }) {
  const [mode, setMode] = useState('recommended');
  const results = useMemo(() => {
    const recent = (a, b) => (b.createdAt || b.date || '').localeCompare(a.createdAt || a.date || '');
    if (mode === 'latest') return [...store.posts].sort(recent);
    if (mode === 'questions') return store.posts.filter(post => post.kind === 'question').sort((a, b) => Number(Boolean(a.bestReplyId)) - Number(Boolean(b.bestReplyId)) || recent(a, b));
    const score = post => post.entityIds.filter(id => store.favorites.has(id)).length * 20 + Math.min(post.votes, 15) + Math.min(post.replies.length, 4) * 2;
    return [...store.posts].sort((a, b) => score(b) - score(a) || recent(a, b));
  }, [mode, store.posts, store.favorites]);

  return <>
    <header className="view-title"><h1>西浦社区</h1><p>找办事入口、读经验，也可以围绕词条问同学。</p></header>
    <Tools checked={store.checked} onTool={onTool} />
    <div className="home-layout">
      <section className="home-feed" aria-label="校园动态">
        <ActionNotice onOpenEntity={onOpenEntity} />
        <div className="community-tabs feed-tabs" role="group" aria-label="动态视角">{browseModes.map(([id, label]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}</div>
        <div className="feed-list">
          {results.length ? results.map(post => <FeedCard key={post.id} post={post} voted={store.hasVote(post.id)} catalog={store.entityById} onOpenEntity={onOpenEntity} onOpenPost={onOpenPost} onVote={onVote} onShare={onShare} />) : <p className="mobile-empty">暂无求助动态。打开词条后可以发起提问。</p>}
        </div>
      </section>
      <aside className="home-reference" aria-labelledby="home-reference-title">
        <div className="reference-heading"><h2 id="home-reference-title">常用流程</h2><button type="button" onClick={onCatalog}>全部资料 <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" /></button></div>
        <ol>{spotlightIds.map(id => entityById.get(id)).filter(Boolean).map((entity, index) => <li key={entity.id}><button type="button" onClick={event => onOpenEntity(entity.id, event.currentTarget)}><span className="mono">{String(index + 1).padStart(2, '0')}</span>{entity.title}</button></li>)}</ol>
      </aside>
    </div>
    <footer className="community-footer">学生共建演示 · 社区动态与评价为示例或本浏览器保存。<br />校园照片：<a href="https://commons.wikimedia.org/wiki/File:Central_Building_of_XJTLU.jpg" target="_blank" rel="noreferrer">SCJiang</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></footer>
  </>;
}

function EntityRow({ entity, onOpenEntity, saved }) {
  return <li>
    <a className="catalog-row" data-entity-id={entity.id} href={`#entity-${entity.id}`} onClick={event => { if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return; event.preventDefault(); onOpenEntity(entity.id, event.currentTarget); }}>
      <div><div className="catalog-meta"><span>{categoryTypes[entity.category]}</span>{entity.demo && <span>演示</span>}{entity.code && <span className="mono">{entity.code}</span>}{saved && <Bookmark size={14} strokeWidth={1.5} aria-label="已收藏" />}</div>
        <h3>{entity.title}</h3><p>{entity.summary}</p></div><ChevronRight size={17} strokeWidth={1.5} aria-hidden="true" />
    </a>
  </li>;
}

export function Library({ query, category, setCategory, store, onOpenEntity, onAddEntity }) {
  const [limit, setLimit] = useState(24);
  function pickCategory(id) { setCategory(id); setLimit(24); }
  const results = query ? (store.searchEntities ?? searchEntities)(query, { category }) : (store.entities ?? entities).filter(entity => (!category || category === entity.category) && !entity.map?.floorId);
  return <section className="library" aria-labelledby="library-title">
    <header className="view-title catalog-title"><div><h1 id="library-title">资料库</h1><p>系统、办事、楼宇和教师示例的统一入口。</p></div>{onAddEntity && <button type="button" className="button button--secondary" onClick={event => onAddEntity(event.currentTarget)}>添加本机词条</button>}</header>
    <div className="community-tabs library-tabs" role="group" aria-label="资料分类">
      {[{ id: '', label: '全部' }, ...categories].map(item => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => pickCategory(item.id)}>{item.label}</button>)}
    </div>
    {!query && !category && <section className="library-popular" aria-label="常用流程榜单"><h2>常用流程</h2><div>{spotlightIds.map(id => entityById.get(id)).filter(Boolean).map((entity, index) => <button type="button" key={entity.id} onClick={event => onOpenEntity(entity.id, event.currentTarget)}><span className="mono">{String(index + 1).padStart(2, '0')}</span><strong>{entity.title}</strong></button>)}</div></section>}
    <div className="catalog-heading"><h2>{query ? '搜索结果' : '浏览词条'}</h2><span role="status"><span className="mono">{results.length}</span> 条</span></div>
    {results.length ? <ul className="catalog-list">{results.slice(0, limit).map(entity => <EntityRow key={entity.id} entity={entity} onOpenEntity={onOpenEntity} saved={store.favorites.has(entity.id)} />)}</ul> : <div className="mobile-empty"><h3>没有找到相关词条</h3><p>试试「校园卡」、<span className="mono">FB</span> 或教师姓名，也可以切换到全部资料。</p>{category && <button type="button" className="button button--secondary" onClick={() => pickCategory('')}>查看全部资料</button>}</div>}
    {results.length > limit && <button className="button button--secondary catalog-more" type="button" onClick={() => setLimit(current => current + 24)}>继续浏览</button>}
  </section>;
}

export function Checklist({ checked, onToggle, onOpenEntity }) {
  const [stageId, setStageId] = useState(stages[0].id);
  const stage = stages.find(item => item.id === stageId);
  const finished = stage.guideIds.filter(id => checked.has(id)).length;
  return <section className="community-checklist">
    <div className="community-tabs" role="group" aria-label="入学阶段">{stages.map(item => <button key={item.id} type="button" aria-pressed={stage.id === item.id} onClick={() => setStageId(item.id)}>{item.label}</button>)}</div>
    <div className="checklist-meter"><p role="status">{stage.description} <span className="mono">{finished}/{stage.guideIds.length}</span></p><progress value={finished} max={stage.guideIds.length} aria-label={`${stage.label}进度`} /></div>
    <ul>{stage.guideIds.map(id => <li key={id}><label><input type="checkbox" checked={checked.has(id)} onChange={() => onToggle(id)} />{entityById.get(id)?.title ?? id}</label><button className="button button--ghost" type="button" onClick={event => onOpenEntity(id, event.currentTarget)}>查看</button></li>)}</ul>
  </section>;
}
