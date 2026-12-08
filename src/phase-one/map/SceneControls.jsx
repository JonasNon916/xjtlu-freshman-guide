import { MapPin, Minus, Plus, RotateCcw } from 'lucide-react';

export function SceneControls({ mode, zoomRef, onMode, adjust, showMarkers, onMarkers }) {
  const next = mode === '3d' ? '2D' : '3D';
  return (
    <div className="campus-scene__controls" role="group" aria-label="地图视角控制">
      {onMode && <button type="button" aria-label={'切换到 ' + next + ' 视角'} className="scene-code" onClick={onMode}>{next}</button>}
      <button type="button" aria-label="复位地图视角" title="复位地图视角" onClick={() => adjust('reset')}><RotateCcw size={17} strokeWidth={1.5} aria-hidden="true" /></button>
      <button type="button" aria-label="放大地图" title="放大地图" onClick={() => adjust('in')}><Plus size={19} strokeWidth={1.5} aria-hidden="true" /></button>
      <output ref={zoomRef} className="campus-scene__zoom scene-code" aria-hidden="true">100%</output>
      <button type="button" aria-label="缩小地图" title="缩小地图" onClick={() => adjust('out')}><Minus size={19} strokeWidth={1.5} aria-hidden="true" /></button>
      {onMarkers && <button type="button" aria-label="地图标注" aria-pressed={showMarkers} title={showMarkers ? '隐藏地图标注' : '显示地图标注'} onClick={onMarkers}><MapPin size={17} strokeWidth={1.5} aria-hidden="true" /></button>}
    </div>
  );
}

