import { ArrowUpRight, BookOpen, Check, ChevronRight, ImagePlus, Plus, Search, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { entityById, searchCommunity } from './data.js';
import { Icon } from './Navigation.jsx';

const postTypes = [
  { id: 'question', label: '提问求助', prompt: '我遇到的问题：\n我已尝试的办法：\n我希望确认的是：' },
  { id: 'experience', label: '经验分享', prompt: '适用的场景：\n我实际做了什么：\n可以参考的经验：' },
  { id: 'correction', label: '词条纠错', prompt: '哪条信息需要更新：\n我观察到的变化：\n可核对的来源或日期：' },
];
const campuses = ['通用', '工业园区', '太仓'];
const suggestedIds = ['ebridge', 'lmo', 'card', 'wifi', 'timetable', 'classroom'];

function uniqueById(items) {
  return [...new Map(items.map(item => [item.id, item])).values()];
}

async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12_000_000) return '';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const resize = Math.min(1, 840 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * resize));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * resize));
    const context = canvas.getContext('2d');
    if (!context) return '';
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL('image/jpeg', .68);
    return preview.length <= 300_000 ? preview : '';
  } catch {
    return '';
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Composer({ panel, store, onOpen, onSubmit, onClose, requireAction }) {
  const [title, setTitle] = useState(panel.draft?.title ?? (panel.initialTitle ?? '').slice(0, 100));
  const [kind, setKind] = useState(panel.draft?.kind ?? panel.initialKind ?? 'question');
  const [campus, setCampus] = useState(panel.draft?.campus ?? '通用');
  const [body, setBody] = useState(panel.draft?.body ?? '');
  const [anonymous, setAnonymous] = useState(panel.draft?.anonymous ?? store.profile?.defaultAnonymous ?? false);
  const [media, setMedia] = useState(panel.draft?.media ?? '');
  const [preparing, setPreparing] = useState(false);
  const photoField = useRef(null);
  const [entityIds, setEntityIds] = useState(() => (panel.draft?.entityIds ?? panel.initialIds ?? []).filter(id => entityById.has(id)));
  const [tagQuery, setTagQuery] = useState(panel.draft?.tagQuery ?? '');
  const [error, setError] = useState('');
  const type = postTypes.find(item => item.id === kind) ?? postTypes[0];
  const titleMatches = useMemo(() => [...title.trim()].length >= 2 ? searchCommunity(title, { feeds: store.data.feeds }) : [], [title, store.data.feeds]);
  const tagMatches = useMemo(() => {
    if (!tagQuery.trim()) return suggestedIds.map(id => entityById.get(id)).filter(Boolean);
    return uniqueById(searchCommunity(tagQuery, { feeds: store.data.feeds }).filter(item => item.kind !== 'feed').map(item => (
      item.kind === 'faculty' ? entityById.get(item.record.entityId) : entityById.get(item.id)
    )).filter(Boolean));
  }, [tagQuery, store.data.feeds]);
  const selected = entityIds.map(id => entityById.get(id));
  const tags = tagMatches.filter(item => !entityIds.includes(item.id)).slice(0, 7);
  const relatedEntities = selected.length ? selected : titleMatches.filter(result => ['entity', 'place'].includes(result.kind)).slice(0, 2).map(result => result.record);
  const solved = uniqueById([
    ...titleMatches.filter(result => result.kind === 'feed').map(result => result.record),
    ...store.data.feeds.filter(feed => selected.some(entity => feed.entityIds.includes(entity.id))),
  ]).filter(feed => feed.bestAnswer && !feed.archived).slice(0, 3);

  function seeSuggestion(target) {
    onOpen({ ...target, returnTo: { ...panel, draft: { title, kind, campus, body, anonymous, entityIds, tagQuery, media } } });
  }

  async function attach(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPreparing(true);
    const preview = await preparePhoto(file);
    if (preview) { setMedia(preview); setError(''); }
    else setError('无法预览这张图片。请选用清晰的 JPG、PNG 或 WebP 图片。');
    setPreparing(false);
  }

  function submit(event) {
    event.preventDefault();
    if (!entityIds.length) {
      setError('请至少关联 1 个资料库词条。');
      return;
    }
    if ([...title.trim()].length < 2) {
      setError('请填写至少 2 个字符的标题。');
      return;
    }
    if (!body.trim() || body.trim() === type.prompt) {
      setError('请补充正文，说明你的具体情况。');
      return;
    }
    if (onSubmit({ title: title.trim(), kind, campus, body: body.trim(), anonymous, entityIds, media: kind === 'experience' && media ? media : undefined }) === false) setError('发布未完成，请检查表单后重试。');
  }

  return (
    <form className="composer" onSubmit={submit} noValidate>
      <div className="composer-fields">
        <label>帖子类型<select value={kind} onChange={event => { setKind(event.target.value); if (body === type.prompt) setBody(''); }}>{postTypes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>校区<select value={campus} onChange={event => setCampus(event.target.value)}>{campuses.map(item => <option key={item}>{item}</option>)}</select></label>
      </div>
      <label className="compose-field">标题<input type="text" maxLength={100} value={title} placeholder="例如，Learning Mall 里看不到 EAP 课程怎么办？" onChange={event => { setTitle(event.target.value); setError(''); }} /></label>
      <fieldset className="compose-tags">
        <legend>关联词条 <span>至少选 1 个</span></legend>
        {selected.length > 0 && <ul className="compose-selected" aria-label="已关联词条">{selected.map(entity => <li key={entity.id}><button type="button" className="compose-chip compose-chip--selected" aria-label={`移除 ${entity.title}`} onClick={() => setEntityIds(ids => ids.filter(id => id !== entity.id))}><span>{entity.title}</span><Icon as={X} size={14} /></button></li>)}</ul>}
        <label className="compose-tag-search"><Icon as={Search} size={17} /><input type="search" value={tagQuery} onChange={event => setTagQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault(); }} placeholder="搜索词条名或缩写" aria-label="搜索可关联词条" autoComplete="off" /></label>
        {tags.length ? <ul className="compose-selected" aria-label="可关联词条">{tags.map(entity => <li key={entity.id}><button type="button" className="compose-chip" onClick={() => { setEntityIds(ids => [...ids, entity.id]); setError(''); }}><Icon as={Plus} size={14} /><span>{entity.title}</span></button></li>)}</ul> : <p className="compose-hint">{tagQuery.trim() ? '没有其他匹配词条，试试更短的名称。' : '可搜索并关联其他词条。'}</p>}
      </fieldset>

      {(relatedEntities.length > 0 || solved.length > 0) && (
        <section className="compose-suggestions" aria-label="已有答案">
          <h3><Icon as={BookOpen} size={17} />已有答案</h3>
          {relatedEntities.map(entity => (
            <div className="compose-suggestion" key={entity.id}>
              <button type="button" className="compose-reference" onClick={() => seeSuggestion({ type: 'entity', id: entity.id })}>{entity.title}<Icon as={ArrowUpRight} size={14} /></button>
              <p><strong>直接答案</strong> {entity.directAnswer}</p>
              {!entityIds.includes(entity.id) && <button type="button" className="compose-attach" onClick={() => { setEntityIds(ids => [...ids, entity.id]); setError(''); }}><Icon as={Plus} size={13} />关联此词条</button>}
            </div>
          ))}
          {solved.map(feed => <div className="compose-suggestion" key={feed.id}><button type="button" className="compose-reference" onClick={() => seeSuggestion({ type: 'feed', id: feed.id })}><span className="compose-resolved"><Icon as={Check} size={13} />已解决</span>{feed.title}<Icon as={ChevronRight} size={15} /></button></div>)}
        </section>
      )}

      <div className="composer-body">
        <label className="compose-field">正文<textarea value={body} rows={5} maxLength={2000} placeholder={type.prompt} onChange={event => { setBody(event.target.value); setError(''); }} /></label>
        {!body.trim() && <button className="compose-attach" type="button" onClick={() => setBody(type.prompt)}>填入三行模板</button>}
      </div>
      {kind === 'experience' && <div className="compose-media">
        <input type="file" accept="image/jpeg,image/png,image/webp" ref={photoField} aria-label="选择经验帖图片" onChange={attach} className="sr-text" tabIndex={-1} />
        {media && <img src={media} alt="经验帖图片预览" />}
        <div className="discussion-reply-tools"><button className="ui-button" type="button" disabled={preparing} onClick={() => requireAction('media', () => photoField.current?.click())}><Icon as={ImagePlus} size={15} />{preparing ? '正在处理…' : media ? '更换预览图' : '添加预览图'}</button>{media && <button type="button" className="ui-button" onClick={() => setMedia('')}>移除图片</button>}</div>
        <p>图文经验在 Lv.2 解锁，预览图仅保存在本机。</p>
      </div>}
      <label className="compose-anonymous"><input type="checkbox" role="switch" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />认证匿名发布</label>
      {error && <p className="detail-callout detail-callout--error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="ui-button" onClick={onClose}>取消</button><button type="submit" className="ui-button ui-button--primary" disabled={preparing}>发布动态</button></div>
    </form>
  );
}
