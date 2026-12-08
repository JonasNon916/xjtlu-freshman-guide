import { Fragment, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { boards, campuses, currentYear, formatYear, postHref, suggestPosts, wikiPosts } from './forum-data.js';
import { canAdopt } from './forum-store.js';

const template = '我想解决：\n我已经试过：\n我还卡在：';
const composeKinds = [['question', '求助提问'], ['experience', '经验分享'], ['correction', '词条纠错']];
const interfaceLabels = ['Timetable Plus', 'Timetable', 'My Courses', 'Opening Hours', 'Academic Records', 'Dashboard', 'AMS', 'EAP'];
const interfaceTokens = `\\b(${interfaceLabels.join('|')}|[A-Z]{1,4}\\d{2,4})\\b`;
const tokensInText = new RegExp(interfaceTokens, 'g');
const isToken = new RegExp(`^${interfaceTokens}$`);
const wikiById = new Map(wikiPosts.map(post => [post.id, post]));

function TextWithKeys({ text }) {
  return text.split(tokensInText).map((part, index) => isToken.test(part)
    ? <kbd key={index}>{part}</kbd>
    : <Fragment key={index}>{part}</Fragment>);
}

export function Panel({ open, onClose, onCloseAutoFocus, title, description, variant = 'drawer', focusReplies = false, children }) {
  const titleRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      const replies = focusReplies ? scrollRef.current?.querySelector('[data-discussion]') : null;
      if (replies) {
        replies.scrollIntoView({ block: 'start' });
        replies.focus({ preventScroll: true });
        return;
      }
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      titleRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, title, variant, focusReplies]);

  return (
    <Dialog.Root open={open} onOpenChange={isOpen => { if (!isOpen) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="panel-overlay" />
        <Dialog.Content
          className={`panel panel--${variant}`}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <div className="panel-header">
            <div>
              <Dialog.Title ref={titleRef} tabIndex={-1} className="panel-title">{title}</Dialog.Title>
              {description && <Dialog.Description className="panel-description">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="button button--ghost panel-close" aria-label="关闭">
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div ref={scrollRef} className="panel-scroll">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DateText({ value }) {
  return value ? <time dateTime={value} className="tabular">{value}</time> : <span>待核验</span>;
}

function Scope({ post }) {
  return <p className="scope-line"><span className="tabular">{formatYear(post.year)}</span><span>{post.scope || post.guide?.scope || '西浦本科大一新生'}</span><span>{post.campus}</span></p>;
}

function WikiArticle({ post }) {
  const { guide } = post;
  return (
    <>
      <section className="direct-answer" aria-label="直接答案"><strong>直接答案</strong><p>{post.summary}</p></section>
      <Scope post={post} />
      <section className="detail-block">
        <h3>怎么做</h3>
        <ol className="detail-steps">
          {guide.steps.map(step => <li key={step}><TextWithKeys text={step} /></li>)}
        </ol>
      </section>
      <section className="detail-note detail-note--success"><h3>完成标志</h3><p>{guide.done}</p></section>
      <section className="detail-note detail-note--danger"><h3>办不成怎么办</h3><p>{guide.help}</p></section>
      <section className="detail-block">
        <h3>信息依据</h3>
        <dl className="detail-facts">
          <dt>官方来源</dt><dd><a className="source-link" href={guide.source.url} target="_blank" rel="noopener noreferrer">{guide.source.label}</a></dd>
          <dt>核验日期</dt><dd><DateText value={post.verifiedAt} /></dd>
          <dt>维护组</dt><dd>{post.author.label}</dd>
        </dl>
        <details className="detail-more">
          <summary>更多说明</summary>
          <p>{post.more || guide.more || '涉及注册窗口、办理地点及其他个人安排时，请对照当学年的校方通知。如发现变动，可以在下方补充来源。'}</p>
        </details>
      </section>
    </>
  );
}

function UserArticle({ post }) {
  const lines = (post.body || post.summary).split(/\n+/).map(line => line.trim()).filter(Boolean);
  return (
    <>
      <p className="scope-line community-lead"><strong>{post.author.label}</strong>{post.campus && post.campus !== '通用' && <span>{post.campus}</span>}<DateText value={post.date} /></p>
      <section className="detail-block post-body" aria-label="帖子正文">
        {lines.map((line, index) => {
          const labelled = /^(我想解决|我已经试过|我还卡在)[：:]\s*(.*)$/u.exec(line);
          if (labelled && !labelled[2]) return null;
          return <p key={index}>{labelled && <strong>{labelled[1]}：</strong>}<TextWithKeys text={labelled?.[2] ?? line} /></p>;
        })}
      </section>
    </>
  );
}

function Reply({ reply, pinned, mayAdopt, voted, onVote, onBest, votePrompt }) {
  return (
    <article className={`reply${pinned ? ' reply--best' : ''}`} aria-label={pinned ? '最佳答案' : undefined}>
      <div className="reply-meta">
        {pinned && <span className="status-label status-label--success">最佳答案</span>}
        <strong>{reply.author.label}</strong><DateText value={reply.date} />
      </div>
      <p><TextWithKeys text={reply.text} /></p>
      <div className="reply-actions">
        <button type="button" className="button button--ghost" aria-pressed={voted} onClick={onVote}>{voted ? '已标有用' : '有用 +1'} <span className="tabular">{reply.votes}</span></button>
        {mayAdopt && <button type="button" className="button button--ghost" onClick={onBest}>{pinned ? '取消最佳答案' : '设为最佳答案'}</button>}
      </div>
      {votePrompt && <p className="form-hint" role="status">切换到模拟学生后可标记有用。</p>}
    </article>
  );
}

export function PostDetail({ post, role, checked, onToggleCheck, onReply, onVote, onBest, hasVote, onAskIdentity }) {
  const [replyText, setReplyText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copyState, setCopyState] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [votePrompt, setVotePrompt] = useState(null);
  const replyId = useRef(null);
  const wiki = post.kind === 'wiki';
  const mayAdopt = post.kind === 'question' && canAdopt(post, role);
  const best = post.replies.find(reply => reply.id === post.bestReplyId);
  const others = post.replies.filter(reply => reply.id !== best?.id);

  function vote(id) {
    if (role === 'guest') setVotePrompt({ replyId: id });
    else onVote(id);
  }

  async function copyLink() {
    const url = new URL(postHref(post), window.location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualUrl('');
      setCopyState('直达链接已复制。');
    } catch {
      setManualUrl(url);
      setCopyState('可选中下方链接手动复制。');
    }
  }

  function submitReply(event) {
    event.preventDefault();
    const clean = replyText.trim();
    if (!clean) {
      setFeedback('请填写回复内容。');
      replyId.current?.focus();
      return;
    }
    if (onReply(clean)) {
      setReplyText('');
      setFeedback('回复已发布。');
    }
  }

  function renderReply(reply, pinned = false) {
    return <Reply key={reply.id} reply={reply} pinned={pinned} mayAdopt={mayAdopt} voted={hasVote(reply.id)} onVote={() => vote(reply.id)} onBest={() => onBest(reply.id)} votePrompt={role === 'guest' && votePrompt?.replyId === reply.id} />;
  }

  return (
    <div className="post-detail">
      {post.year < currentYear && <p className="detail-note detail-note--warning">此帖发布于上一学年，流程与截止时间可能已变化。</p>}
      {post.nature === '学生经验' && <p className="detail-note detail-note--neutral">本帖为学生个人经验，不代表学校正式规定，选课/考勤/考试请以当学年校方通知为准。</p>}
      {wiki ? <WikiArticle post={post} /> : <UserArticle post={post} />}
      {best && renderReply(best, true)}
      <div className="detail-actions">
        <button type="button" className="button button--secondary" onClick={copyLink}>复制直达链接</button>
        <button type="button" className="button button--secondary" aria-pressed={hasVote()} onClick={() => vote()}>{hasVote() ? '已标有用' : '有用 +1'} <span className="tabular">{post.votes}</span></button>
        {wiki && onToggleCheck && <button type="button" className="button button--ghost" aria-pressed={checked?.has(post.id) || false} onClick={() => onToggleCheck(post.id)}>{checked?.has(post.id) ? '取消清单勾选' : '标记清单完成'}</button>}
      </div>
      {role === 'guest' && votePrompt && !votePrompt.replyId && <p className="form-hint" role="status">切换到模拟学生后可标记有用。</p>}
      {copyState && <p className="form-hint" role="status">{copyState}</p>}
      {manualUrl && <input className="detail-link-field" value={manualUrl} readOnly aria-label="可复制的直达链接" onFocus={event => event.currentTarget.select()} />}
      <section className="detail-block" data-discussion="" tabIndex={-1} aria-label={wiki ? '纠错与补充' : '讨论回复'}>
        <h3>{wiki ? '纠错与补充' : '讨论回复'} <span className="tabular">{post.replies.length}</span></h3>
        {others.length ? <div className="reply-list">{others.map(reply => renderReply(reply))}</div> : !best && <p className="form-hint">还没有{wiki ? '补充' : '回复'}。</p>}
        {role === 'guest' ? (
          <div className="reply-form">
            <p className="form-hint">游客可阅读。切换到模拟学生后可回复或标记有用。</p>
            {onAskIdentity && <button className="button button--secondary" type="button" onClick={onAskIdentity}>切换至模拟学生</button>}
          </div>
        ) : (
          <form className="reply-form" onSubmit={submitReply}>
            <label className="form-field">{wiki ? '补充内容或指出错误' : '写一条回复'}<textarea ref={replyId} rows={3} value={replyText} maxLength={1200} onChange={event => { setReplyText(event.target.value); setFeedback(''); }} placeholder={wiki ? '说明哪里需要调整，可附上校方来源。' : '写下能帮助题主的下一步。'} /></label>
            <button type="submit" className="button button--primary">{wiki ? '提交补充' : '发表回复'}</button>
            {feedback && <p className="form-hint" role="status">{feedback}</p>}
          </form>
        )}
      </section>
    </div>
  );
}

export function Composer({ title: prefill = '', draft, posts, onSubmit, onOpenPost, defaultBoard }) {
  const [title, setTitle] = useState(draft?.title ?? prefill);
  const [board, setBoard] = useState(draft?.board ?? defaultBoard ?? boards[0]);
  const [campus, setCampus] = useState(draft?.campus ?? '通用');
  const [kind, setKind] = useState(draft?.kind ?? 'question');
  const [body, setBody] = useState(draft?.body ?? template);
  const [error, setError] = useState('');
  const titleRef = useRef(null);
  const bodyRef = useRef(null);
  const related = [...title.trim()].length >= 2 ? suggestPosts(posts, title.trim()) : [];

  function submit(event) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if ([...cleanTitle].length < 2) {
      setError('标题至少需要两个字。');
      titleRef.current?.focus();
      return;
    }
    if (!cleanBody.replace(/我想解决：|我已经试过：|我还卡在：|\s+/gu, '')) {
      setError('请填写正文。');
      bodyRef.current?.focus();
      return;
    }
    setError('');
    if (onSubmit({ title: cleanTitle, board, campus, kind, body: cleanBody }) === null) setError('暂时无法发布，请检查身份和表单后重试。');
  }

  return (
    <form className="panel-form" onSubmit={submit} noValidate>
      <label className="form-field">标题<input ref={titleRef} value={title} required maxLength={120} onChange={event => setTitle(event.target.value)} placeholder="例如，课表上的房间号该去哪里核对？" /></label>
      {related.length > 0 && (
        <section className="related-posts" aria-label="已有相关内容">
          <h3>可能已经有答案</h3>
          <ul>{related.map(post => <li key={post.id}>
            <button type="button" className="button button--ghost" onClick={event => onOpenPost(post, event.currentTarget, { title, board, campus, kind, body })}>{post.title}</button>
          </li>)}</ul>
        </section>
      )}
      <div className="form-row">
        <label className="form-field">版块<select value={board} onChange={event => setBoard(event.target.value)}>{boards.map(item => <option key={item}>{item}</option>)}</select></label>
        <label className="form-field">校区<select value={campus} onChange={event => setCampus(event.target.value)}>{campuses.map(item => <option key={item}>{item}</option>)}</select></label>
        <label className="form-field">帖子类型<select value={kind} onChange={event => setKind(event.target.value)}>{composeKinds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <label className="form-field">正文<textarea ref={bodyRef} value={body} required rows={7} maxLength={6000} onChange={event => setBody(event.target.value)} /></label>
      {error && <p className="detail-note detail-note--danger" role="alert">{error}</p>}
      <div className="detail-actions"><button type="submit" className="button button--primary">发布帖子</button></div>
    </form>
  );
}

export function StagePanel({ stage, checked, onToggle, onOpenPost, storageAvailable }) {
  const completed = stage.guideIds.filter(id => checked.has(id)).length;
  return (
    <div className="checklist-panel">
      <p className="scope-line" role="status">已完成 <span className="tabular">{completed}/{stage.guideIds.length}</span> 项</p>
      {!storageAvailable && <p className="detail-note detail-note--warning">浏览器无法保存勾选记录，刷新后会清空。</p>}
      <ul className="checklist-items">
        {stage.guideIds.map(id => {
          const post = wikiById.get(id);
          if (!post) return null;
          return <li key={id}>
            <label><input type="checkbox" checked={checked.has(id)} onChange={() => onToggle(id)} /><span>{post.title}</span></label>
            <button className="button button--ghost" type="button" aria-label={`查看：${post.title}`} onClick={event => onOpenPost(post, event.currentTarget)}>查看</button>
          </li>;
        })}
      </ul>
    </div>
  );
}

const systems = [
  { name: '教务系统', english: 'e-Bridge', url: 'https://ebridge.xjtlu.edu.cn/', task: '查课表、学籍或在校证明', taskEn: 'Timetables and registration records', path: '查课表看 Timetable；证明入口在 Academic Records。', pathEn: 'Open Timetable for classes or Academic Records for certificates.' },
  { name: '学习超市', english: 'Learning Mall Online', url: 'https://core.xjtlu.edu.cn/', task: '看课程资料、交作业', taskEn: 'Course materials and assignments', path: '打开对应课程，找资料或老师指定的作业入口。', pathEn: 'Open your course and look for materials or the assignment link.' },
  { name: '学校邮箱', english: 'University Email', url: 'https://mail.xjtlu.edu.cn/', task: '收学校和课程通知', taskEn: 'University and course notices', path: '登录查收件箱；找不到时同时查看垃圾邮件。', pathEn: 'Check your inbox and junk folder.' },
  { name: '学生一站式', english: 'One-Stop Student Service', url: 'https://www.xjtlu.edu.cn/zh/professional-services/student-affairs-office', task: '校园卡和学生服务咨询', taskEn: 'Campus cards and student enquiries', path: '在学生事务办公室页面找一站式学生服务中心。', pathEn: 'Find One-Stop Student Service on the Student Affairs page.' },
  { name: '图书馆', english: 'Library', url: 'https://lib.xjtlu.edu.cn/', task: '查馆藏与开放时间', taskEn: 'Library catalogue and hours', path: '在首页查馆藏，或查看 Opening Hours。', pathEn: 'Search the catalogue or check Opening Hours on the homepage.' },
  { name: '宿舍报修', english: 'Residence Maintenance', url: 'https://www.xjtlu.edu.cn/zh/campus-life/accommodation', task: '报修宿舍设施', taskEn: 'Report a residence repair', path: '按个人住宿通知，联系所在公寓物业或前台。', pathEn: 'Follow your accommodation notice to reach the local reception or maintenance team.' },
];

export function SystemsPanel() {
  return (
    <table className="system-table">
      <thead><tr><th scope="col">去哪儿</th><th scope="col">办什么事</th><th scope="col">进去看哪儿</th></tr></thead>
      <tbody>{systems.map(item => <tr key={item.english}>
        <th scope="row"><a className="source-link" href={item.url} target="_blank" rel="noopener noreferrer">{item.name}</a><small lang="en">{item.english}</small></th>
        <td>{item.task}<small lang="en">{item.taskEn}</small></td><td>{item.path}<small lang="en">{item.pathEn}</small></td>
      </tr>)}</tbody>
    </table>
  );
}
