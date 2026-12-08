import { useId, useState } from 'react';
import { ArrowUpRight, Bookmark, ChevronDown, ChevronRight, Copy, Link, Mail, MapPin, Plus, Star, ThumbsUp } from 'lucide-react';
import { EntityContributions } from './Contribution.jsx';
import { campusMapData, checklist, entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import { facultyMailLink } from './faculty-contact.js';
import { PublicAuthor } from './PublicAuthor.jsx';

const typeLabels = { official: '官方规则', howto: '操作说明', tip: '学生经验' };
const campusLabels = new Map(campusMapData.campuses.map(campus => [campus.id, campus.label]));
const stageLabels = new Map(checklist.map(stage => [stage.id, stage.label]));
const interfaceTerms = /(\b(?:Timetable|My Courses|Dashboard|Account Settings|Module Registration|Student Services|Service Catalogue|Moodle|Webmail|My Modules|Registry|SIP-IT-HELP)\b)/gi;
const departmentSource = 'https://www.xjtlu.edu.cn/en/study/departments';
const commonTags = ['步骤清楚', '入口好找', '需要提前准备'];
const reviewTagsByType = {
  system: ['界面全英文', '选课必用', '偶尔卡顿'],
  building: ['安静自习', '插座充足', '课间较拥挤'],
};

export function EntityType({ type }) {
  return <span className="pill wiki-type">{typeLabels[type] ?? typeLabels.howto}</span>;
}

export function ReviewScore({ average, count, compact }) {
  return (
    <span className="wiki-score">
      {average != null ? <span className="wiki-score-value"><Icon as={Star} size={15} /><strong>{average.toFixed(1)}</strong>{!compact && ' / 5.0'}</span> : <span>暂无评分</span>}
      {!compact && <small>{count ? count + ' 条实用度评价' : '实用度'}</small>}
    </span>
  );
}

function formatSteps(text) {
  return text.split(interfaceTerms).map((part, index) => index % 2 ? <kbd key={index}>{part}</kbd> : part);
}

function EntityActions({ entity, saved, onToggle, onCopy, onMap, reviewStats }) {
  const point = entity.map;

  function copyLink() {
    const url = new URL(window.location.href);
    url.hash = 'entity-' + entity.id;
    onCopy(url.href, '已复制词条链接。');
  }

  return (
    <div className="wiki-header">
      <div className="wiki-header-meta">
        <EntityType type={entity.type} />
        {entity.demo && <span>示例数据</span>}
        <ReviewScore average={reviewStats.average} count={reviewStats.count} />
      </div>
      <div className="wiki-actions">
        {entity.externalUrl && <a className="ui-button" href={entity.externalUrl} target="_blank" rel="noreferrer"><Icon as={ArrowUpRight} size={15} />直达官方入口</a>}
        <button type="button" className="ui-button" aria-pressed={saved} onClick={onToggle}><Icon as={Bookmark} size={15} />{saved ? '已收藏' : '收藏'}</button>
        <button type="button" className="ui-button" onClick={copyLink}><Icon as={Link} size={15} />复制链接</button>
        {point && onMap && <button type="button" className="ui-button" onClick={() => onMap(point)}><Icon as={MapPin} size={15} />在地图查看</button>}
      </div>
    </div>
  );
}

function WikiArticle({ entity }) {
  const { directAnswer, scope, steps, doneSign, troubleshoot, source, externalUrl, verifiedAt, owner } = entity;
  const campus = campusLabels.get(scope.campusId) ?? '校区未限定';
  const stages = entity.stages.map(id => stageLabels.get(id)).filter(Boolean);
  const verified = verifiedAt ? <time dateTime={verifiedAt}>{verifiedAt}</time> : '待核验';

  return (
    <section className="wiki-article" aria-labelledby="wiki-direct-answer">
      <div className="detail-answer">
        <strong id="wiki-direct-answer">直接答案</strong>
        <p>{formatSteps(directAnswer)}</p>
      </div>
      <p className="detail-scope">{scope.term ?? '学年未注明'} · {scope.audience} · {campus}</p>
      {steps.length > 0 && <section className="detail-block">
        <h3>操作步骤</h3>
        <ol>{steps.map((step, index) => <li key={index}>{formatSteps(step)}</li>)}</ol>
      </section>}
      {doneSign && <div className="detail-callout detail-callout--success"><strong>完成标志</strong><p>{doneSign}</p></div>}
      {troubleshoot && <div className="detail-callout detail-callout--error"><strong>办不成怎么办</strong><p>{troubleshoot}</p></div>}
      <section className="detail-source">
        <h3>信息依据</h3>
        <div className="wiki-source-info">
          {externalUrl && <a href={externalUrl} target="_blank" rel="noreferrer">{source?.label ?? '查看资料来源'}<Icon as={ArrowUpRight} size={15} /></a>}
          <p>最近核验 {verified} · {owner}</p>
        </div>
      </section>
      <details className="wiki-extra">
        <summary>更多说明<Icon as={ChevronDown} size={15} /></summary>
        <div>
          {entity.type === 'tip' && <p>这是一份学生经验，具体办理要求以当学年校方通知为准。</p>}
          {entity.demo && <p>此词条含示例资料。现场通行、点位与联系方式请以学校公布的信息为准。</p>}
          {stages.length > 0 && <p>对应新生清单阶段 · {stages.join(' / ')}</p>}
          {entity.tags?.length > 0 && <p>相关主题 · {entity.tags.join(' / ')}</p>}
          {verifiedAt == null && <p>近期变更请通过信息依据中的来源核对。</p>}
        </div>
      </details>
    </section>
  );
}

function ReviewForm({ entity, onSave, onCancel, defaultAnonymous }) {
  const ratingName = useId();
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState([]);
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(defaultAnonymous ?? false);
  const [error, setError] = useState('');
  const options = [...new Set([...entity.reviewTags, ...(reviewTagsByType[entity.category] ?? []), ...commonTags])];

  function toggleTag(tag) {
    setTags(current => current.includes(tag) ? current.filter(value => value !== tag) : [...current, tag]);
  }

  function submit(event) {
    event.preventDefault();
    if (!rating || !text.trim()) {
      setError('请选择评分并填写短评。');
      return;
    }
    if (onSave({ rating, text: text.trim(), tags, anonymous }) === false) setError('暂时无法保存，请重试。');
  }

  return (
    <form className="wiki-review-form" onSubmit={submit}>
      <fieldset>
        <legend>实用度评分</legend>
        <div className="wiki-review-scores">
          {[1, 2, 3, 4, 5].map(value => <label key={value}>
            <input type="radio" name={ratingName} value={value} checked={rating === value} onChange={() => { setRating(value); setError(''); }} />
            <span>{value} 分</span>
          </label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>选择体验标签（最多 3 个）</legend>
        <div className="wiki-tag-options">
          {options.map(tag => <button key={tag} type="button" className="wiki-tag" aria-pressed={tags.includes(tag)} disabled={tags.length >= 3 && !tags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>)}
        </div>
      </fieldset>
      <label className="wiki-review-input">你的短评
        <textarea rows={3} maxLength={240} value={text} onChange={event => { setText(event.target.value); setError(''); }} placeholder="说说哪一步容易操作，或者需要留心什么" />
      </label>
      <label className="compose-anonymous"><input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />认证匿名发布</label>
      {error && <p className="wiki-form-error" role="alert">{error}</p>}
      <div className="wiki-actions">
        <button type="button" className="ui-button" onClick={onCancel}>取消</button>
        <button type="submit" className="ui-button ui-button--primary">提交评价</button>
      </div>
    </form>
  );
}

function ReviewList({ entity, store, tags, requireAction }) {
  const [editing, setEditing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const reviews = store.getReviews(entity.id);
  const rank = record => store.getVoteCount('review', record.id) + (record.author?.level >= 3 ? 2 : 0);
  const orderedReviews = [...reviews].sort((a, b) => rank(b) - rank(a) || (b.date ?? '').localeCompare(a.date ?? ''));
  const impressions = [...new Set([...(tags ?? []), ...entity.reviewTags])];

  function save(fields) {
    return requireAction('review', () => {
      const result = store.addReview({ entityId: entity.id, ...fields });
      if (result) { setEditing(false); setSubmitted(true); }
      return Boolean(result);
    });
  }

  return (
    <section className="wiki-section" aria-labelledby="wiki-reviews">
      <div className="wiki-section-heading">
        <h3 id="wiki-reviews">短评与印象</h3>
        {!editing && <button type="button" className="ui-button" onClick={() => requireAction('review', () => { setEditing(true); setSubmitted(false); })}><Icon as={Plus} size={15} />写评价</button>}
      </div>
      {submitted && <p className="wiki-review-confirmation" role="status">评价已保存。</p>}
      {impressions.length > 0 && <ul className="wiki-impressions" aria-label="印象标签">{impressions.map(tag => <li key={tag} className="wiki-tag">{tag}</li>)}</ul>}
      {editing && <ReviewForm entity={entity} onSave={save} onCancel={() => setEditing(false)} defaultAnonymous={store.profile?.defaultAnonymous} />}
      {orderedReviews.length ? <ul className="wiki-review-list">
        {orderedReviews.map(review => <li key={review.id}>
          <div className="wiki-review-meta"><PublicAuthor author={review.author} anonymous={review.verifiedAnonymous} /><span className="wiki-score-value">{review.rating.toFixed(1)} / 5.0</span>{review.date && <time dateTime={review.date}>{review.date.slice(0, 10)}</time>}</div>
          <p>{review.text}</p>
          {review.tags?.length > 0 && <span className="wiki-inline-tags">{review.tags.join(' · ')}</span>}
          <div><button type="button" className="ui-button wiki-review-helpful" aria-pressed={store.reviewHelpfulIds.includes(review.id)} onClick={() => requireAction('helpful', () => store.toggleReviewHelpful(review.id))}><Icon as={ThumbsUp} size={14} />有用 +1 <span>{store.getVoteCount('review', review.id)}</span></button></div>
        </li>)}
      </ul> : <p className="wiki-empty">暂时没有学生短评。</p>}
    </section>
  );
}

function RelatedCommunity({ entity, feeds, onOpen }) {
  const related = feeds.filter(feed => feed.entityIds.includes(entity.id)).sort((a, b) =>
    Number(a.archived) - Number(b.archived) || Number(Boolean(b.bestAnswer)) - Number(Boolean(a.bestAnswer)));

  return (
    <section className="wiki-section" aria-labelledby="wiki-community">
      <div className="wiki-section-heading">
        <h3 id="wiki-community">关联社区动态</h3>
        <button type="button" className="ui-button" onClick={() => onOpen({ type: 'publish', initialIds: [entity.id] })}><Icon as={Plus} size={15} />围绕此词条提问</button>
      </div>
      {related.length ? (
        <ul className="wiki-related">
          {related.map(feed => <li key={feed.id}>
            {feed.archived && <p className="wiki-related-archive">{feed.archiveNotice}</p>}
            <button type="button" className="wiki-related-button" onClick={() => onOpen({ type: 'feed', id: feed.id })}>
              <span><strong>{feed.title}</strong><small>{feed.summary}</small></span><Icon as={ChevronRight} size={16} />
            </button>
            {feed.bestAnswer && <p className="wiki-related-best"><strong>最佳答案</strong>{feed.bestAnswer.text}</p>}
          </li>)}
        </ul>
      ) : <p className="wiki-empty">暂时没有关联动态。可以从这个词条发起提问。</p>}
    </section>
  );
}

export function WikiDetail({ entity, store, onOpen, onCopy, onMap, requireAction }) {
  const stats = store.getReviewStats(entity.id);
  const activeEntity = { ...entity, ...store.entityOverrides?.[entity.id] };
  const outdated = (store.suggestions ?? []).some(record => record.entityId === entity.id && record.kind === 'overdue' && (!activeEntity.verifiedAt || !record.date || record.date >= activeEntity.verifiedAt));

  return (
    <div className="wiki-detail">
      <EntityActions entity={entity} saved={store.favoriteIds.includes(entity.id)} onToggle={() => requireAction('favorite', () => store.toggleFavorite(entity.id))} onCopy={onCopy} onMap={onMap} reviewStats={stats} />
      {outdated && <p className="detail-callout detail-callout--warning">有同学反馈此条内容可能过期。办理前请核对校方信息。</p>}
      <WikiArticle entity={activeEntity} />
      <ReviewList key={entity.id} entity={entity} store={store} tags={stats.tags} requireAction={requireAction} />
      <EntityContributions entity={entity} store={store} onOpen={onOpen} requireAction={requireAction} />
      <RelatedCommunity entity={entity} feeds={store.data.feeds} onOpen={onOpen} />
    </div>
  );
}

export function FacultyDisclosure() {
  return <p className="faculty-disclosure">教师档案、办公室和邮箱均为示例。邮件使用不可投递的示例地址。<a href={departmentSource} target="_blank" rel="noreferrer">查阅校方院系与师资<Icon as={ArrowUpRight} size={14} /></a></p>;
}

export function FacultyRecord({ person, query = '', onOpen, navigateToMapOffice, compact = false }) {
  const [copyResult, setCopyResult] = useState('');
  const office = person.office;

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopyResult('copied');
    } catch {
      setCopyResult('manual');
    }
  }

  function reportOfficeHours() {
    onOpen({ type: 'suggestion', id: person.entityId, kind: 'correction' });
  }

  return (
    <article className="faculty-library-record">
      <div className="faculty-record-heading">
        {compact ? <h3><button type="button" onClick={() => onOpen({ type: 'faculty', id: person.id })}><span lang="en">{person.name}</span>{person.zh && <small>{person.zh}</small>}</button></h3> : person.zh && <strong>{person.zh}</strong>}
        <span lang="en" className={'pill faculty-role' + (person.role === 'Module Leader' ? ' faculty-role--leader' : '')}>{person.role}</span>
      </div>
      <div className="faculty-record-academic">
        <span>{person.department}{person.abbr && <> <kbd>{person.abbr}</kbd></>}</span>
        <ul aria-label="课程代码">{person.courses.map(value => <li key={value}><kbd>{value}</kbd></li>)}</ul>
      </div>
      <dl className="faculty-record-info">
        <div><dt>办公室</dt><dd>
          <button type="button" className="faculty-inline-action" aria-label={'在地图查看办公室 ' + office.roomCode} onClick={() => navigateToMapOffice(office.buildingId, office.floor, office.roomCode)}><Icon as={MapPin} size={15} /><kbd>{office.roomCode}</kbd></button>
        </dd></div>
        <div><dt>Office Hour</dt><dd><span className="wiki-mono">{person.officeHour}</span><span className="faculty-booking">{person.bookingRule}</span></dd></div>
        <div className="faculty-email"><dt>教学邮箱</dt><dd>
          <span className="wiki-mono faculty-email-address">{person.email}</span>
          <div className="faculty-email-actions">
            <button type="button" className="faculty-inline-action" onClick={copyEmail}><Icon as={Copy} size={14} />复制邮箱</button>
            <a className="faculty-inline-action" href={facultyMailLink(person, query)}><Icon as={Mail} size={14} />发邮件</a>
          </div>
        </dd></div>
      </dl>
      <div className="faculty-record-footer"><span>{person.verifiedTerm}</span><button type="button" className="faculty-inline-action" onClick={reportOfficeHours}>Office Hour 有变？纠错</button></div>
      {copyResult === 'copied' && <p className="wiki-review-confirmation" role="status">示例邮箱已复制。</p>}
      {copyResult === 'manual' && <label className="faculty-copy-fallback">请手动复制邮箱
        <input readOnly value={person.email} onFocus={event => event.currentTarget.select()} />
      </label>}
    </article>
  );
}

export function FacultyDetail({ person, store, onOpen, navigateToMapOffice, requireAction }) {
  const entity = entityById.get(person.entityId);
  return (
    <section className="faculty-detail" aria-label="教师联系资料">
      <FacultyDisclosure />
      <FacultyRecord key={person.id} person={person} onOpen={onOpen} navigateToMapOffice={navigateToMapOffice} />
      {entity && <>
        <div className="wiki-actions"><button type="button" className="ui-button" aria-pressed={store.favoriteIds.includes(entity.id)} onClick={() => requireAction('favorite', () => store.toggleFavorite(entity.id))}><Icon as={Bookmark} size={15} />{store.favoriteIds.includes(entity.id) ? '已收藏教师' : '收藏教师'}</button></div>
        <ReviewList key={entity.id} entity={entity} store={store} tags={store.getReviewStats(entity.id).tags} requireAction={requireAction} />
        <EntityContributions entity={entity} store={store} onOpen={onOpen} requireAction={requireAction} />
      </>}
    </section>
  );
}
