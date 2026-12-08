import { useState } from 'react';
import { PublicAuthor } from './PublicAuthor.jsx';

export const contributionLabels = {
  correction: '提交纠错', mapCorrection: '设施勘误', overdue: '内容已过期', wikiSuggestion: '提交 Wiki 修改建议',
};

export function ContributionForm({ kind, entity, store, requireAction, onClose }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  function submit(event) {
    event.preventDefault();
    if (text.trim().length < 4) { setMessage('请写清需要改动的信息。'); return; }
    requireAction(kind, () => {
      const result = store.createSuggestion({ entityId: entity.id, kind, text: text.trim() });
      setSaved(Boolean(result));
      setMessage(result ? '建议已保存，等待维护员处理。' : '这条建议暂未保存。请核对内容或是否已提交。');
    });
  }

  return (
    <form className="access-form" onSubmit={submit}>
      {kind === 'wikiSuggestion' && <div className="detail-answer"><strong>当前直接答案</strong><p>{entity.directAnswer}</p></div>}
      {kind === 'mapCorrection' && <p className="access-note">请注明楼层、点位编号和现场差异。</p>}
      {!saved && <label className="compose-field">建议内容<textarea maxLength={800} rows={5} value={text} onChange={event => { setText(event.target.value); setMessage(''); }} placeholder={kind === 'wikiSuggestion' ? '建议替换的段落、改后文本及可核对来源' : '需要改动的内容、原因和可核对的出处'} /></label>}
      {message && <p role="status" className={saved ? 'wiki-review-confirmation' : 'access-issue'}>{message}</p>}
      <div className="dialog-actions"><button className="ui-button" type="button" onClick={onClose}>{saved ? '完成' : '取消'}</button>{!saved && <button className="ui-button ui-button--primary" type="submit">提交建议</button>}</div>
    </form>
  );
}

export function EntityContributions({ entity, store, onOpen, requireAction }) {
  const [message, setMessage] = useState('');
  const suggestions = (store.suggestions ?? []).filter(item => item.entityId === entity.id);

  function reportOutdated() {
    requireAction('overdue', () => {
      const result = store.createSuggestion({ entityId: entity.id, kind: 'overdue', text: '读者发现这条指南可能已过期，请核对适用学年、入口或办理步骤。' });
      setMessage(result ? '已发起过期预警，等待核验。' : '当前预警暂未保存。');
    });
  }

  function moderate(action, work) {
    requireAction(action, () => { if (work()) setMessage('维护操作已保存。'); });
  }

  return (
    <section className="wiki-section" aria-labelledby="wiki-contributions-heading">
      <h3 id="wiki-contributions-heading">共建与核验</h3>
      <div className="wiki-contribution-actions">
        <button type="button" className="ui-button" onClick={() => onOpen({ type: 'suggestion', id: entity.id, kind: entity.map ? 'mapCorrection' : 'correction' })}>{entity.map ? '设施勘误' : '提交纠错'}</button>
        <button type="button" className="ui-button" onClick={reportOutdated}>内容已过期</button>
        <button type="button" className="ui-button" onClick={() => onOpen({ type: 'suggestion', id: entity.id, kind: 'wikiSuggestion' })}>修改建议（PR）</button>
        {store.hasMaintainerRole && <button type="button" className="ui-button" onClick={() => moderate('moderate', () => store.verifyEntity(entity.id))}>更新核验日期</button>}
      </div>
      {message && <p role="status" className="wiki-review-confirmation">{message}</p>}
      {!!suggestions.length && <ul className="wiki-review-list">
        {suggestions.map(suggestion => <li key={suggestion.id}>
          <div className="wiki-review-meta"><span>{contributionLabels[suggestion.kind]}</span><span>{suggestion.status === 'accepted' ? '已采纳' : '待核验'}</span>{suggestion.author && <PublicAuthor author={suggestion.author} />}</div>
          <p>{suggestion.text}</p>
          {store.hasMaintainerRole && suggestion.status === 'pending' && <button type="button" className="ui-button" onClick={() => moderate('moderate', () => store.acceptSuggestion(suggestion.id))}>采纳建议</button>}
        </li>)}
      </ul>}
    </section>
  );
}
