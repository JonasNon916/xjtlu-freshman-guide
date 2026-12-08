import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { mapHref, mapSelectionFromHash } from '../campus-search.js';
import { levels } from './account.js';
import { AccessDialog } from './Authentication.jsx';
import { HomePage } from './Home.jsx';
import { LibraryPage } from './Library.jsx';
import { getMapSelection, resolveMapLocation } from './map/locations.js';
import { BottomNav, SideNav, TopBar } from './Navigation.jsx';
import { PassportPage } from './Passport.jsx';
import { FoundationDialog } from './Panels.jsx';
import { SearchPage, searchSections } from './Search.jsx';
import { useFoundationStore } from './store.js';
import './community.css';
import './post-detail.css';
import './tactile.css';

const libraryCategories = new Set(['', 'system', 'process', 'building', 'life', 'faculty']);
const searchCategories = new Set(searchSections.map(section => section.id));
const MapPage = lazy(() => import('./map/MapPage.jsx').then(module => ({ default: module.MapPage })));

function getRoute(hash = window.location.hash) {
  const item = hash.match(/^#(entity|guide|post|faculty)-([a-z0-9-]+)$/i);
  if (item) {
    const type = { guide: 'entity', post: 'feed' }[item[1]] ?? item[1];
    return { tab: type === 'feed' ? 'home' : 'library', category: type === 'faculty' ? 'faculty' : '', panel: { type, id: item[2] } };
  }
  const [path, values] = hash.split('?');
  const params = new URLSearchParams(values);
  const category = params.get('type') ?? '';
  if (path === '#search') {
    const query = params.get('q')?.trim().slice(0, 100);
    if (query) return { tab: 'search', query, category: searchCategories.has(category) ? category : '', panel: null };
  }
  if (path === '#profile') return { tab: 'profile', panel: null };
  if (['#map', '#campus'].includes(path)) return { tab: 'map', panel: null, selection: mapSelectionFromHash(hash) };
  if (['#library', '#guides', '#official'].includes(path)) return { tab: 'library', category: path === '#official' ? 'system' : (libraryCategories.has(category) ? category : ''), panel: null };
  return { tab: 'home', panel: null };
}

export function PhaseOneApp() {
  const [route, setRoute] = useState(getRoute);
  const [status, setStatus] = useState('');
  const [access, setAccess] = useState(null);
  const [xpToast, setXpToast] = useState('');
  const main = useRef(null);
  const returnFocus = useRef(null);
  const focusSearchPage = useRef(false);
  const store = useFoundationStore();
  const latest = useRef(store);
  latest.current = store;
  const seenXp = useRef(new Set((store.xpEvents ?? []).map(event => `${store.identity.id}:${event.id}`)));
  const mutedAccount = useRef(null);
  const previousLevel = useRef({ id: store.identity.id, level: store.identity.level });

  useEffect(() => {
    function syncHash() {
      setRoute(getRoute());
      setStatus('');
      setAccess(null);
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    const key = event => `${store.identity.id}:${event.id}`;
    const unseen = (store.xpEvents ?? []).filter(event => !seenXp.current.has(key(event)));
    const muted = mutedAccount.current === store.identity.id;
    if (muted) mutedAccount.current = null;
    if (!unseen.length) return;
    unseen.forEach(event => seenXp.current.add(key(event)));
    const points = unseen.reduce((sum, event) => sum + (event.amount ?? 0), 0);
    if (points && !muted) setXpToast(`${unseen[0].message ?? '经验已更新'} · +${points} XP`);
  }, [store.xpEvents, store.identity.id]);

  useEffect(() => {
    if (!xpToast) return;
    const timer = window.setTimeout(() => setXpToast(''), 4400);
    return () => window.clearTimeout(timer);
  }, [xpToast]);

  useEffect(() => {
    const level = store.identity.level;
    if (!level) return;
    const prior = previousLevel.current;
    if (prior.id === store.identity.id && prior.level && level > prior.level) setXpToast(`升级至 ${levels[level - 1].label}`);
    previousLevel.current = { id: store.identity.id, level };
  }, [store.identity]);

  useEffect(() => {
    if (route.tab === 'search' && focusSearchPage.current) {
      focusSearchPage.current = false;
      main.current?.focus({ preventScroll: true });
    }
  }, [route]);

  function requireAction(action, run, details) {
    const result = latest.current.checkPermission(action, details);
    if (result.allowed) return run?.();
    const mode = result.reason === 'verified' ? 'auth' : result.reason === 'login' ? 'account' : 'message';
    setAccess({ mode, message: result.message, origin: document.activeElement, retry: mode !== 'message' ? { action, run, details } : null });
    return null;
  }

  function completeAccess() {
    const retry = access?.retry;
    setAccess(null);
    if (retry) queueMicrotask(() => requireAction(retry.action, retry.run, retry.details));
  }

  function showAuthentication() {
    setAccess({ mode: 'auth', message: '认证后可发帖、回复、写评价并使用认证匿名。', origin: document.activeElement });
  }

  function selectIdentity(id) {
    if (id === store.identity.id) return;
    mutedAccount.current = id;
    setXpToast('');
    store.setIdentity(id);
  }

  function openPanel(panel, origin = document.activeElement) {
    if (panel.type === 'auth') { showAuthentication(); return; }
    if (panel.type === 'publish') return requireAction('post', () => setPanel(panel, origin), { kind: panel.initialKind });
    if (panel.type === 'suggestion') return requireAction(panel.kind, () => setPanel(panel, origin));
    return setPanel(panel, origin);
  }

  function setPanel(panel, origin) {
    if (!route.panel) returnFocus.current = origin;
    setRoute(current => ({ ...current, panel: { ...panel, returnTo: panel.returnTo ?? current.panel } }));
  }

  function restoreFocus() {
    (returnFocus.current?.isConnected ? returnFocus.current : main.current)?.focus({ preventScroll: true });
    returnFocus.current = null;
  }

  function closePanel() {
    if (route.panel?.returnTo) {
      setRoute(current => ({ ...current, panel: current.panel.returnTo }));
      return;
    }
    const hashRoute = getRoute();
    if (hashRoute.panel) window.history.replaceState(null, '', libraryHash(hashRoute.category, hashRoute.tab));
    setRoute(current => ({ ...current, panel: null }));
  }

  function resetDemo() {
    store.reset();
    closePanel();
    setStatus('演示数据已重置。');
  }

  function libraryHash(category, tab = 'library') {
    return `#${tab}${category ? `?${new URLSearchParams({ type: category })}` : ''}`;
  }

  function goTo(hash, { replace = false } = {}) {
    const samePage = hash === window.location.hash;
    if (!samePage) window.history[replace ? 'replaceState' : 'pushState'](null, '', hash);
    setRoute(getRoute(hash));
    setStatus('');
    window.scrollTo(0, 0);
  }

  function search(query, category = '') {
    const params = new URLSearchParams({ q: query });
    if (category) params.set('type', category);
    goTo(`#search?${params}`);
  }

  function publish(fields) {
    return requireAction('post', () => {
      const feed = latest.current.createFeed(fields);
      if (!feed) return false;
      goTo(`#post-${feed.id}`);
      setStatus('动态已发布并保存在当前浏览器。');
      return true;
    }, { kind: fields.kind, media: fields.media });
  }

  function navigateToMap(selection, options) {
    const next = selection.referenceOnly ? selection : getMapSelection(resolveMapLocation(selection));
    goTo(mapHref(next), options);
  }

  function navigateToMapOffice(buildingId, floor, roomCode) {
    navigateToMap({ buildingId, floorId: floor, roomCode });
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus(); }}>跳到主内容</a>
      <TopBar identity={store.identity} identities={store.availableAccounts} setIdentity={selectIdentity} onOpen={openPanel} onMap={navigateToMap} currentQuery={route.query} feeds={store.data.feeds} compactSearch={route.tab === 'map'} onSearch={query => { focusSearchPage.current = true; search(query); }} />
      <div className={`app-frame${route.tab === 'map' ? ' app-frame--map' : ''}`}>
        <SideNav active={route.tab} />
        <main id="main-content" className="workspace-main" tabIndex={-1} ref={main}>
          <div className={`workspace-content${route.tab === 'map' ? ' workspace-content--map' : ''}`} key={route.tab}>
            {route.tab === 'home' && <HomePage store={store} onOpen={openPanel} requireAction={requireAction} onLibrary={category => goTo(libraryHash(category))} />}
            {route.tab === 'library' && <LibraryPage store={store} category={route.category} onCategory={category => goTo(libraryHash(category), { replace: true })} onOpen={openPanel} navigateToMapOffice={navigateToMapOffice} />}
            {route.tab === 'search' && <SearchPage key={route.query} query={route.query} category={route.category} onCategory={category => search(route.query, category)} store={store} onOpen={openPanel} onMap={navigateToMap} />}
            {route.tab === 'map' && <Suspense fallback={<p className="campus-loading" role="status">正在载入校园地图…</p>}><MapPage store={store} selection={route.selection} onSelection={selection => navigateToMap(selection, { replace: true })} onOpen={openPanel} requireAction={requireAction} /></Suspense>}
            {route.tab === 'profile' && <PassportPage store={store} onOpen={openPanel} requireAction={requireAction} onMap={navigateToMap} />}
          </div>
          <p className={status ? 'app-status' : 'sr-text'} role="status">{status}</p>
        </main>
      </div>
      <BottomNav active={route.tab} />
      <FoundationDialog panel={route.panel} store={store} onOpen={openPanel} requireAction={requireAction} onClose={closePanel} onReset={resetDemo} onPublish={publish} restoreFocus={restoreFocus} onMap={navigateToMap} navigateToMapOffice={navigateToMapOffice} />
      <AccessDialog request={access} store={store} onComplete={completeAccess} onClose={() => setAccess(null)} />
      <div className={xpToast ? 'access-toast' : 'sr-text'} role="status" aria-live="polite">{xpToast}</div>
    </>
  );
}
