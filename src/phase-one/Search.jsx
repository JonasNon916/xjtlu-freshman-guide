import { BookOpen, ChevronRight, GraduationCap, MapPin, MessageCircle, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { searchCommunity } from './data.js';
import { getResultLocation } from './map/locations.js';
import { Icon } from './Navigation.jsx';

export const searchSections = [
  { id: '', label: '全部' },
  { id: 'entity', label: '资料库', icon: BookOpen },
  { id: 'feed', label: '社区动态', icon: MessageCircle },
  { id: 'faculty', label: '西浦教师', icon: GraduationCap },
  { id: 'place', label: '教学楼与地点', icon: MapPin },
];

const searchSectionById = new Map(searchSections.map(section => [section.id, section]));

export function panelForResult(result) {
  return { type: result.kind === 'place' ? 'entity' : result.kind, id: result.id };
}

export function SearchPage({ query, category, onCategory, store, onOpen, onMap }) {
  const results = useMemo(() => searchCommunity(query, { feeds: store.data.feeds }), [query, store.data.feeds]);
  const [shown, setShown] = useState(24);
  const buckets = useMemo(() => Object.fromEntries(searchSections.slice(1).map(section => [section.id, results.filter(result => result.kind === section.id)])), [results]);
  const rows = category ? buckets[category] ?? [] : results;

  return (
    <section aria-labelledby="search-page-title" className="search-page">
      <div className="page-intro"><h1 id="search-page-title">搜索结果</h1><p role="status">「{query}」 · <span className="community-count">{rows.length}</span> 条结果</p></div>
      <nav className="community-segments search-segments" aria-label="搜索结果类型">
        {searchSections.map(section => (
          <button type="button" key={section.id} aria-pressed={section.id === category} onClick={() => { setShown(24); onCategory(section.id); }}>
            {section.label}<span className="community-count">{section.id ? buckets[section.id].length : results.length}</span>
          </button>
        ))}
      </nav>
      {rows.length ? (
        <>
          <ul className="panel content-list search-page-list">
            {rows.slice(0, shown).map(result => {
              const section = searchSectionById.get(result.kind);
              const location = getResultLocation(result);
              return (
                <li key={`${result.kind}:${result.id}`} className={location ? 'result-with-map' : undefined}>
                  <button type="button" className="content-row" onClick={() => onOpen(panelForResult(result))}>
                    <span className="item-icon"><Icon as={section?.icon ?? Search} size={18} /></span>
                    <span className="row-copy"><strong>{result.title}</strong><span>{result.summary}</span></span>
                    <span className={`search-kind${result.record.archived ? ' search-kind--archived' : ''}`}>{result.record.archived ? '往届动态' : section?.label}</span>
                    <Icon as={ChevronRight} className="row-arrow" size={16} />
                  </button>
                  {location && <button type="button" className="result-map-action" aria-label={location.office ? `在地图查看办公室 ${location.label}` : `在地图查看 ${result.title}`} onClick={() => onMap(location)}><Icon as={MapPin} size={15} /><span>{location.label}</span></button>}
                </li>
              );
            })}
          </ul>
          {shown < rows.length && <button type="button" className="ui-button search-more" onClick={() => setShown(current => current + 24)}>查看更多结果</button>}
        </>
      ) : (
        <div className="panel search-no-results">
          <h2>{category ? '这一类暂无相关结果' : '没有找到相关结果'}</h2>
          <p>试试课程代码、楼栋缩写，或带着原搜索词继续提问。</p>
          <div className="search-empty-actions">
            <button type="button" className="ui-button ui-button--primary" onClick={() => onOpen({ type: 'publish', initialTitle: query })}><Icon as={Plus} size={17} />用「{query}」去提问</button>
            {category && <button type="button" className="ui-button" onClick={() => onCategory('')}>查看全部类别</button>}
          </div>
        </div>
      )}
    </section>
  );
}
