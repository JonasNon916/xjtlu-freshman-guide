import { useState } from 'react';
import { categories } from './entity-data.js';

export function LocalEntityEditor({ entity, location, onSave, onCancel }) {
  const map = entity?.map ?? location;
  const [category, setCategory] = useState(entity?.category ?? 'process');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const position = map ? { ...map, x: Number(values.get('x')), y: Number(values.get('y')) } : undefined;
    const saved = onSave({
      title: values.get('title'), summary: values.get('summary'), help: values.get('help'),
      steps: String(values.get('steps') ?? '').split(/\r?\n/).map(step => step.trim()).filter(Boolean),
      category: map ? 'building' : category, ...(position && { map: position }),
    });
    if (!saved) setError('暂时无法保存。请核对名称、说明和点位位置。');
  }

  return <form className="local-entity-form" onSubmit={submit}>
    <p className="detail-note detail-note--neutral">这份补充保存在当前浏览器，原有校方资料和地图底图照常保留。</p>
    {map ? <p className="local-entity-location">位置 <span className="mono">{map.buildingId} · {map.floorId}</span></p> : (
      <label className="form-field">资料分类<select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
    )}
    <label className="form-field">{map ? '点位名称' : '词条名称'}<input name="title" minLength={2} maxLength={80} defaultValue={entity?.title ?? ''} required /></label>
    <label className="form-field">一句话说明<textarea name="summary" rows={2} maxLength={240} defaultValue={entity?.summary ?? ''} required /></label>
    {map && <div className="local-point-coordinates"><label className="form-field">横向位置（%）<input type="number" name="x" min="5" max="95" step="1" defaultValue={map.x ?? 50} required /></label><label className="form-field">纵向位置（%）<input type="number" name="y" min="5" max="95" step="1" defaultValue={map.y ?? 46} required /></label></div>}
    <label className="form-field">操作步骤（每行一步）<textarea name="steps" rows={3} maxLength={1200} defaultValue={entity?.steps?.join('\n') ?? ''} /></label>
    <label className="form-field">办不成怎么办<input name="help" defaultValue={entity?.help ?? ''} maxLength={240} /></label>
    {error && <p className="detail-note detail-note--danger" role="alert">{error}</p>}
    <div className="local-entity-actions"><button className="button button--primary" type="submit">{map ? '保存点位' : '保存词条'}</button><button className="button button--secondary" type="button" onClick={onCancel}>取消</button></div>
  </form>;
}
