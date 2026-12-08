import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Bookmark, MessageCircle, ThumbsUp, UserRound, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import { postPhoto } from './post-media.js';
import { PublicAuthor } from './PublicAuthor.jsx';

function DrawerGrip({ drawerRef, onClose }) {
  const gesture = useRef(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function start(event) {
    if (event.button !== 0 || gesture.current || !drawerRef.current) return;
    gesture.current = { id: event.pointerId, top: event.clientY, distance: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const current = gesture.current;
    if (current?.id !== event.pointerId) return;
    current.distance = Math.max(0, event.clientY - current.top);
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const drawer = drawerRef.current;
      if (gesture.current) drawer?.style.setProperty('--post-drag-offset', `${gesture.current.distance}px`);
    });
  }

  function end(event, cancelled = false) {
    const current = gesture.current;
    if (current?.id !== event.pointerId) return;
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const drawer = drawerRef.current;
    const distance = Math.max(current.distance, event.clientY - current.top);
    if (!cancelled && distance >= 72) {
      drawer?.style.setProperty('--post-exit-offset', `${distance}px`);
      onClose();
    }
    drawer?.style.removeProperty('--post-drag-offset');
  }

  return <div className="post-drawer-grip" aria-hidden="true" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={event => end(event, true)} onLostPointerCapture={event => end(event, true)}><span /></div>;
}

function ReplyActions({ reply, feed, store, requireAction, best, announce }) {
  const helpful = store.replyHelpfulIds.includes(reply.id);
  return (
    <div className="post-reply-actions">
      <button className="ui-button post-reply-helpful" type="button" aria-pressed={helpful} onClick={() => requireAction('helpful', () => store.toggleReplyHelpful(reply.id))}>
        <Icon as={ThumbsUp} size={14} /><span>{helpful ? '已标有用' : '有用'}</span><span className="post-digits">{store.getVoteCount('reply', reply.id)}</span>
      </button>
      {!best && store.canAdoptReply(feed.id) && <button type="button" className="ui-button" onClick={() => {
        if (store.adoptReply(feed.id, reply.id)) announce('已设为最佳答案。');
      }}>采纳为最佳答案</button>}
    </div>
  );
}

function EngagementButton({ icon, label, count, active, kind, pulse, onClick }) {
  return <button className={`post-engagement-button post-engagement-button--${kind}`} type="button" aria-label={`${label} ${count}`} aria-pressed={active} onClick={onClick}>
    <span key={pulse} className="post-engagement-icon" data-pop={active && pulse > 0 ? '' : undefined}><Icon as={icon} size={17} /></span>
    <span key={`count-${pulse}`} className="post-digits post-engagement-count" data-pop={active && pulse > 0 ? '' : undefined}>{count}</span>
  </button>;
}

function PostBody({ feed, store, requireAction, commentsRef, recentReplyId, flash, announce }) {
  const photo = postPhoto(feed);
  const best = feed.bestAnswer;
  const score = answer => store.getVoteCount('reply', answer.id) + (answer.author?.level >= 3 ? 2 : 0);
  const replies = feed.replies.filter(answer => answer.id !== best?.id).sort((a, b) => (
    Number(b.id === recentReplyId) - Number(a.id === recentReplyId) || score(b) - score(a)
  ));
  const experience = feed.kind === 'experience' || feed.kind === 'warning' || feed.nature === '学生经验';

  return <article className="post-story">
    {feed.archived && <p className="detail-callout detail-callout--warning">{feed.archiveNotice || '这是往届信息。办理前请核对本学年通知。'}</p>}
    {experience && <p className="post-experience-note">这是一位同学的个人经验。涉及课程和办理规则时，请核对校方通知。</p>}
    <p className="post-story-body">{feed.body}</p>
    {photo && <img className="post-story-photo" src={photo} alt={feed.mediaAlt || (feed.media === 'campus' ? '西浦中心楼外观' : '发布者附上的经验图片')} />}
    {best && <div className="detail-callout detail-callout--success post-best-answer">
      <strong>最佳答案</strong><PublicAuthor author={best.author} anonymous={best.anonymous} /><p>{best.text}</p>
      <ReplyActions reply={best} feed={feed} store={store} requireAction={requireAction} best announce={announce} />
    </div>}
    <section className="post-comments" ref={commentsRef} aria-labelledby="post-comments-heading">
      <h3 id="post-comments-heading">全部评论 <span className="post-digits">{feed.replies.length}</span></h3>
      {replies.length > 0 ? <ul className="post-comment-list">{replies.map(reply => (
        <li key={reply.id} className="post-comment" data-recent={flash === reply.id ? '' : undefined}>
          <div className="post-comment-content">
            <div className="post-comment-meta"><PublicAuthor author={reply.author} anonymous={reply.anonymous} />{reply.date && <time dateTime={reply.date}>{reply.date}</time>}</div>
            <p>{reply.text}</p><ReplyActions reply={reply} feed={feed} store={store} requireAction={requireAction} announce={announce} />
          </div>
        </li>
      ))}</ul> : <p className="post-comments-empty">{best ? '暂无其他评论。' : '还没有评论。'}</p>}
    </section>
  </article>;
}

export function PostDetail({ feed, store, onOpen, onClose, requireAction, titleRef, drawerRef, initialScroll, onScroll }) {
  const [reply, setReply] = useState('');
  const [editing, setEditing] = useState(false);
  const [anonymous, setAnonymous] = useState(store.profile?.defaultAnonymous ?? false);
  const [seenIdentity, setSeenIdentity] = useState(store.identity.id);
  const [commentId, setCommentId] = useState('');
  const [flash, setFlash] = useState('');
  const [notice, setNotice] = useState('');
  const [reactionPulse, setReactionPulse] = useState({ useful: 0, favorite: 0 });
  const input = useRef(null);
  const comments = useRef(null);
  const scroll = useRef(null);
  const writingIME = useRef(false);
  const helpful = store.helpfulIds.includes(feed.id);
  const saved = store.postFavoriteIds.includes(feed.id);
  const expanded = store.identity.verified && (editing || Boolean(reply));
  const canSend = store.identity.verified && Boolean(reply.trim());

  if (seenIdentity !== store.identity.id) {
    setSeenIdentity(store.identity.id);
    setAnonymous(store.profile?.defaultAnonymous ?? false);
  }

  const restoredScroll = useRef(initialScroll);
  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = restoredScroll.current ?? 0; }, []);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(''), 800);
    return () => window.clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [notice, commentId]);

  function showComments(animate = true) {
    const list = scroll.current;
    const start = comments.current;
    if (!list || !start) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({ top: list.scrollTop + start.getBoundingClientRect().top - list.getBoundingClientRect().top - 7, behavior: animate && !reduced ? 'smooth' : 'instant' });
  }

  function startReply(jump = false) {
    if (jump) showComments();
    requireAction('reply', () => {
      setEditing(true);
      requestAnimationFrame(() => {
        input.current?.focus({ preventScroll: true });
        if (jump) showComments();
      });
    });
  }

  function submit(event) {
    event.preventDefault();
    if (!reply.trim() || writingIME.current) return;
    requireAction('reply', () => {
      const result = store.addReply(feed.id, reply.trim(), { anonymous });
      if (!result) { setNotice('评论未保存，请重试。'); return; }
      setReply('');
      setCommentId(result.id);
      setFlash(result.id);
      setNotice('评论已发布');
      requestAnimationFrame(() => showComments(false));
    });
  }

  function engage(kind) {
    const favorite = kind === 'favorite';
    const action = favorite ? 'postFavorite' : 'helpful';
    const toggle = favorite ? store.togglePostFavorite : store.toggleHelpful;
    requireAction(action, () => {
      if (toggle(feed.id)) setReactionPulse(current => ({ ...current, [kind]: current[kind] + 1 }));
    });
  }

  return <>
    <header className="post-drawer-header">
      <DrawerGrip drawerRef={drawerRef} onClose={onClose} />
      <div className="post-drawer-title-row">
        <button className="close-button post-icon-control" type="button" aria-label="返回" onClick={onClose}><Icon as={ArrowLeft} size={20} /></button>
        <Dialog.Title ref={titleRef} tabIndex={-1}>{feed.title}</Dialog.Title>
        <button className="close-button post-icon-control post-desktop-close" type="button" aria-label="关闭帖子详情" onClick={onClose}><Icon as={X} size={20} /></button>
      </div>
      <Dialog.Description className="sr-text">帖子正文、关联词条与评论</Dialog.Description>
      <div className="post-author-row"><span className="post-author-avatar"><Icon as={UserRound} size={15} /></span><PublicAuthor author={feed.author} anonymous={feed.anonymous} />{feed.date && <time dateTime={feed.date}>{feed.date}</time>}</div>
      {!!feed.entityIds.length && <nav className="post-related-chips" aria-label="关联词条">
        {feed.entityIds.map(id => {
          const entity = entityById.get(id);
          return entity && <button type="button" className="post-topic-chip" key={id} onClick={() => onOpen({ type: 'entity', id })}>#{entity.code || entity.title}</button>;
        })}
      </nav>}
    </header>
    <div className="post-drawer-scroll" ref={scroll} onScroll={event => onScroll(event.currentTarget.scrollTop)}>
      <PostBody feed={feed} store={store} requireAction={requireAction} commentsRef={comments} recentReplyId={commentId} flash={flash} announce={setNotice} />
    </div>
    <form className="post-interactions" onSubmit={submit} onBlur={event => { if (!reply.trim() && !event.currentTarget.contains(event.relatedTarget)) setEditing(false); }}>
      <div className="post-notice" data-show={Boolean(notice) || undefined} role="status"><span key={commentId}>{notice}</span></div>
      {expanded && <div className="post-comment-tools">
        <label><input type="checkbox" role="switch" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />认证匿名发布</label>
        <button className="ui-button ui-button--primary post-send" type="submit" disabled={!canSend}>发送</button>
      </div>}
      <div className="post-interaction-bar">
        <input ref={input} className="post-comment-input" type="text" name="reply" maxLength={1000} autoComplete="off" aria-label="评论输入" placeholder="来说点什么吧！" value={reply} readOnly={!store.identity.verified}
          onFocus={() => { if (store.identity.verified) setEditing(true); }}
          onClick={() => { if (!store.identity.verified) startReply(); }}
          onChange={event => setReply(event.target.value)} onCompositionStart={() => { writingIME.current = true; }} onCompositionEnd={() => { writingIME.current = false; }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || writingIME.current) return;
            if (event.key === 'Enter' || (!store.identity.verified && (event.key.length === 1 || event.key === 'Process'))) {
              event.preventDefault();
              if (!store.identity.verified) startReply();
              else if (canSend) submit(event);
            }
          }}
        />
        <div className="post-engagement" role="group" aria-label="帖子互动">
          <EngagementButton icon={ThumbsUp} label="有用" kind="useful" count={store.getVoteCount('post', feed.id)} active={helpful} pulse={reactionPulse.useful} onClick={() => engage('useful')} />
          <EngagementButton icon={Bookmark} label="收藏" kind="favorite" count={store.getPostFavoriteCount(feed.id)} active={saved} pulse={reactionPulse.favorite} onClick={() => engage('favorite')} />
          <EngagementButton icon={MessageCircle} label="评论" kind="comments" count={feed.replies.length} onClick={() => startReply(true)} />
        </div>
      </div>
    </form>
  </>;
}
