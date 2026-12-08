import { Bookmark, ChevronRight, MessageCircle, Plus, ThumbsUp, Trash2 } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import './my-posts.css';

const postFilters = [
  { id: 'all', label: '全部' },
  { id: 'question', label: '提问求助' },
  { id: 'experience', label: '经验分享' },
  { id: 'correction', label: '词条纠错' },
];
const kindLabels = { question: '提问求助', experience: '经验分享', warning: '经验分享', correction: '词条纠错' };
const shortEntityNames = { ebridge: 'e-Bridge', lmo: 'LMO', timetable: '查课表', classroom: '找教室', coursework: '交作业', wifi: '校园网', card: '校园卡', library: '图书馆' };
const timeFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function postTimestamp(post) {
  const rawValue = post.createdAt || post.date;
  const dateTime = rawValue && /^\d{4}-\d\d-\d\d$/u.test(rawValue) ? `${rawValue}T00:00:00+08:00` : rawValue;
  const milliseconds = Date.parse(dateTime);
  return Number.isFinite(milliseconds) ? milliseconds : 0;
}

function PostTime({ post }) {
  const value = post.createdAt || post.date;
  const milliseconds = postTimestamp(post);
  if (!milliseconds) return null;
  const text = /^\d{4}-\d\d-\d\d$/u.test(value) ? value : timeFormatter.format(milliseconds);
  return <time className="my-post-numbers" dateTime={value}>{text.replaceAll('-', '.')}</time>;
}

function PostCount({ icon, label, value }) {
  return <span className="my-post-count my-post-numbers" title={label}><Icon as={icon} size={13} /><span className="sr-text">{label} </span>{value}</span>;
}

function MyPostRow({ post, store, confirming, onAskDelete, onCancel, onDelete, onOpen }) {
  const nameId = useId();
  const trash = useRef(null);
  const cancel = useRef(null);
  const restoreTrash = useRef(false);
  const entities = post.entityIds.map(id => entityById.get(id)).filter(Boolean);
  const solved = post.status === 'resolved' || Boolean(post.bestReplyId || post.bestAnswer);
  const preview = (post.summary || post.body || '').replace(/\s+/gu, ' ').trim();
  const canDelete = store.canDeleteFeed(post.id);

  useLayoutEffect(() => {
    if (confirming) cancel.current?.focus({ preventScroll: true });
    else if (restoreTrash.current) {
      restoreTrash.current = false;
      trash.current?.focus({ preventScroll: true });
    }
  }, [confirming]);

  function cancelWithFocus() {
    restoreTrash.current = true;
    onCancel();
  }

  return (
    <li className="my-post-row">
      <button className="my-post-open" type="button" aria-labelledby={`${nameId}-title`} aria-describedby={`${nameId}-meta ${nameId}-counts`} onClick={event => onOpen({ type: 'feed', id: post.id }, event.currentTarget)}>
        <span className="my-post-meta" id={`${nameId}-meta`}>
          <span className="my-post-kind">{kindLabels[post.kind] ?? '动态'}</span>
          <span>{post.anonymous ? '认证匿名发布' : '公开'}</span>
          {post.kind === 'question' && <span className={solved ? 'my-post-resolved' : ''}>{solved ? '已解决' : '待解答'}</span>}
          <PostTime post={post} />
        </span>
        <span className="my-post-content"><strong id={`${nameId}-title`}>{post.title}</strong>{preview && <span>{preview}</span>}</span>
        <span className="my-post-footer">
          <span className="my-post-entities">
            {entities.slice(0, 2).map(entity => <span key={entity.id} className="my-post-tag" title={entity.title}>#{shortEntityNames[entity.id] || entity.code || entity.title}</span>)}
            {entities.length > 2 && <span className="my-post-tag my-post-numbers" title={`另有 ${entities.length - 2} 条关联词条`}>+{entities.length - 2}</span>}
          </span>
          <span className="my-post-counters" id={`${nameId}-counts`}>
            <PostCount icon={ThumbsUp} label="点赞" value={store.getVoteCount('post', post.id)} />
            <PostCount icon={Bookmark} label="收藏" value={store.getPostFavoriteCount(post.id)} />
            <PostCount icon={MessageCircle} label="评论" value={post.replies.length} />
          </span>
        </span>
        <Icon as={ChevronRight} className="my-post-arrow" size={15} />
      </button>
      {canDelete && !confirming && <button ref={trash} type="button" className="my-post-trash" aria-label={`删除「${post.title}」`} title="删除动态" onClick={onAskDelete}><Icon as={Trash2} size={16} /></button>}
      {canDelete && confirming && (
        <div className="my-post-confirmation" role="group" aria-label="删除动态确认"
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onCancel(); }}
          onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancelWithFocus(); } }}>
          <span>确认删除？</span>
          <button ref={cancel} type="button" className="ui-button" onClick={cancelWithFocus}>取消</button>
          <button type="button" className="ui-button my-post-confirm-delete" onClick={onDelete}>确认删除</button>
        </div>
      )}
    </li>
  );
}

export function MyPosts({ store, onOpen }) {
  const [filter, setFilter] = useState('all');
  const [confirmation, setConfirmation] = useState(null);
  const [feedback, setFeedback] = useState('');
  const heading = useRef(null);
  const posts = store.identity.verified ? [...store.myFeeds].sort((first, second) => postTimestamp(second) - postTimestamp(first)) : [];
  const visible = filter === 'all' ? posts : posts.filter(post => post.kind === filter || (filter === 'experience' && post.kind === 'warning'));

  function remove(id) {
    const deleted = store.deleteFeed(id);
    setConfirmation(null);
    setFeedback(deleted ? '动态已删除。' : '未能删除这条动态。');
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <section className="panel my-posts" aria-labelledby="my-posts-title">
      <div className="passport-panel-header"><h2 id="my-posts-title" ref={heading} tabIndex={-1}><Icon as={MessageCircle} size={17} />我发布的动态</h2><span className="my-post-numbers" role="status">{posts.length} 条</span></div>
      {posts.length ? <>
        <div className="my-post-filters" role="group" aria-label="筛选我发布的动态">
          {postFilters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => { setFilter(item.id); setConfirmation(null); }}>{item.label}</button>)}
        </div>
        {visible.length ? <ul className="my-post-list">{visible.map(post => (
          <MyPostRow key={post.id} post={post} store={store} onOpen={onOpen} confirming={confirmation === post.id} onAskDelete={() => { setConfirmation(post.id); setFeedback(''); }} onCancel={() => setConfirmation(current => current === post.id ? null : current)} onDelete={() => remove(post.id)} />
        ))}</ul> : <p className="my-post-empty">此类型还没有动态。<button type="button" className="passport-text-action" onClick={() => setFilter('all')}>查看全部</button></p>}
      </> : <div className="my-post-empty">
        <p>{store.identity.verified ? '发布动态后，可以在这里查看和管理。' : '完成西浦邮箱认证后，可查看和管理自己的动态。'}</p>
        <button type="button" className="ui-button ui-button--primary" onClick={event => onOpen({ type: 'publish' }, event.currentTarget)}><Icon as={Plus} size={16} />去发布第一条动态</button>
      </div>}
      <p role="status" className={feedback ? 'my-post-feedback' : 'sr-text'}>{feedback}</p>
    </section>
  );
}
