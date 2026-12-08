import { ArrowUpRight, BookOpen, ChevronDown, House, Map, MapPin, Plus, Search, UserRound, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { searchCommunity } from './data.js';
import { getResultLocation } from './map/locations.js';
import { identityProfiles } from './store.js';

export const tabs = [
  { id: 'home', label: '首页', icon: House },
  { id: 'library', label: '资料库', icon: BookOpen },
  { id: 'map', label: '3D地图', icon: Map },
  { id: 'profile', label: '我的', icon: UserRound },
];

const resultLabels = { entity: '词条', faculty: '教师示例', feed: '社区动态', place: '教学楼与地点' };

export function Icon({ as: Glyph, size = 20, ...props }) {
  return <Glyph size={size} strokeWidth={1.5} aria-hidden="true" {...props} />;
}

function Brand() {
  return (
    <a className="site-brand" href="#home">
      <span className="brand-mark">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 7 9.5 4l6 3.1v10L9.5 20l-6-3V7Z" />
          <path d="m9.5 4 8-1.5 3 1.5v12l-5 2.5M9.5 9v6" />
        </svg>
      </span>
      <span className="brand-copy"><strong>XIPUGW</strong><small>学生共建</small></span>
    </a>
  );
}

function GlobalSearch({ onOpenResult, onSearch, onMap, currentQuery, feeds, compactSearch, compactOpen, setCompactOpen, compactTrigger }) {
  const [query, setQuery] = useState(currentQuery ?? '');
  const [open, setOpen] = useState(false);
  const field = useRef(null);
  const resultsList = useRef(null);
  const results = useMemo(() => searchCommunity(query, { feeds }).slice(0, 5), [query, feeds]);
  const showResults = open && Boolean(query.trim());

  useEffect(() => {
    if (compactSearch && compactOpen) field.current?.focus();
  }, [compactSearch, compactOpen]);

  useEffect(() => {
    function focusWithShortcut(event) {
      const editing = event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
      if (event.defaultPrevented || event.isComposing || editing || event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('[aria-modal="true"], [role="dialog"]')) return;
      event.preventDefault();
      if (compactSearch && compactTrigger.current?.getClientRects().length) setCompactOpen(true);
      field.current?.focus();
    }
    window.addEventListener('keydown', focusWithShortcut);
    return () => window.removeEventListener('keydown', focusWithShortcut);
  }, [compactSearch, compactTrigger, setCompactOpen]);

  function pick(result) {
    setOpen(false);
    const trigger = compactTrigger.current?.getClientRects().length ? compactTrigger.current : field.current;
    setCompactOpen(false);
    onOpenResult({ type: result.kind === 'place' ? 'entity' : result.kind, id: result.id }, trigger);
  }

  function submitQuery() {
    if (!query.trim()) return;
    setOpen(false);
    setCompactOpen(false);
    onSearch(query.trim());
  }

  function navigateResults(event) {
    if (event.key === 'Escape' && (showResults || compactOpen)) {
      event.stopPropagation();
      setOpen(false);
      if (compactOpen && compactTrigger.current?.getClientRects().length) {
        setCompactOpen(false);
        compactTrigger.current.focus();
      } else field.current?.focus();
    }
    if (!showResults || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const buttons = [...(resultsList.current?.querySelectorAll('button') ?? [])];
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    if (index < 0 && event.target !== field.current) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && index <= 0) field.current?.focus();
    else buttons[Math.min(index + (event.key === 'ArrowDown' ? 1 : -1), buttons.length - 1)]?.focus();
  }

  return (
    <div className="search-wrap" id="global-search-area" onKeyDown={navigateResults} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <form className="search-box" role="search" aria-label="全站查询" onSubmit={event => {
        event.preventDefault();
        submitQuery();
      }}>
        <Icon as={Search} size={18} />
        <input ref={field} id="site-search" type="search" aria-label="全站搜索" aria-controls={showResults ? 'search-results' : undefined} autoComplete="off"
          placeholder="搜索课表、校园卡、教室、教师…" maxLength={100} value={query} onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setOpen(true); }} />
        {query ? <button className="search-clear" type="button" aria-label="清空搜索" onClick={() => { setQuery(''); field.current?.focus(); }}><Icon as={X} size={16} /></button> : <kbd aria-hidden="true">/</kbd>}
      </form>
      {showResults && (
        <section id="search-results" className="search-hits" aria-label="搜索结果" ref={resultsList}>
          <p className="search-count" role="status">{results.length ? '快速匹配' : '暂无快速匹配'}</p>
          {results.length ? (
            <ul>{results.map(result => {
              const location = getResultLocation(result);
              return <li key={`${result.kind}-${result.id}`} className={location ? 'result-with-map' : undefined}>
                <button type="button" className="search-result" onClick={() => pick(result)}>
                  <span className="search-result-copy"><strong>{result.title}</strong><span>{result.summary}</span></span>
                  <span className="result-kind">{resultLabels[result.kind]}</span>
                  <Icon as={ArrowUpRight} size={16} />
                </button>
                {location && <button type="button" className="result-map-action" aria-label={location.office ? `在地图查看办公室 ${location.label}` : `在地图查看 ${result.title}`} onClick={() => { setOpen(false); setCompactOpen(false); onMap(location); }}><Icon as={MapPin} size={15} /><span>{location.label}</span></button>}
              </li>;
            })}</ul>
          ) : <p className="search-empty">可到搜索页继续提问。</p>}
          <button type="button" className="search-result search-all-link" onClick={submitQuery}><Icon as={Search} size={16} />查看全部搜索结果<Icon as={ArrowUpRight} size={15} /></button>
        </section>
      )}
    </div>
  );
}

export function TopBar({ identity, identities, setIdentity, onOpen, onSearch, onMap, currentQuery, feeds, compactSearch = false }) {
  const [compactOpen, setCompactOpen] = useState(false);
  const compactTrigger = useRef(null);
  const choices = [...identityProfiles.filter(profile => !profile.verified), ...(identities ?? [])];

  return (
    <div className="top-area" data-compact-search={compactSearch ? (compactOpen ? 'open' : 'closed') : undefined}>
      <header className="top-bar">
        <Brand />
        <div className="top-actions">
          {compactSearch && <button ref={compactTrigger} className="map-search-trigger" type="button" aria-label={compactOpen ? '关闭全站搜索' : '打开全站搜索'} aria-expanded={compactOpen} aria-controls="global-search-area" onClick={() => setCompactOpen(current => !current)}><Icon as={compactOpen ? X : Search} size={18} /></button>}
          <div className={`identity-control${identity.level >= 5 ? ' identity-control--maintainer' : ''}`}>
            <select value={identity.id} onChange={event => { if (event.target.value === 'verify-email') onOpen({ type: 'auth' }); else setIdentity(event.target.value); }} aria-label="演示身份">
              {choices.map(profile => <option key={profile.id} value={profile.id}>{profile.verified || profile.level ? `Lv.${profile.level} ${profile.label}` : profile.label}</option>)}
              {identity.verified && !choices.some(profile => profile.id === identity.id) && <option value={identity.id}>{identity.label}</option>}
              <option value="verify-email">西浦邮箱认证</option>
            </select>
            <Icon as={ChevronDown} size={14} />
          </div>
          <button className="ui-button ui-button--primary publish-button" type="button" onClick={() => onOpen({ type: 'publish' })}>
            <Icon as={Plus} size={16} />发布
          </button>
        </div>
      </header>
      <GlobalSearch key={currentQuery ?? ''} currentQuery={currentQuery} feeds={feeds} onOpenResult={onOpen} onSearch={onSearch} onMap={onMap} compactSearch={compactSearch} compactOpen={compactSearch && compactOpen} setCompactOpen={setCompactOpen} compactTrigger={compactTrigger} />
    </div>
  );
}

function TabLinks({ active, placement }) {
  return (
    <ul className="tab-links">
      {tabs.map(({ id, label, icon }) => (
        <li key={id}>
          <a href={`#${id}`} className="tab-link" aria-current={active === id ? 'page' : undefined}>
            <Icon as={icon} size={placement === 'side' ? 19 : 21} />
            <span>{label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function SideNav({ active }) {
  return <nav className="side-nav" aria-label="主导航"><TabLinks active={active} placement="side" /></nav>;
}

export function BottomNav({ active }) {
  return <nav className="bottom-nav" aria-label="主导航"><TabLinks active={active} placement="bottom" /></nav>;
}
