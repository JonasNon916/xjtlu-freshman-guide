import { useId, useRef, useState } from 'react';
import {
  Bookmark, ChevronRight, Clock3, ExternalLink, Mail, MapPin, Plus, Search, Star, X,
} from 'lucide-react';
import { entityById, searchEntities } from './entity-data.js';
import { canEdit } from './community-store.js';
import { demoAuthors } from './forum-data.js';
import { stages } from './guide-data.js';
import './entity-views.css';

const categoryLabels = {
  system: '系统', process: '办事流程', building: '楼宇与空间', faculty: '教师',
  life: '生活后勤',
};

const kinds = [
  ['question', '提问求助'],
  ['experience', '经验分享'],
  ['warning', '避坑排雷'],
];

const reviewChoices = {
  system: ['界面全英文', '选课必用', '步骤清楚', '偶尔卡顿'],
  place: ['安静自习', '插座充足', '空间好找', '课间较拥挤'],
  other: ['信息实用', '步骤清楚', '入口好找', '需要提前准备'],
};

function Score({ score, count }) {
  return (
    <div className="eu-score">
      <span className="eu-score-value">
        <Star size={17} strokeWidth={1.5} aria-hidden="true" />
        {score === null ? '暂无评分' : <><strong className="mono">{score.toFixed(1)}</strong><span className="mono"> / 5</span></>}
      </span>
      {count > 0 && <span className="eu-muted">本地演示 · <span className="mono">{count}</span> 条评价</span>}
    </div>
  );
}

export function EntityHeader({ entity, reviews = [], saved = false, onFavorite, onMap }) {
  const [copy, setCopy] = useState('');
  const count = reviews.length;
  const score = count ? reviews.reduce((total, review) => total + review.rating, 0) / count : null;
  const badge = entity.demo ? '演示' + (categoryLabels[entity.category] ?? '资料')
    : entity.official && entity.category === 'system' ? '官方系统'
    : categoryLabels[entity.category] ?? '词条';

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(entity.email);
      setCopy('success');
    } catch {
      setCopy('manual');
    }
  }

  return (
    <header className="eu-header">
      <div className="eu-identity">
        <div>
          <span className="eu-kind">{badge}</span>
          {entity.code && <span className="eu-code mono">{entity.code}</span>}
          <h2>{entity.title}</h2>
          {entity.subtitle && <p className="eu-subtitle">{entity.subtitle}</p>}
        </div>
        {onFavorite && <button type="button" className="button button--secondary eu-save" aria-pressed={saved} onClick={onFavorite}>
          <Bookmark size={16} strokeWidth={1.5} aria-hidden="true" />{saved ? '已收藏' : '收藏'}
        </button>}
      </div>
      <Score score={score} count={count} />
      {(entity.source || entity.email || entity.map) && <div className="eu-actions">
        {entity.source && <a className={'button ' + (entity.official && !entity.demo ? 'button--primary' : 'button--secondary')} href={entity.source.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />{entity.official && !entity.demo ? '直达官网' : '查看来源'}
        </a>}
        {entity.email && <button type="button" className="button button--secondary" onClick={copyEmail}><Mail size={16} strokeWidth={1.5} aria-hidden="true" />{entity.demo ? '复制示例邮箱' : '复制邮箱'}</button>}
        {entity.map && onMap && <button type="button" className="button button--secondary" onClick={event => onMap(entity.map, event.currentTarget)}><MapPin size={16} strokeWidth={1.5} aria-hidden="true" />在地图查看</button>}
      </div>}
      {copy === 'success' && <p className="eu-feedback" role="status">邮箱已复制。</p>}
      {copy === 'manual' && <label className="eu-field">可手动复制的邮箱<input readOnly value={entity.email} onFocus={event => event.currentTarget.select()} /></label>}
    </header>
  );
}

function SectionHeader({ id, title, meta, action }) {
  return <div className="eu-section-head"><div><h3 id={id}>{title}</h3>{meta && <p>{meta}</p>}</div>{action}</div>;
}

function ReviewForm({ entity, review, onSave, onCancel }) {
  const ratingName = useId();
  const verdictName = useId();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [verdict, setVerdict] = useState(review?.verdict ?? '');
  const [content, setContent] = useState(review?.text ?? '');
  const [tags, setTags] = useState(review?.tags ?? []);
  const [error, setError] = useState('');
  const choices = entity.category === 'system' ? reviewChoices.system : entity.category === 'building' ? reviewChoices.place : reviewChoices.other;
  const options = [...new Set([...choices, ...tags])];

  function toggleTag(tag) {
    setTags(current => current.includes(tag) ? current.filter(item => item !== tag) : current.length < 3 ? [...current, tag] : current);
  }

  function submit(event) {
    event.preventDefault();
    if (!rating || !content.trim()) {
      setError('请选择评分并填写一条短评。');
      return;
    }
    if (!onSave({ rating, text: content.trim(), tags, verdict })) setError('暂时无法保存这条评价。');
  }

  return <form className="eu-editor eu-review-form" onSubmit={submit}>
    <fieldset>
      <legend>评分 <span className="eu-muted">必填</span></legend>
      <div className="eu-rating-set">
        {[1, 2, 3, 4, 5].map(value => (
          <label key={value}>
            <input type="radio" name={ratingName} value={value} checked={rating === value} onChange={() => { setRating(value); setError(''); }} />
            <span><Star size={15} strokeWidth={1.5} aria-hidden="true" />{value} 分</span>
          </label>
        ))}
      </div>
    </fieldset>
    <fieldset>
      <legend>体验结论</legend>
      <div className="eu-type-set">
        {[['', '不署标签'], ['recommend', '推荐'], ['avoid', '避坑提醒']].map(([value, label]) => (
          <label key={value}><input type="radio" name={verdictName} value={value} checked={verdict === value} onChange={() => setVerdict(value)} /><span>{label}</span></label>
        ))}
      </div>
    </fieldset>
    <div className="eu-review-tag-picker">
      <span>体验标签 <span className="eu-muted">可选 3 项</span></span>
      <div className="eu-chips">
        {options.map(tag => <button key={tag} type="button" className="eu-chip" aria-pressed={tags.includes(tag)} disabled={tags.length >= 3 && !tags.includes(tag)} onClick={() => toggleTag(tag)}>{tag}</button>)}
      </div>
    </div>
    <label className="eu-field">短评<textarea rows={3} maxLength={200} value={content} onChange={event => { setContent(event.target.value); setError(''); }} placeholder="分享具体体验，或提醒下一位同学留意什么。" /></label>
    {error && <p className="detail-note detail-note--danger" role="alert">{error}</p>}
    <div className="eu-actions"><button className="button button--primary" type="submit">{review ? '保存修改' : '提交评价'}</button><button className="button button--ghost" type="button" onClick={onCancel}>取消</button></div>
  </form>;
}

export function ReviewList({ entity, reviews, role, onAdd, onRemove, onIdentify }) {
  const headingId = useId();
  const [editor, setEditor] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [status, setStatus] = useState('');
  const permissions = review => canEdit(review.author, role);
  const tags = [...new Set(reviews.flatMap(review => review.tags ?? []))];
  const sorted = [...reviews].sort((a, b) => b.date.localeCompare(a.date));
  const editing = reviews.find(review => review.id === editor);

  function save(fields) {
    const result = onAdd(fields, editing?.id);
    if (!result) return false;
    setStatus(editing ? '评价已修改。' : '评价已提交。');
    setEditor(null);
    return true;
  }

  return (
    <section className="eu-surface eu-review-section" aria-labelledby={headingId}>
      <SectionHeader id={headingId} title="体验与短评" meta="示例评价与本机提交记录"
        action={<button className="button button--secondary" type="button" onClick={event => role === 'guest' ? onIdentify?.(event.currentTarget) : setEditor('new')}>写短评</button>} />
      {tags.length > 0 && <ul className="eu-tags" aria-label="体验标签" tabIndex={0}>{tags.map(tag => <li className="eu-chip" key={tag}>{tag}</li>)}</ul>}
      {status && <p className="eu-feedback" role="status">{status}</p>}
      {editor && <ReviewForm key={editor} entity={entity} review={editing} onSave={save} onCancel={() => setEditor(null)} />}
      {sorted.length ? <ul className="eu-reviews">{sorted.map(review => (
        <li key={review.id} className="eu-review">
          <div className="eu-review-meta"><strong>{review.author.label}</strong><time dateTime={review.date}>{review.date}</time>{review.verdict && <span className="eu-chip">{review.verdict === 'recommend' ? '推荐' : '避坑提醒'}</span>}<span className="eu-review-rating mono"><Star size={13} strokeWidth={1.5} aria-hidden="true" />{review.rating} / 5</span></div>
          <p>{review.text}</p>
          {(review.tags?.length > 0 || permissions(review)) && <div className="eu-review-tail">
            {review.tags?.length > 0 && <div className="eu-chips">{review.tags.map(tag => <span className="eu-chip" key={tag}>{tag}</span>)}</div>}
            {permissions(review) && (removing === review.id
              ? <div className="eu-actions"><button type="button" className="button button--secondary" onClick={() => { onRemove(review.id); setRemoving(null); setStatus('评价已删除。'); }}>确认删除</button><button type="button" className="button button--ghost" onClick={() => setRemoving(null)}>取消</button></div>
              : <div className="eu-actions"><button type="button" className="button button--ghost" onClick={() => setEditor(review.id)}>编辑短评</button><button type="button" className="button button--ghost" onClick={() => setRemoving(review.id)}>删除短评</button></div>)}
          </div>}
        </li>
      ))}</ul> : <p className="eu-empty">这里还没有评价。</p>}
    </section>
  );
}

const postLabels = { question: '求助', experience: '经验', warning: '避坑', correction: '纠错' };

function RelatedActivity({ entity, posts, onOpenPost, onPublish }) {
  const id = useId();
  const related = [...posts].sort((first, second) => (second.createdAt ?? second.date).localeCompare(first.createdAt ?? first.date));
  return <section className="eu-surface" aria-labelledby={id}>
    <SectionHeader id={id} title="关联动态" meta={related.length + ' 条与此词条相关的讨论'}
      action={<button type="button" className="button button--primary" onClick={event => onPublish(entity.id, event.currentTarget)}><Plus size={15} aria-hidden="true" />发布动态</button>} />
    {related.length ? <ul className="eu-link-list">{related.map(post => <li key={post.id}>
      <button type="button" onClick={event => onOpenPost(post, event.currentTarget)}>
        <span><span className="eu-link-meta">{postLabels[post.kind]} · {post.author.label} · <span className="mono">{post.replies?.length ?? 0}</span> 条回复</span><strong>{post.title}</strong><small>{post.summary}</small></span>
        <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </li>)}</ul> : <p className="eu-empty">这个词条还没有相关动态。也可以从这里发起提问。</p>}
  </section>;
}

export function EntityDetail({ entity, store, onMap, onOpenPost, onPublish, onIdentify }) {
  const wikiId = useId();
  const reviews = store.reviews.filter(review => review.entityId === entity.id);
  const posts = store.posts.filter(post => post.entityIds.includes(entity.id));

  return <article className="eu-detail">
    <EntityHeader key={entity.id} entity={entity} reviews={reviews} saved={store.favorites.has(entity.id)} onFavorite={() => store.toggleFavorite(entity.id)} onMap={onMap} />
    <section className="eu-surface eu-wiki" aria-labelledby={wikiId}>
      <SectionHeader id={wikiId} title="核心资料" meta={entity.demo ? '演示内容 · 位置和安排请以学校通知为准' : '办事步骤与参考来源'} />
      <div className="eu-answer"><strong>直接答案</strong><p>{entity.summary}</p></div>
      {entity.steps?.length > 0 && <div className="eu-wiki-block"><h4>操作步骤</h4><ol>{entity.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></div>}
      {entity.done && <p className="eu-done"><strong>完成标志</strong> {entity.done}</p>}
      {entity.help && <div className="eu-wiki-block"><h4>办不成怎么办</h4><p>{entity.help}</p></div>}
      {(entity.source || entity.verifiedAt) && <div className="eu-source">
        {entity.source && <span>资料来源 <a href={entity.source.url} target="_blank" rel="noopener noreferrer">{entity.source.label}</a></span>}
        {entity.verifiedAt && <span>核验 <time dateTime={entity.verifiedAt}>{entity.verifiedAt}</time></span>}
      </div>}
    </section>
    <ReviewList entity={entity} reviews={reviews} role={store.role} onAdd={(fields, id) => store.addReview(entity.id, fields, id)} onRemove={store.removeReview} onIdentify={onIdentify} />
    <RelatedActivity entity={entity} posts={posts} onOpenPost={onOpenPost} onPublish={onPublish} />
  </article>;
}

const recommendedIds = ['ebridge', 'lmo', 'registration', 'card', 'wifi'];

export function PublishEditor({ entities, catalog = entityById, searchCatalog = searchEntities, initialIds = [], initialTitle = '', draft, onSubmit, onCancel }) {
  const [title, setTitle] = useState(draft?.title ?? initialTitle);
  const [kind, setKind] = useState(kinds.some(([id]) => id === draft?.kind) ? draft.kind : 'question');
  const [body, setBody] = useState(draft?.body ?? '');
  const [ids, setIds] = useState(() => Array.from(new Set(draft?.entityIds ?? initialIds)).filter(id => catalog.has(id)));
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const searchRef = useRef(null);
  const titleRef = useRef(null);
  const bodyRef = useRef(null);
  const selected = ids.map(id => catalog.get(id)).filter(Boolean);
  const suggestions = query.trim() ? searchCatalog(query.trim()) : recommendedIds.map(id => catalog.get(id)).filter(Boolean);
  const results = (suggestions.length || query.trim() ? suggestions : entities).filter(entity => !ids.includes(entity.id)).slice(0, 5);

  function attach(entity) {
    setIds(current => current.includes(entity.id) ? current : [...current, entity.id]);
    setQuery('');
    setError('');
    searchRef.current?.focus();
  }

  function submit(event) {
    event.preventDefault();
    if (!ids.length) {
      setError('请先关联至少 1 个资料词条。');
      searchRef.current?.focus();
      return;
    }
    if (Array.from(title.trim()).length < 2) {
      setError('请填写至少 2 个字的标题。');
      titleRef.current?.focus();
      return;
    }
    if (!body.trim()) {
      setError('请补充动态正文。');
      bodyRef.current?.focus();
      return;
    }
    if (!onSubmit({ kind, title: title.trim(), body: body.trim(), entityIds: ids })) setError('暂时无法保存，请检查内容后重试。');
  }

  return <form className="eu-editor eu-publish" onSubmit={submit} noValidate>
    <fieldset className="eu-picker">
      <legend>关联资料词条 <span className="eu-muted">至少 1 个</span></legend>
      {selected.length > 0 && <ul className="eu-selected" aria-label="已关联词条">{selected.map(entity => <li key={entity.id}>
        <span>{entity.code ? entity.code + ' · ' : ''}{entity.title}</span>
        <button type="button" aria-label={'移除 ' + entity.title} onClick={() => setIds(current => current.filter(id => id !== entity.id))}><X size={15} aria-hidden="true" /></button>
      </li>)}</ul>}
      <label className="eu-picker-search"><Search size={16} strokeWidth={1.5} aria-hidden="true" /><input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索系统、楼宇、教师或办事流程" aria-label="搜索关联词条" onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (query.trim() && results[0]) attach(results[0]); } }} /></label>
      {results.length > 0 && <ul className="eu-picker-results" aria-label={query.trim() ? '可关联词条搜索结果' : '常用词条'}>{results.map(entity => <li key={entity.id}>
        <button type="button" onClick={() => attach(entity)}><Plus size={14} aria-hidden="true" />{entity.title}</button>
      </li>)}</ul>}
      {query.trim() && !results.length && <p className="eu-muted" role="status">没有找到可添加的词条，试试楼宇缩写或系统名。</p>}
      {selected.length > 0 && <div className="eu-wiki-preview" aria-live="polite"><strong>一句话 Wiki</strong>{selected.map(entity => <p key={entity.id}><b>{entity.title}</b> {entity.summary}</p>)}</div>}
    </fieldset>
    <fieldset>
      <legend>动态类型</legend>
      <div className="eu-type-set">{kinds.map(([id, label]) => <label key={id}><input type="radio" name="activity-kind" value={id} checked={kind === id} onChange={() => setKind(id)} /><span>{label}</span></label>)}</div>
    </fieldset>
    <label className="eu-field">标题<input ref={titleRef} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} placeholder="写清楚你想问什么，或分享了什么" /></label>
    <label className="eu-field">正文<textarea ref={bodyRef} rows={6} maxLength={2000} value={body} onChange={event => setBody(event.target.value)} placeholder={kind === 'question' ? '说说遇到的情况、已经试过的方法，以及还卡在哪里。' : '补充具体情境和可执行的建议。'} /></label>
    {error && <p className="detail-note detail-note--danger" role="alert">{error}</p>}
    <div className="eu-actions"><button className="button button--primary" type="submit">{draft?.id ? '保存修改' : '发布动态'}</button><button type="button" className="button button--ghost" onClick={onCancel}>取消</button></div>
  </form>;
}

function ProfileLink({ entity, caption, onOpenEntity }) {
  return <button type="button" onClick={event => onOpenEntity(entity, event.currentTarget)}>
    <span><strong>{entity.title}</strong><small>{caption}</small></span><ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
  </button>;
}

export function Profile({ store, onOpenEntity, onOpenPost, onChecklist, onIdentify, onReset }) {
  const catalog = store.entityById ?? entityById;
  const favorites = [...store.favorites].map(id => catalog.get(id)).filter(Boolean);
  const authorId = demoAuthors[store.role]?.id;
  const ownReviews = store.reviews.filter(review => review.author.id === authorId && catalog.has(review.entityId));
  const posts = store.posts.filter(post => post.author.id === authorId);
  const allTasks = new Set(stages.flatMap(stage => stage.guideIds));
  const finished = [...store.checked].filter(id => allTasks.has(id)).length;
  const identity = store.role === 'guest' ? '未登录' : store.role === 'moderator' ? '模拟版主' : '模拟西浦学生';

  return <div className="eu-profile">
    <header className="eu-profile-head"><p className="eu-kicker">个人空间</p><h1>我的</h1><p>管理收藏、评价和入学任务。</p></header>
    <section className="eu-surface eu-account" aria-labelledby="identity-title">
      <SectionHeader id="identity-title" title="身份认证"
        action={<button className="button button--secondary" type="button" onClick={event => onIdentify(event.currentTarget)}>{store.role === 'guest' ? '体验身份切换' : '切换身份'}</button>} />
      <dl><div><dt>社区身份</dt><dd>{identity}</dd></div><div><dt>西浦邮箱</dt><dd>{store.role === 'guest' ? '未认证' : '模拟身份 · 未验证实际邮箱'}</dd></div></dl>
    </section>
    <section className="eu-surface eu-progress-card" aria-labelledby="profile-checklist">
      <SectionHeader id="profile-checklist" title="任务清单进度" meta={'已完成 ' + finished + ' / ' + allTasks.size + ' 项'}
        action={<button type="button" className="button button--secondary" onClick={event => onChecklist(event.currentTarget)}>打开清单</button>} />
      <progress value={finished} max={allTasks.size} aria-label="总任务完成进度" />
    </section>
    <div className="eu-profile-grid">
      <section className="eu-surface" aria-labelledby="my-favorites">
        <SectionHeader id="my-favorites" title="我的收藏" meta={favorites.length + ' 个词条'} />
        {favorites.length ? <ul className="eu-link-list">{favorites.map(entity => <li key={entity.id}><ProfileLink entity={entity} caption={categoryLabels[entity.category]} onOpenEntity={onOpenEntity} /></li>)}</ul> : <p className="eu-empty">在词条页点收藏，便能从这里快速打开。</p>}
      </section>
      <section className="eu-surface" aria-labelledby="my-reviews">
        <SectionHeader id="my-reviews" title="我的评价" meta={ownReviews.length + ' 条短评'} />
        {ownReviews.length ? <ul className="eu-link-list">{ownReviews.map(review => <li key={review.id}><ProfileLink entity={catalog.get(review.entityId)} caption={review.rating + '/5 · ' + review.text} onOpenEntity={onOpenEntity} /></li>)}</ul> : <p className="eu-empty">你发布的评分和短评会显示在这里。</p>}
      </section>
    </div>
    <section className="eu-surface" aria-labelledby="my-posts">
      <SectionHeader id="my-posts" title="我的动态" meta={posts.length + ' 条动态'} />
      {posts.length ? <ul className="eu-link-list">{posts.map(post => <li key={post.id}><button type="button" onClick={event => onOpenPost(post, event.currentTarget)}><span><strong>{post.title}</strong><small>{postLabels[post.kind]} · {post.date}</small></span><ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" /></button></li>)}</ul> : <p className="eu-empty">你发布的提问和经验会显示在这里。</p>}
    </section>
    <button type="button" className="button button--ghost eu-reset" onClick={event => onReset(event.currentTarget)}><Clock3 size={15} strokeWidth={1.5} aria-hidden="true" />重置本机演示数据</button>
  </div>;
}
