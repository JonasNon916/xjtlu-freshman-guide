import { Check, ChevronRight, UserRound } from 'lucide-react';
import { checklist, entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import { checklistItemId } from './store.js';

export function stageProgress(stage, checkedIds) {
  return stage.guideIds.filter(guideId => checkedIds.includes(checklistItemId(stage.id, guideId))).length;
}

function PageIntro({ title, children }) {
  return <div className="page-intro"><h1>{title}</h1><p>{children}</p></div>;
}

function PanelHeading({ id, title, children }) {
  return <div className="panel-heading"><h2 id={id}>{title}</h2>{children}</div>;
}

function ChecklistPanel({ checkedIds, onOpen }) {
  const total = checklist.reduce((sum, stage) => sum + stage.guideIds.length, 0);
  const done = checklist.reduce((sum, stage) => sum + stageProgress(stage, checkedIds), 0);

  return (
    <section className="panel checklist-summary" aria-labelledby="profile-checklist">
      <PanelHeading title="入学进度" id="profile-checklist"><span className="panel-metric">{done} / {total} 项</span></PanelHeading>
      <div className="progress-area"><progress aria-label="入学清单总进度" max={total} value={done} /></div>
      <ul className="compact-list">
        {checklist.map(stage => {
          const count = stageProgress(stage, checkedIds);
          return (
            <li key={stage.id}>
              <button className="compact-row" type="button" onClick={() => onOpen({ type: 'checklist', id: stage.id })}>
                <span>{stage.label}</span>
                <span className="stage-count">{count === stage.guideIds.length && <Icon as={Check} size={14} />}<span>{count}/{stage.guideIds.length}</span><Icon as={ChevronRight} size={15} /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ProfilePage({ store, onOpen }) {
  const favorites = store.favoriteIds.map(id => entityById.get(id)).filter(Boolean);

  return (
    <>
      <PageIntro title="我的">管理演示身份、入学进度和保存的词条。</PageIntro>
      <div className="profile-grid">
        <section className="panel profile-panel" aria-labelledby="profile-identity">
          <PanelHeading id="profile-identity" title="演示身份" />
          <div className="profile-current">
            <span className="module-icon"><Icon as={UserRound} size={22} /></span>
            <div><strong>{store.identity.label}</strong><p>{store.identity.verified ? '模拟已认证' : '当前未认证'}</p></div>
          </div>
          <p className="profile-note">可在顶部切换身份。西浦邮箱认证会在后续阶段接入。</p>
        </section>
        <ChecklistPanel checkedIds={store.checkedIds} onOpen={onOpen} />
        <section className="panel profile-panel" aria-labelledby="profile-favorites">
          <PanelHeading id="profile-favorites" title="我的收藏"><span className="panel-metric">{favorites.length} 条</span></PanelHeading>
          {favorites.length ? <ul className="compact-list">{favorites.map(entity => <li key={entity.id}><button className="compact-row" type="button" onClick={() => onOpen({ type: 'entity', id: entity.id })}><span>{entity.title}</span><Icon as={ChevronRight} size={16} /></button></li>)}</ul> : <p className="profile-note">收藏过的词条会显示在这里。</p>}
        </section>
        <section className="panel profile-panel storage-panel" aria-labelledby="profile-storage">
          <PanelHeading id="profile-storage" title="本地演示数据" />
          <div className="storage-body">
            <p>{store.storageAvailable ? '本机的身份、清单与社区操作保存在当前浏览器。' : '当前浏览器无法保存数据，刷新后会恢复初始状态。'}</p>
            <button type="button" className="ui-button" onClick={() => onOpen({ type: 'reset' })}>重置演示数据</button>
          </div>
        </section>
      </div>
    </>
  );
}
