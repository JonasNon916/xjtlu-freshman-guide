import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronRight, Search, Star } from 'lucide-react';
import { searchFaculty } from '../campus-search.js';
import { entityById } from './data.js';
import { FacultyRecord, FacultyDisclosure, EntityType, ReviewScore } from './Wiki.jsx';
import { Icon } from './Navigation.jsx';
import './wiki.css';

const categories = [
  ['', '全部'],
  ['system', '官方系统'],
  ['process', '办事与学业'],
  ['building', '教学楼宇'],
  ['life', '生活后勤'],
  ['faculty', '西浦教师'],
];

const popularIds = ['registration', 'timetable', 'classroom', 'card', 'coursework'];
const pageSize = 24;

function FeaturedProcesses({ onOpen }) {
  return (
    <section className="library-featured" aria-labelledby="featured-title">
      <h2 id="featured-title">新生最常查的 5 个流程</h2>
      <ul className="library-featured-row">
        {popularIds.map(id => {
          const entry = entityById.get(id);
          if (!entry) return null;
          return <li key={id}>
            <button type="button" onClick={() => onOpen({ type: 'entity', id })}>
              <span><strong>{entry.title}</strong><small>{entry.directAnswer}</small></span>
              <Icon as={ArrowRight} size={17} />
            </button>
          </li>;
        })}
      </ul>
    </section>
  );
}

function openEntry(entity, onOpen) {
  if (entity.category === 'faculty') onOpen({ type: 'faculty', id: entity.id.replace(/^faculty-/, '') });
  else onOpen({ type: 'entity', id: entity.id });
}

function EntityRows({ store, category, onOpen }) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const records = store.data.entities.filter(entity => !category || entity.category === category);
  const recordsOnView = records.slice(0, visibleCount);

  return (
    <section className="library-records" aria-labelledby="library-results">
      <div className="library-section-heading">
        <h2 id="library-results">词条目录</h2><span>{records.length} 条词条</span>
      </div>
      <div className="panel">
        {recordsOnView.length ? <ul className="library-list">
          {recordsOnView.map(entity => {
            const stats = store.getReviewStats(entity.id);
            return <li key={entity.id}>
              <button type="button" className="library-entity-row" onClick={() => openEntry(entity, onOpen)}>
                <span className="library-entity-copy">
                  <span className="library-entity-labels"><EntityType type={entity.type} />{entity.demo && <small>示例数据</small>}</span>
                  <strong>{entity.title}</strong>
                  <span className="library-entity-answer">{entity.directAnswer}</span>
                </span>
                <span className="library-entity-meta">
                  <ReviewScore average={stats.average} compact />
                  {entity.verifiedAt ? <time dateTime={entity.verifiedAt}>{entity.verifiedAt}</time> : <span>待核验</span>}
                </span>
                <Icon as={ChevronRight} size={16} className="library-row-arrow" />
              </button>
            </li>;
          })}
        </ul> : <p className="library-empty">这个分类暂无词条。</p>}
        {records.length > visibleCount && (
          <div className="library-more">
            <button type="button" className="ui-button" onClick={() => setVisibleCount(current => current + pageSize)}>加载更多词条</button>
            <span>{recordsOnView.length} / {records.length}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function FacultyDirectory({ people, onOpen, navigateToMapOffice }) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    if (!query.trim()) return people;
    const personById = new Map(people.map(person => [person.id, person]));
    return searchFaculty(query).map(person => personById.get(person.id)).filter(Boolean);
  }, [people, query]);

  return (
    <section className="faculty-directory" aria-labelledby="faculty-results">
      <div className="library-section-heading">
        <h2 id="faculty-results">教师速查</h2><span role="status">{results.length} 位示例教师</span>
      </div>
      <FacultyDisclosure />
      <div className="faculty-filter search-box">
        <Icon as={Search} size={18} />
        <input type="search" aria-label="筛选教师" placeholder="姓名、课程代码、学院或办公室号" value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      {results.length ? (
        <ul className="panel faculty-list">
          {results.map(person => <li key={person.id}>
            <FacultyRecord person={person} query={query} onOpen={onOpen} navigateToMapOffice={navigateToMapOffice} compact />
          </li>)}
        </ul>
      ) : <p className="panel library-empty">未找到匹配的教师。可以试试 <kbd>MTH101</kbd>、<kbd>SMP</kbd> 或 <kbd>FB 456</kbd>。</p>}
    </section>
  );
}

export function LibraryPage({ store, category, onCategory, onOpen, navigateToMapOffice }) {
  return (
    <div className="library-page">
      <div className="page-intro">
        <h1><Icon as={BookOpen} size={26} />资料库</h1>
        <p>查校园系统、办事步骤、楼宇和课程教师。</p>
      </div>
      <nav className="library-categories" aria-label="资料库分类">
        {categories.map(([id, label]) => <button key={id} className="library-category" type="button" aria-pressed={category === id} onClick={() => onCategory(id)}>{label}</button>)}
      </nav>
      {(category === '' || category === 'process') && <FeaturedProcesses onOpen={onOpen} />}
      {category === 'faculty' ? (
        <FacultyDirectory people={store.data.faculty} onOpen={onOpen} navigateToMapOffice={navigateToMapOffice} />
      ) : <EntityRows key={category} category={category} store={store} onOpen={onOpen} />}
    </div>
  );
}
