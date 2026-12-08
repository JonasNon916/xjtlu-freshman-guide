import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SystemsPanel } from '../forum-panels.jsx';
import { Composer } from './Composer.jsx';
import { ContributionForm, contributionLabels } from './Contribution.jsx';
import { checklist, entityById } from './data.js';
import { Icon } from './Navigation.jsx';
import { stageProgress } from './Pages.jsx';
import { LevelRules } from './Passport.jsx';
import { PostDetail } from './PostDetail.jsx';
import { checklistItemId } from './store.js';
import { FacultyDetail, WikiDetail } from './Wiki.jsx';

function ChecklistDetail({ panel, checkedIds, toggleCheck }) {
  const groups = panel.id ? checklist.filter(stage => stage.id === panel.id) : checklist;

  return groups.map(stage => (
    <section className="checklist-group" key={stage.id} aria-labelledby={`checklist-${stage.id}`}>
      <div className="checklist-group-heading"><h3 id={`checklist-${stage.id}`}>{stage.label}</h3><span>{stageProgress(stage, checkedIds)}/{stage.guideIds.length}</span></div>
      <ul className="checklist-items">{stage.guideIds.map(guideId => {
        const id = checklistItemId(stage.id, guideId);
        return (
          <li key={id}>
            <label><input type="checkbox" checked={checkedIds.includes(id)} onChange={() => toggleCheck(id)} /><span>{entityById.get(guideId)?.title ?? guideId}</span></label>
          </li>
        );
      })}</ul>
    </section>
  ));
}

function getPanel(panel, { store, onOpen, onClose, onReset, onPublish, onCopy, onMap, navigateToMapOffice, requireAction }) {
  if (!panel) return null;
  if (panel.type === 'entity') {
    const entity = entityById.get(panel.id);
    return entity ? { title: entity.title, description: '资料库词条', drawer: true, hideDescription: true, content: <WikiDetail entity={entity} store={store} onOpen={onOpen} onCopy={onCopy} onMap={onMap} requireAction={requireAction} /> } : null;
  }
  if (panel.type === 'faculty') {
    const person = store.data.faculty.find(value => value.id === panel.id);
    return person ? { title: person.name, description: '教师资料示例', drawer: true, hideDescription: true, content: <FacultyDetail person={person} store={store} onOpen={onOpen} navigateToMapOffice={navigateToMapOffice} requireAction={requireAction} /> } : null;
  }
  if (panel.type === 'feed') {
    const feed = store.data.feeds.find(value => value.id === panel.id);
    return feed ? { feed } : { title: '找不到这条动态', description: '这条动态已删除或链接有误。' };
  }
  if (panel.type === 'levels') return { title: '等级特权规则', description: '通过入学任务和有效共建积累经验。', wide: true, content: <LevelRules /> };
  if (panel.type === 'suggestion') {
    const entity = entityById.get(panel.id);
    return entity ? { title: contributionLabels[panel.kind] ?? '提交建议', description: entity.title, drawer: true, content: <ContributionForm kind={panel.kind} entity={entity} store={store} onClose={onClose} requireAction={requireAction} /> } : null;
  }
  if (panel.type === 'checklist') return {
    title: '新生清单', description: '勾选已完成的事项，进度保存在当前浏览器。', drawer: true, content: <ChecklistDetail panel={panel} checkedIds={store.checkedIds} toggleCheck={store.toggleCheck} />,
  };
  if (panel.type === 'systems') return {
    title: '系统分工表', description: '六个学校系统的用途、入口与常用操作。', wide: true, content: <SystemsPanel />,
  };
  if (panel.type === 'publish') return {
    title: '发布动态', description: '关联资料词条后可先看已有答案。新动态保存在当前浏览器。', drawer: true, content: <Composer panel={panel} store={store} onOpen={onOpen} onClose={onClose} onSubmit={onPublish} requireAction={requireAction} />,
  };
  if (panel.type === 'reset') return {
    title: '重置演示数据', description: '将清除这个浏览器的演示身份、清单进度、收藏、发帖、回复、评价和有用标记。',
    content: <div className="dialog-actions"><button type="button" className="ui-button" onClick={onClose}>取消</button><button type="button" className="ui-button ui-button--primary" onClick={onReset}>确认重置</button></div>,
  };
  return null;
}

async function writeClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Try the copy command within the active dialog. */ }

  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.className = 'sr-text';
  const previous = document.activeElement;
  (document.querySelector('[role="dialog"]') ?? document.body).append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previous?.focus({ preventScroll: true });
  }
}

export function FoundationDialog({ panel, store, onOpen, onClose, onReset, onPublish, restoreFocus, onMap, navigateToMapOffice, requireAction }) {
  const [copyStatus, setCopyStatus] = useState(null);
  const [leaving, setLeaving] = useState(null);
  const titleRef = useRef(null);
  const dialogRef = useRef(null);
  const previousPanel = useRef(null);
  const closeTimer = useRef(0);
  const positions = useRef(new WeakMap());
  if (panel) previousPanel.current = panel;
  const view = panel ?? previousPanel.current;
  const viewId = view ? `${view.type}:${view.id ?? ''}:${view.initialKind ?? view.kind ?? ''}` : '';
  const returning = Boolean(panel && leaving === panel);
  const position = view ? positions.current.get(view) ?? 0 : 0;

  useLayoutEffect(() => {
    if (!panel) return;
    dialogRef.current?.style.removeProperty('--post-exit-offset');
    dialogRef.current?.style.removeProperty('--post-drag-offset');
    dialogRef.current?.scrollTo(0, positions.current.get(panel) ?? 0);
    titleRef.current?.focus({ preventScroll: true });
  }, [panel]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), [panel]);

  function finishReturn() {
    window.clearTimeout(closeTimer.current);
    setLeaving(null);
    onClose();
  }

  function requestClose() {
    if (!panel) return;
    if (panel.type === 'feed' && panel.returnTo) {
      if (returning) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
      setLeaving(panel);
      closeTimer.current = window.setTimeout(finishReturn, 260);
      return;
    }
    onClose();
  }

  async function copy(text, message = '已复制。') {
    const success = await writeClipboard(text);
    setCopyStatus({ panel, text: success ? message : '复制失败，可手动复制。', value: success ? '' : text });
    return success;
  }

  const content = getPanel(view, { store, onOpen, onClose, onReset, onPublish, onCopy: copy, onMap, navigateToMapOffice, requireAction });
  const post = content?.feed;

  return (
    <Dialog.Root open={Boolean(panel && content)} onOpenChange={open => { if (!open) requestClose(); }}>
      {content && <Dialog.Portal>
        <Dialog.Overlay className={`modal-overlay${post ? ' post-detail-overlay' : ''}`} data-post-leaving={returning || undefined} />
        <Dialog.Content ref={dialogRef} className={`modal-panel${post ? ' post-detail-drawer' : ''}${content.drawer ? ' modal-panel--drawer' : ''}${content.wide ? ' modal-panel--wide' : ''}`} data-post-leaving={returning || undefined}
          onAnimationEnd={event => { if (returning && event.target === event.currentTarget && event.animationName.includes('post-exit')) finishReturn(); }}
          onScroll={event => { if (!post && view && event.target === event.currentTarget) positions.current.set(view, event.currentTarget.scrollTop); }}
          onOpenAutoFocus={event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={event => { event.preventDefault(); if (!panel) previousPanel.current = null; restoreFocus(); }}>
          {post ? <PostDetail key={viewId} feed={post} store={store} onOpen={onOpen} onClose={requestClose} requireAction={requireAction} titleRef={titleRef} drawerRef={dialogRef} initialScroll={position} onScroll={top => positions.current.set(view, top)} /> : <>
          <div className="modal-heading">
            {view.returnTo && <button className="close-button" type="button" onClick={onClose} aria-label="返回上一步"><Icon as={ArrowLeft} size={19} /></button>}
            <div className="modal-heading-copy"><Dialog.Title ref={titleRef} tabIndex={-1}>{content.title}</Dialog.Title><Dialog.Description className={content.hideDescription ? 'sr-text' : 'modal-description'}>{content.description}</Dialog.Description></div>
            <Dialog.Close className="close-button" aria-label={view.returnTo ? '关闭此详情' : '关闭'}><Icon as={X} size={20} /></Dialog.Close>
          </div>
          <div className="modal-body" key={viewId}>{content.content}</div>
          <div className={copyStatus?.panel === view ? 'dialog-copy-status' : 'sr-text'} role="status">
            {copyStatus?.panel === view && <>{copyStatus.text}{copyStatus.value && <input aria-label="手动复制的内容" readOnly value={copyStatus.value} onFocus={event => event.target.select()} />}</>}
          </div>
          </>}
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  );
}
