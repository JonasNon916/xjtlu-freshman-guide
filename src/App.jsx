import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { CampusMap } from './CampusMap.jsx';
import { mapHref, mapSelectionFromHash } from './campus-search.js';
import { BottomNav, Brand, Checklist, entityTag, HomeFeed, Library, SearchInput, SideNav } from './CommunityShell.jsx';
import { EntityDetail, Profile, PublishEditor } from './EntityViews.jsx';
import { LocalEntityEditor } from './LocalEntityEditor.jsx';
import { entities, entityById, placeEntityId } from './entity-data.js';
import { canEdit, useCommunityStore } from './community-store.js';
import { Panel, PostDetail, SystemsPanel } from './forum-panels.jsx';
import campusPhoto from './assets/campus.jpg';

const baseHrefs = { home: '#home', library: '#library', map: '#campus', profile: '#profile' };
const overlayMarker = 'xjtluEntityDocument';

function routeFromHash(hash = location.hash) {
  const detail = hash.match(/^#(entity|guide|post)-([a-z0-9-]+)$/i);
  if (detail) return { panel: { type: detail[1] === 'post' ? 'post' : 'entity', id: detail[2] } };
  if (hash.startsWith('#campus') || hash === '#map') return { tab: 'map', selection: mapSelectionFromHash(hash) };
  if (hash === '#profile') return { tab: 'profile' };
  if (['#library', '#guides', '#official'].includes(hash)) return { tab: 'library' };
  return { tab: 'home' };
}

function Identity({ role, onChange }) {
  return <div className="identity-panel">
    <p className="detail-note detail-note--neutral">身份认证为本机模拟。这里不会发送验证邮件，也不会验证真实的西浦邮箱。</p>
    <button className="button button--primary" type="button" onClick={() => onChange('student')}>启用模拟西浦邮箱认证</button>
    <button className="button button--secondary" type="button" onClick={() => onChange('moderator')}>切换为模拟版主</button>
    {role !== 'guest' && <button className="button button--ghost" type="button" onClick={() => onChange('guest')}>退出模拟身份</button>}
  </div>;
}

function ConfirmAction({ children, onCancel, onConfirm, label }) {
  return <div className="confirm-panel"><p>{children}</p><div><button type="button" className="button button--secondary" onClick={onCancel}>取消</button><button type="button" className="button button--primary" onClick={onConfirm}>{label}</button></div></div>;
}

function PostEntityLinks({ post, onOpenEntity, catalog }) {
  return <div className="feed-tags detail-entity-links" aria-label="关联词条">{post.entityIds.map(id => {
    const entity = catalog.get(id);
    return entity ? <button key={id} type="button" onClick={event => onOpenEntity(id, event.currentTarget)}>#{entityTag(entity)}</button> : null;
  })}</div>;
}

export function App() {
  const store = useCommunityStore();
  const catalog = store.entityById ?? entityById;
  const catalogItems = store.entities ?? entities;
  const [initial] = useState(routeFromHash);
  const [tab, setTab] = useState(initial.tab ?? (initial.panel?.type === 'entity' ? 'library' : 'home'));
  const [selection, setSelection] = useState(initial.selection ?? {});
  const [panel, setPanel] = useState(initial.panel ?? null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(location.hash === '#official' ? 'system' : '');
  const [feedback, setFeedback] = useState('');
  const searchRef = useRef(null);
  const triggerRef = useRef(null);
  const returnPanel = useRef(null);
  const closing = useRef(false);
  const feedbackTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(feedbackTimer.current), []);

  useEffect(() => {
    function syncNavigation() {
      closing.current = false;
      const route = routeFromHash();
      if (route.panel) {
        setPanel(current => current?.type === route.panel.type && current.id === route.panel.id ? current : route.panel);
      } else {
        setTab(route.tab);
        if (route.selection) setSelection(route.selection);
        const restore = returnPanel.current;
        returnPanel.current = null;
        setPanel(current => ['entity', 'post', 'remove-post', 'remove-entity'].includes(current?.type) ? restore : current);
      }
    }
    window.addEventListener('popstate', syncNavigation);
    window.addEventListener('hashchange', syncNavigation);
    return () => { window.removeEventListener('popstate', syncNavigation); window.removeEventListener('hashchange', syncNavigation); };
  }, []);

  useEffect(() => {
    function focusSearch(event) {
      if (panel || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea, select, [contenteditable=true]')) return;
      event.preventDefault(); searchRef.current?.focus();
    }
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, [panel]);

  function announce(message) {
    window.clearTimeout(feedbackTimer.current);
    setFeedback(message);
    feedbackTimer.current = window.setTimeout(() => setFeedback(''), 2800);
  }

  function selectTab(next, mapSelection, preserveQuery = false) {
    if (!preserveQuery) { setQuery(''); setCategory(''); }
    if (mapSelection) setSelection(mapSelection);
    const hash = next === 'map' ? mapHref(mapSelection ?? selection) : baseHrefs[next];
    if (location.hash !== hash) history.pushState(null, '', hash);
    setTab(next);
    if (panel) setPanel(null);
    returnPanel.current = null;
    if (!preserveQuery) window.scrollTo(0, 0);
  }

  function updateQuery(value) {
    setQuery(value);
    if (tab !== 'library' && value.trim()) selectTab('library', undefined, true);
  }

  function updateSelection(value) {
    setSelection(value);
    history.replaceState(null, '', mapHref(value));
  }

  function show(type, trigger, props = {}) {
    if (!panel) triggerRef.current = trigger;
    setPanel({ type, ...props });
  }

  function openDocument(type, id, trigger, section = null) {
    if (!panel) triggerRef.current = trigger;
    if (panel?.type === 'checklist' || panel?.type === 'calendar') returnPanel.current = panel;
    const hash = `#${type}-${id}`;
    if (location.hash !== hash) history.pushState({ [overlayMarker]: performance.timeOrigin }, '', hash);
    setPanel({ type, id, section });
  }

  function openEntity(id, trigger) {
    const entityId = typeof id === 'string' ? id : id?.id;
    if (catalog.has(entityId)) openDocument('entity', entityId, trigger);
  }

  function openPost(post, trigger, section) {
    const id = typeof post === 'string' ? post : post?.id;
    if (id) openDocument('post', id, trigger, section);
  }

  function dismissDocument() {
    if (closing.current) return;
    if (history.state?.[overlayMarker] === performance.timeOrigin) {
      closing.current = true;
      history.back();
      return;
    }
    history.replaceState(null, '', tab === 'map' ? mapHref(selection) : baseHrefs[tab]);
    const next = returnPanel.current;
    returnPanel.current = null;
    setPanel(next);
  }

  function closePanel() {
    if (panel?.type === 'entity' || panel?.type === 'post') dismissDocument();
    else setPanel(panel?.back ?? null);
  }

  function restoreFocus(event) {
    event.preventDefault();
    const trigger = triggerRef.current;
    triggerRef.current = null;
    requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else document.getElementById('workspace-content')?.focus({ preventScroll: true });
    });
  }

  function identify(trigger) { show('identity', trigger, { back: panel }); }

  function publish(entityId, trigger) {
    const editor = { type: 'publish', initialIds: entityId ? [entityId] : [], back: panel };
    if (store.role === 'guest') show('identity', trigger, { back: panel, next: editor });
    else show('publish', trigger, editor);
  }

  function vote(post, trigger) {
    if (store.role === 'guest') identify(trigger);
    else store.toggleVote(post.id);
  }

  async function share(post, trigger) {
    const url = new URL(`#post-${post.id}`, location.href).href;
    try {
      if (typeof navigator.share === 'function') await navigator.share({ title: post.title, url });
      else { await navigator.clipboard.writeText(url); announce('动态链接已复制'); }
    } catch (error) {
      if (error.name !== 'AbortError') show('share', trigger, { url });
    }
  }

  function tool(id, trigger) {
    if (['checklist', 'systems', 'calendar'].includes(id)) show(id, trigger);
    else openEntity(id, trigger);
  }

  const entity = panel?.type === 'entity' ? catalog.get(panel.id) : null;
  const post = panel?.type === 'post' ? store.posts.find(item => item.id === panel.id) : null;
  const mapEntity = value => catalog.get(value?.roomId) ?? catalog.get(placeEntityId(value));
  const customPlaces = catalogItems.filter(item => item.local && item.map);
  const canMaintain = store.role === 'moderator';
  const profileCallbacks = {
    onOpenEntity: openEntity, onOpenPost: openPost, onIdentify: identify,
    onChecklist: trigger => tool('checklist', trigger), onReset: trigger => show('reset', trigger),
  };
  let modalTitle = '', modalDescription = '', modal = null, variant = 'drawer';

  if (panel?.type === 'entity') {
    modalTitle = entity ? '词条详情' : '找不到这个词条';
    modalDescription = '西浦新生资料库';
    modal = entity ? <>
      {canMaintain && entity.local && <div className="post-management"><button className="button button--ghost" type="button" onClick={() => setPanel({ type: 'edit-entity', entity, back: panel })}>编辑{entity.map ? '点位' : '词条'}</button><button className="button button--ghost" type="button" onClick={() => setPanel({ type: 'remove-entity', entity, back: panel })}>删除{entity.map ? '点位' : '词条'}</button></div>}
      <EntityDetail key={entity.id} entity={entity} store={store} onMap={value => selectTab('map', value)} onOpenPost={openPost} onPublish={publish} onIdentify={identify} />
    </> : <p>请回到资料库搜索这个名称。</p>;
  } else if (panel?.type === 'post') {
    modalTitle = post?.title ?? '找不到这条动态';
    modalDescription = '校园动态';
    modal = post ? <>
      <PostEntityLinks post={post} onOpenEntity={openEntity} catalog={catalog} />
      {post.media === 'campus' && <figure className="detail-media"><img src={campusPhoto} alt="西浦中心楼外观" width="1280" height="960" /><figcaption>校园照片 · <a href="https://commons.wikimedia.org/wiki/File:Central_Building_of_XJTLU.jpg" target="_blank" rel="noreferrer">SCJiang</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></figcaption></figure>}
      {canEdit(post.author, store.role) && <div className="post-management"><button className="button button--ghost" type="button" onClick={() => setPanel({ type: 'publish', draft: post, editingId: post.id, back: panel })}>编辑动态</button><button className="button button--ghost" type="button" onClick={() => setPanel({ type: 'remove-post', id: post.id, back: panel })}>删除动态</button></div>}
      <PostDetail key={post.id} post={post} role={store.role} onReply={text => store.addReply(post.id, text)} onVote={id => store.toggleVote(post.id, id)} onBest={id => store.toggleBest(post.id, id)} hasVote={id => store.hasVote(post.id, id)} onAskIdentity={identify} />
    </> : <p>这条动态可能已经删除，或仅保存在另一浏览器。</p>;
  } else if (panel?.type === 'publish') {
    modalTitle = panel.editingId ? '编辑动态' : '发布动态';
    modalDescription = '选择关联词条后，即可先查看现有答案。';
    modal = <PublishEditor key={panel.editingId || panel.initialIds?.join(',') || 'new'} entities={catalogItems} catalog={catalog} searchCatalog={store.searchEntities} initialIds={panel.initialIds ?? []} initialTitle={panel.initialTitle} draft={panel.draft} onCancel={closePanel} onSubmit={fields => {
      const saved = store.addPost(fields, panel.editingId);
      if (saved) { announce(panel.editingId ? '动态已更新' : '动态已发布'); openPost(saved); }
      return saved;
    }} />;
  } else if (panel?.type === 'checklist') {
    modalTitle = '新生清单'; modalDescription = '按阶段查看和勾选待办。';
    modal = <Checklist checked={store.checked} onToggle={store.toggleCheck} onOpenEntity={openEntity} />;
  } else if (panel?.type === 'systems') {
    modalTitle = '办事速查'; modalDescription = '先找到要办的事，再进入对应系统。';
    modal = <SystemsPanel />;
  } else if (panel?.type === 'calendar') {
    modalTitle = '校历与课表'; modalDescription = '校历看教学周，个人课表看具体上课时间和教室。';
    modal = <div className="calendar-tools"><button type="button" className="button button--primary" onClick={event => openEntity('timetable', event.currentTarget)}>个人课表速查</button><button type="button" className="button button--secondary" onClick={event => openEntity('exam-timetable-2026', event.currentTarget)}>期末考试安排</button><a className="source-link" href="https://www.xjtlu.edu.cn/zh/current-students" target="_blank" rel="noreferrer">在学校服务页查看「教学日历」</a></div>;
  } else if (panel?.type === 'identity') {
    variant = 'modal'; modalTitle = '演示身份';
    modal = <Identity role={store.role} onChange={role => { store.setRole(role); setPanel((role !== 'guest' ? panel.next : null) ?? panel.back ?? null); }} />;
  } else if (panel?.type === 'share') {
    variant = 'modal'; modalTitle = '分享动态';
    modal = <label className="form-field">复制直达链接<input type="url" readOnly value={panel.url} onFocus={event => event.currentTarget.select()} /></label>;
  } else if (panel?.type === 'remove-post') {
    variant = 'modal'; modalTitle = '删除这条动态？';
    modal = <ConfirmAction onCancel={closePanel} label="确认删除" onConfirm={() => { store.removePost(panel.id); dismissDocument(); announce('动态已删除'); }}>动态及其讨论将从本浏览器的社区中移除。</ConfirmAction>;
  } else if (panel?.type === 'edit-entity') {
    const point = Boolean(panel.entity?.map || panel.position);
    modalTitle = `${panel.entity ? '编辑' : '补充'}本机${point ? '点位' : '词条'}`;
    modal = <LocalEntityEditor entity={panel.entity} location={panel.position} onCancel={closePanel} onSave={fields => {
      const saved = store.addEntity(fields, panel.entity?.id);
      if (saved) {
        if (tab === 'map' && saved.map && !panel.entity) updateSelection(saved.map);
        openDocument('entity', saved.id);
        announce(point ? '点位已保存' : '词条已保存');
      }
      return saved;
    }} />;
  } else if (panel?.type === 'remove-entity') {
    variant = 'modal'; modalTitle = '删除本机资料？';
    modal = <ConfirmAction onCancel={closePanel} label="确认删除" onConfirm={() => { if (store.removeEntity(panel.entity.id)) { dismissDocument(); announce('本机资料已删除'); } }}>这份本机补充及其短评将被移除。</ConfirmAction>;
  } else if (panel?.type === 'reset') {
    variant = 'modal'; modalTitle = '重置演示数据？';
    modal = <ConfirmAction onCancel={closePanel} label="确认重置" onConfirm={() => { store.reset(); setPanel(null); announce('演示数据已重置'); }}>将清除本浏览器里新增的动态、评价、收藏、清单进度与模拟身份。</ConfirmAction>;
  }

  return <>
    <a href="#workspace-content" className="skip-link" onClick={event => {
      event.preventDefault();
      document.getElementById('workspace-content')?.focus();
    }}>跳到主要内容</a>
    <div className="community-shell">
      <SideNav tab={tab} onChange={selectTab} />
      <div className="surface-main">
        <header className="workspace-bar">
          <div className="mobile-brand"><Brand onHome={() => selectTab('home')} /></div>
          <SearchInput inputRef={searchRef} query={query} onChange={updateQuery} />
          <button type="button" className="button button--primary publish-button" onClick={event => publish(null, event.currentTarget)}><Plus size={17} strokeWidth={1.5} aria-hidden="true" />发布</button>
        </header>
        <main id="workspace-content" className="workspace-content" tabIndex={-1}>
          {!store.storageAvailable && <p className="detail-note detail-note--warning" role="status">浏览器未能保存本次改动，刷新可能恢复演示数据。</p>}
          {tab === 'home' && <HomeFeed store={store} onTool={tool} onOpenEntity={openEntity} onOpenPost={openPost} onVote={vote} onShare={share} onCatalog={() => selectTab('library')} />}
          {tab === 'library' && <Library query={query.trim()} category={category} setCategory={setCategory} store={store} onOpenEntity={openEntity} onAddEntity={canMaintain ? trigger => show('edit-entity', trigger) : null} />}
          {tab === 'map' && <CampusMap selection={selection} onSelection={updateSelection} getEntity={mapEntity} customPlaces={customPlaces} onOpenEntity={(value, trigger) => openEntity(mapEntity(value)?.id, trigger)} onAddPoint={canMaintain ? (position, trigger) => show('edit-entity', trigger, { position }) : null} />}
          {tab === 'profile' && <Profile store={store} {...profileCallbacks} />}
        </main>
      </div>
    </div>
    <BottomNav tab={tab} onChange={selectTab} />
    <p className="community-toast" role="status" hidden={!feedback}>{feedback}</p>
    <Panel open={Boolean(panel)} title={modalTitle} description={modalDescription} onClose={closePanel} onCloseAutoFocus={restoreFocus} variant={variant} focusReplies={panel?.section === 'replies'}>{modal}</Panel>
  </>;
}
