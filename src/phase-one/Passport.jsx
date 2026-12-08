import { Award, BookMarked, BookOpenCheck, ChevronRight, ClipboardCheck, Compass, Eye, EyeOff, FilePenLine, LockKeyhole, MapPin, ShieldCheck, ThumbsUp, UserRound } from 'lucide-react';
import { useState } from 'react';
import { badges, levelProgress, levels } from './account.js';
import { checklist, entityById } from './data.js';
import { MyPosts } from './MyPosts.jsx';
import { Icon } from './Navigation.jsx';
import { stageProgress } from './Pages.jsx';
import './passport.css';

const badgeIcons = { onboarding: ClipboardCheck, map: Compass, wiki: BookOpenCheck, helpful: ThumbsUp };
const badgeRequirements = { onboarding: '完成四阶段入学清单', map: '发布地点评价', wiki: 'Wiki 建议获采纳', helpful: '内容收到有用标记' };
const levelByNumber = new Map(levels.map(level => [level.level, level]));
const privileges = {
  1: '可以发布、回复和评价，每天最多发布 3 条动态。首次完成邮箱认证获得 20 XP。',
  2: '可以发布带图经验、提交地图纠错，取消每日发帖数量上限。',
  3: '评价可获得更高权重，可以标记过期信息并佩戴 1 枚徽章。',
  4: '可以提交 Wiki 修改建议并佩戴 2 枚徽章。',
  5: '可以申请核心维护员角色。审核通过后，角色权限才生效。',
  6: '保留已解锁的贡献特权和 2 枚徽章栏位。',
};
const experienceSources = [
  ['首次完成邮箱认证', '+20 XP'],
  ['完成四阶段入学清单', '+30 XP'],
  ['发布一条不少于 20 字的有效评价', '+5 XP / 天内最多 +10 XP'],
  ['收到一个有用标记', '+3 XP / 天内最多 +30 XP'],
  ['回答被采纳为最佳答案', '+25 XP'],
  ['纠错被采纳', '+30 XP'],
];
const activityViews = [
  { id: 'favorites', label: '我的收藏', icon: BookMarked, empty: '收藏动态、词条、教师或地点后，可以在这里打开。' },
  { id: 'reviews', label: '我的地点评价', icon: MapPin, empty: '在地图写下地点体验后，评价会出现在这里。' },
];
const feedTypes = { question: '提问', experience: '经验分享', correction: '纠错', warning: '避坑经验' };
const levelTitle = label => label?.replace(/^Lv\.\d+\s+/u, '');

export function LevelBadge({ level }) {
  const meta = levelByNumber.get(level);
  if (!meta) return null;
  const tier = level <= 2 ? 'entry' : level <= 4 ? 'regular' : 'core';
  return <span className={`passport-level-badge passport-level-badge--${tier}`} title={levelTitle(meta.label)}>{`Lv.${level}`}</span>;
}

export function LevelRules() {
  return (
    <div className="passport-rules">
      <section aria-label="等级特权">
        <ul className="passport-rules-list">
          {levels.map(level => (
            <li key={level.level}>
              <div><LevelBadge level={level.level} /><strong>{levelTitle(level.label)}</strong><span className="passport-number">{Number.isFinite(level.max) ? `${level.min}–${level.max}` : `${level.min}+`} XP</span></div>
              <p>{privileges[level.level]}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="passport-xp-rules" aria-labelledby="passport-xp-rules">
        <h3 id="passport-xp-rules">如何获得经验值</h3>
        <dl>{experienceSources.map(([action, amount]) => <div key={action}><dt>{action}</dt><dd className="passport-number">{amount}</dd></div>)}</dl>
      </section>
    </div>
  );
}

function PassportIdentity({ profile, identity, store, onOpen, requireAction }) {
  const level = identity.verified ? profile?.level ?? identity.level : null;
  const xp = profile?.xp ?? 0;
  const progress = levelProgress(xp);
  const affiliation = [profile?.year != null ? `${profile.year} 级` : null, profile?.campus, profile?.school].filter(Boolean);
  const hasAffiliation = affiliation.length > 0;
  const name = profile?.nickname || identity.label;
  const hasReachedMax = level === 6;
  const next = hasReachedMax ? progress.floor : progress.next;
  const application = store.maintainerApplication;
  const applicationPending = application === 'pending' || application?.status === 'pending';
  const mayRequestRole = level >= 5 && !store.hasMaintainerRole && !applicationPending;
  const [applicationFeedback, setApplicationFeedback] = useState('');

  function requestRole() {
    requireAction('maintainerApplication', () => {
      const result = store.applyMaintainer();
      setApplicationFeedback(result === false || result?.ok === false ? '申请未提交，请稍后重试。' : '申请已提交，等待维护团队审核。');
    });
  }

  return (
    <section className="panel passport-identity" aria-labelledby="passport-identity-title">
      <div className="passport-identity-main">
        <span className="passport-avatar"><Icon as={UserRound} size={26} /></span>
        <div className="passport-name-group">
          <div className="passport-name-line"><h2 id="passport-identity-title">{name}</h2><LevelBadge level={level} /></div>
          <div className="passport-account-state">
            {identity.verified ? <span><Icon as={ShieldCheck} size={15} />西浦邮箱已认证</span> : <span><Icon as={LockKeyhole} size={14} />{identity.id === 'guest' ? '游客 · 未登录' : '尚未认证西浦邮箱'}</span>}
            {store.hasMaintainerRole && <span className="passport-maintainer-badge">维护员角色</span>}
          </div>
          {hasAffiliation && <p className="passport-affiliation"><span>{affiliation.join(' · ')}</span><span className="passport-affiliation-visibility"><Icon as={profile.showAffiliation ? Eye : EyeOff} size={13} />{profile.showAffiliation ? '资料已公开' : '仅自己可见'}</span></p>}
        </div>
        {!identity.verified && <button className="ui-button ui-button--primary passport-auth" type="button" onClick={() => onOpen({ type: 'auth' })}>西浦邮箱认证</button>}
      </div>

      {level != null && <div className="passport-level-progress">
        <div className="passport-progress-line"><div><strong>{levelTitle(levelByNumber.get(level)?.label)}</strong><span>{hasReachedMax ? '已达最高等级' : `距 Lv.${level + 1} 还差 ${progress.remaining} XP`}</span></div><span className="passport-number">{hasReachedMax ? `${xp} XP` : `${xp} / ${next} XP`}</span></div>
        <progress max={next ?? 1} value={Math.min(xp, next ?? 1)} aria-label="等级经验值进度" />
      </div>}

      <div className="passport-identity-actions">
        <button className="passport-text-action" type="button" onClick={() => onOpen({ type: 'levels' })}>查看等级特权规则<Icon as={ChevronRight} size={15} /></button>
        {mayRequestRole && <button className="ui-button" type="button" onClick={requestRole}>申请维护员角色</button>}
        {applicationPending && <span className="passport-application-state">维护员申请待审核</span>}
      </div>
      {applicationFeedback && <p className="passport-inline-note" role="status">{applicationFeedback}</p>}
    </section>
  );
}

function PassportStats({ store }) {
  const total = checklist.reduce((count, stage) => count + stage.guideIds.length, 0);
  const completed = store.checkedIds.length;
  const { receivedHelpful = 0, reviews = 0, corrections = 0 } = store.stats ?? {};
  const stats = [
    { label: '新生清单进度', value: `${completed}/${total}`, icon: ClipboardCheck },
    { label: '收到有用', value: receivedHelpful, icon: ThumbsUp },
    { label: '已写评价', value: reviews, icon: MapPin },
    { label: 'Wiki 纠错', value: corrections, icon: FilePenLine },
  ];

  return <dl className="panel passport-stats" aria-label="校园参与数据">{stats.map(stat => <div key={stat.label}><dt><Icon as={stat.icon} size={15} />{stat.label}</dt><dd className="passport-number">{stat.value}</dd></div>)}</dl>;
}

function PassportBadges({ store }) {
  const profile = store.profile;
  const earned = profile?.badges ?? [];
  const equipped = profile?.showBadges ?? [];
  const slots = profile?.level >= 4 ? 2 : profile?.level === 3 ? 1 : 0;
  const [feedback, setFeedback] = useState('');

  return (
    <section className="panel passport-panel" aria-labelledby="passport-badges">
      <div className="passport-panel-header"><h2 id="passport-badges"><Icon as={Award} size={18} />校园徽章</h2><span className="passport-number">已佩戴 {equipped.length}/{slots}</span></div>
      {!slots && <p className="passport-inline-note">Lv.3 解锁 1 个佩戴栏位，Lv.4 起可佩戴 2 枚。</p>}
      <ul className="passport-badge-list">
        {badges.map(badge => {
          const unlocked = earned.includes(badge.id);
          const shown = equipped.includes(badge.id);
          const canToggle = unlocked && (shown || equipped.length < slots);
          return (
            <li key={badge.id}>
              <Icon as={badgeIcons[badge.id] ?? Award} size={19} />
              <div><strong>{badge.label}</strong>{unlocked ? <button className="passport-text-action" type="button" aria-pressed={shown} aria-label={`${shown ? '取消佩戴' : '佩戴'}${badge.label}`} disabled={!canToggle} onClick={() => { const result = store.toggleBadge(badge.id); setFeedback(result === false ? '这枚徽章暂时无法佩戴。' : shown ? `已取消佩戴${badge.label}。` : `已佩戴${badge.label}。`); }}>{shown ? '已佩戴' : canToggle ? '佩戴' : '已获得'}</button> : <span>{badgeRequirements[badge.id] ?? '尚未获得'}</span>}</div>
            </li>
          );
        })}
      </ul>
      <p className="sr-text" role="status">{feedback}</p>
    </section>
  );
}

function PassportChecklist({ store, onOpen, requireAction }) {
  const [feedback, setFeedback] = useState('');

  function sync() {
    requireAction('sync', () => {
      const result = store.syncChecklist();
      setFeedback(result === false || result?.ok === false ? '清单暂未同步，请稍后重试。' : '清单已同步到此浏览器中的演示账号。');
    });
  }

  return (
    <section className="panel passport-panel" aria-labelledby="passport-checklist">
      <div className="passport-panel-header"><h2 id="passport-checklist"><Icon as={ClipboardCheck} size={17} />入学任务</h2><button className="passport-text-action" type="button" onClick={sync}>同步清单</button></div>
      <ul className="compact-list">
        {checklist.map(stage => <li key={stage.id}><button className="compact-row" type="button" onClick={() => onOpen({ type: 'checklist', id: stage.id })}><span>{stage.label}</span><span className="stage-count">{stageProgress(stage, store.checkedIds)}/{stage.guideIds.length}<Icon as={ChevronRight} size={14} /></span></button></li>)}
      </ul>
      {(feedback || store.syncedAt) && <p className="passport-inline-note passport-sync-note" role="status">{feedback || <>本机上次同步 <time dateTime={store.syncedAt}>{store.syncedAt}</time></>}</p>}
    </section>
  );
}

function MaintainerQueue({ store, requireAction }) {
  const [feedback, setFeedback] = useState('');
  const applications = store.pendingMaintainerApplications ?? [];

  function approve(id) {
    requireAction('moderate', () => {
      const approved = store.approveMaintainer(id);
      setFeedback(approved ? '申请已批准，维护员权限已生效。' : '无法批准这项申请，可能已经处理。');
    });
  }

  return (
    <section className="panel passport-panel" aria-labelledby="passport-maintainer-queue">
      <div className="passport-panel-header"><h2 id="passport-maintainer-queue"><Icon as={ShieldCheck} size={17} />维护员申请</h2><span className="passport-number">待审核 {applications.length}</span></div>
      {applications.length ? <ul className="passport-applications">{applications.map(application => (
        <li key={application.id}><div><strong>{application.nickname}</strong><time className="passport-number" dateTime={application.date}>{application.date}</time></div><button className="ui-button" type="button" aria-label={`批准${application.nickname}的维护员申请`} onClick={() => approve(application.id)}>批准</button></li>
      ))}</ul> : <p className="passport-inline-note">暂无待审核申请。</p>}
      {feedback && <p className="passport-inline-note" role="status">{feedback}</p>}
    </section>
  );
}

function makeActivityRows(store, onOpen, onMap) {
  function openEntity(entity) {
    if (entity.category === 'faculty') onOpen({ type: 'faculty', id: entity.id.replace(/^faculty-/u, '') });
    else if (entity.map && onMap) onMap(entity.map);
    else onOpen({ type: 'entity', id: entity.id });
  }

  return {
    favorites: [
      ...store.favoriteIds.map(id => entityById.get(id)).filter(Boolean).map(entity => ({
        id: `entity:${entity.id}`, title: entity.title, detail: entity.category === 'faculty' ? '教师' : entity.map ? '地点' : '词条',
        open: () => openEntity(entity),
      })),
      ...(store.mySavedFeeds ?? []).map(feed => ({
        id: `feed:${feed.id}`, title: feed.title, detail: [feedTypes[feed.kind] || '动态', feed.anonymous ? '认证匿名发布' : null, feed.date].filter(Boolean).join(' · '),
        open: () => onOpen({ type: 'feed', id: feed.id }),
      })),
    ],
    reviews: (store.myReviews ?? []).filter(review => entityById.get(review.entityId)?.map).map(review => ({
      id: review.id, title: review.place || entityById.get(review.entityId).title,
      detail: [`${review.rating}/5`, review.date, review.anonymous || review.verifiedAnonymous ? '认证匿名' : null].filter(Boolean).join(' · '),
      excerpt: review.text, open: () => openEntity(entityById.get(review.entityId)),
    })),
  };
}

function PassportActivity({ store, onOpen, onMap }) {
  const [view, setView] = useState('favorites');
  const [showAll, setShowAll] = useState(false);
  const current = activityViews.find(item => item.id === view);
  const rows = makeActivityRows(store, onOpen, onMap)[view];
  const visible = showAll ? rows : rows.slice(0, 5);

  return (
    <section className="panel passport-panel" aria-labelledby="passport-activity">
      <div className="passport-panel-header"><h2 id="passport-activity">我的记录</h2></div>
      <div className="passport-activity-tabs" role="group" aria-label="我的记录类型">
        {activityViews.map(item => <button key={item.id} type="button" aria-pressed={item.id === view} onClick={() => { setView(item.id); setShowAll(false); }}>{item.label}</button>)}
      </div>
      <div className="passport-activity-summary"><Icon as={current.icon} size={16} /><strong>{current.label}</strong><span className="passport-number">{rows.length} 条</span></div>
      {rows.length ? <ul className="compact-list passport-records">{visible.map(row => (
        <li key={row.id}><button className="compact-row" type="button" onClick={row.open}><span><strong>{row.title}</strong><small>{row.detail}{row.excerpt && ` · ${row.excerpt}`}</small></span><Icon as={ChevronRight} size={15} /></button></li>
      ))}</ul> : <p className="passport-inline-note passport-record-empty">{current.empty}</p>}
      {rows.length > 5 && <div className="passport-records-more"><button className="passport-text-action" type="button" onClick={() => setShowAll(value => !value)}>{showAll ? '收起记录' : '显示全部'}</button></div>}
    </section>
  );
}

function PassportPrivacy({ profile, identity, store, onOpen }) {
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [feedback, setFeedback] = useState('');
  const guest = identity.id === 'guest';

  function editProfile(fields, message) {
    const result = store.updateProfile(fields);
    setFeedback(result === false || result?.ok === false ? '未能保存设置。' : message);
  }

  return (
    <section className="panel passport-panel" aria-labelledby="passport-privacy">
      <div className="passport-panel-header"><h2 id="passport-privacy"><Icon as={LockKeyhole} size={16} />隐私与默认匿名设置</h2></div>
      {!profile ? <p className="passport-inline-note">{guest ? '登录并认证后可设置昵称、资料可见范围和默认匿名。' : '完成邮箱认证后可设置昵称、资料可见范围和默认匿名。'}</p> : <div className="passport-privacy-settings">
        <form className="passport-nickname" onSubmit={event => { event.preventDefault(); if (nickname.trim()) editProfile({ nickname: nickname.trim() }, '昵称已保存。'); }}>
          <label>昵称<input value={nickname} maxLength={30} onChange={event => setNickname(event.target.value)} /></label>
          <button className="ui-button" type="submit" disabled={!nickname.trim() || nickname.trim() === profile?.nickname}>保存昵称</button>
        </form>
        <label className="passport-switch-row"><span><strong>公开入学资料</strong><small>展示入学年份、校区和学院。</small></span><input type="checkbox" role="switch" aria-label="公开入学资料" checked={Boolean(profile?.showAffiliation)} onChange={event => editProfile({ showAffiliation: event.target.checked }, event.target.checked ? '入学资料设为公开。' : '入学资料仅自己可见。')} /></label>
        <label className="passport-switch-row"><span><strong>默认匿名发布</strong><small>发帖、回复或评价时优先选择匿名。可在每次操作时调整。</small></span><input type="checkbox" role="switch" aria-label="默认匿名发布" checked={Boolean(profile?.defaultAnonymous)} onChange={event => editProfile({ defaultAnonymous: event.target.checked }, event.target.checked ? '默认匿名发布已开启。' : '默认匿名发布已关闭。')} /></label>
      </div>}
      {feedback && <p className="passport-inline-note" role="status">{feedback}</p>}
      <div className="passport-storage"><span>{store.storageAvailable ? '这些演示记录只保存在当前浏览器。' : '当前浏览器无法持久化演示记录。'}</span><button className="ui-button" type="button" onClick={() => onOpen({ type: 'reset' })}>重置本地演示数据</button></div>
    </section>
  );
}

export function PassportPage({ store, onOpen, requireAction, onMap }) {
  const { profile, identity } = store;
  return (
    <div className="passport-page">
      <div className="page-intro"><h1>我的校园护照</h1><p>查看校园身份、入学进度和参与记录。</p></div>
      <PassportIdentity key={`passport-identity:${identity.id}`} profile={profile} identity={identity} store={store} onOpen={onOpen} requireAction={requireAction} />
      <MyPosts key={`passport-posts:${identity.id}`} store={store} onOpen={onOpen} />
      <PassportStats store={store} />
      <div className="passport-grid" key={`passport-activities:${identity.id}`}>
        <div className="passport-column">
          <PassportBadges store={store} />
          <PassportActivity store={store} onOpen={onOpen} onMap={onMap} />
        </div>
        <div className="passport-column">
          <PassportChecklist store={store} onOpen={onOpen} requireAction={requireAction} />
          {store.hasMaintainerRole && <MaintainerQueue store={store} requireAction={requireAction} />}
          <PassportPrivacy profile={profile} identity={identity} store={store} onOpen={onOpen} />
        </div>
      </div>
    </div>
  );
}
