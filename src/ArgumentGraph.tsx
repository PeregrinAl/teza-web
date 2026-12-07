import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Argument, MapView, Relation } from './knowledge';
const originNames = { manual: 'Вручную', social: 'Из комментариев', ai: 'Создан AI' };
const relationNames = { supports: 'Поддерживает', rebuts: 'Возражает', undercuts: 'Оспаривает переход' };
type Point = { x: number; y: number };
type Drag = { id?: string; pointerId: number; target: Element; moved: boolean; startX: number; startY: number; origin: Point };
export default function ArgumentGraph({ map, selectedId, open, zoom, setZoom, editable, busy, removeRelation }: {
  map: MapView; selectedId?: string; open: (a: Argument) => void; zoom: number; setZoom: (v: number) => void;
  editable: boolean; busy: boolean; removeRelation: (r: Relation) => void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [positions, setPositions] = useState<Record<string, Point>>({});
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [focusedRelation, setFocusedRelation] = useState<string>();
  const point = (id: string): Point => {
    if (positions[id]) return positions[id];
    const i = map.arguments.findIndex(a => a.id === id);
    if (i === 0) return { x: 420, y: 70 };
    return { x: 65 + ((i - 1) % (map.arguments.length <= 3 ? 2 : 3)) * (map.arguments.length <= 3 ? 710 : 355), y: 430 + Math.floor((i - 1) / 3) * 340 };
  };
  const width = Math.max(1150, ...map.arguments.map(a => point(a.id).x + 340));
  const height = Math.max(520, ...map.arguments.map(a => point(a.id).y + 330));
  function start(e: PointerEvent, id?: string) {
    if (e.button !== 0) return;
    const el = canvas.current; if (!el) return;
    suppressClick.current = false;
    drag.current = { id, pointerId: e.pointerId, target: e.currentTarget, moved: false, startX: e.clientX, startY: e.clientY, origin: id ? point(id) : { x: el.scrollLeft, y: el.scrollTop } };
    if (!id) { e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); }
  }
  function move(e: PointerEvent) {
    const d = drag.current; if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      d.moved = true; suppressClick.current = !!d.id;
      d.target.setPointerCapture(e.pointerId);
    }
    if (d.id) setPositions(p => ({ ...p, [d.id!]: { x: Math.max(20, d.origin.x + dx / zoom), y: Math.max(35, d.origin.y + dy / zoom) } }));
    else if (canvas.current) { canvas.current.scrollLeft = d.origin.x - dx; canvas.current.scrollTop = d.origin.y - dy; }
  }
  useEffect(() => { const el = canvas.current; if (el) el.scrollLeft = Math.max(0, 557 - el.clientWidth / 2); }, []);
  const stop = () => { drag.current = null; };
  function shift(id: string, key: string) {
    const p = point(id); const directions: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: -20 }, ArrowDown: { x: 0, y: 20 } };
    if (!directions[key]) return false;
    setPositions(old => ({ ...old, [id]: { x: Math.max(20, p.x + directions[key].x), y: Math.max(35, p.y + directions[key].y) } })); return true;
  }
  return <div className="graph-shell">
    <div className="graph-controls"><span>Перетаскивайте узлы или свободное поле</span><div><button aria-label="Уменьшить карту" onClick={() => setZoom(Math.max(.4, zoom - .15))}>−</button><button onClick={() => { setZoom(1); setPositions({}); }}>Сбросить</button><button aria-label="Увеличить карту" onClick={() => setZoom(Math.min(1.6, zoom + .15))}>＋</button></div></div>
    <div ref={canvas} className="graph-scroll" aria-label="Поле карты" tabIndex={0} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={e => { if (drag.current?.target === e.target) stop(); }} onPointerDown={e => { if ((e.target as Element).closest('button,article,[role=button]')) return; start(e); }}>
      <div className="graph-stage" style={{ width, height, zoom }}>
        <svg className="graph-edges" width={width} height={height} aria-label="Направленные связи">
          <defs>{Object.keys(relationNames).map(t => <marker key={t} id={`arrow-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" className={`edge-arrow ${t}`} /></marker>)}</defs>
          {map.relations.map(r => {
            const from = point(r.fromId), to = point(r.toId);
            const vertical = Math.abs(to.y - from.y) > 100;
            const forward = vertical ? from.y < to.y : from.x < to.x;
            const x1 = from.x + (vertical ? 137.5 : forward ? 275 : 0), y1 = from.y + (vertical ? forward ? 252 : 0 : 126);
            const x2 = to.x + (vertical ? 137.5 : forward ? 0 : 275), y2 = to.y + (vertical ? forward ? 0 : 252 : 126);
            const bend = Math.max(45, Math.abs(vertical ? y2 - y1 : x2 - x1) / 2) * (forward ? 1 : -1);
            const path = vertical ? `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
            return <g key={r.id} className={`graph-edge ${r.type} ${focusedRelation === r.id ? 'edge-focused' : ''}`} role="button" tabIndex={0} aria-label={`${relationNames[r.type]}: ${map.arguments.find(a => a.id === r.fromId)?.conclusion} → ${map.arguments.find(a => a.id === r.toId)?.conclusion}`} onClick={() => setFocusedRelation(r.id)} onKeyDown={e => { if (e.key === 'Enter') setFocusedRelation(r.id); }}>
              <path className="edge-hit" d={path} /><path className="edge-line" d={path} markerEnd={`url(#arrow-${r.type})`} />
              <g transform={`translate(${(x1 + x2) / 2},${(y1 + y2) / 2})`}><rect x="-68" y="-13" width="136" height="26" rx="13" /><text textAnchor="middle" dominantBaseline="central">{relationNames[r.type]}</text></g>
            </g>;
          })}
        </svg>
        {map.arguments.map((a, i) => <article key={a.id} className={`graph-node ${a.id === selectedId ? 'node-selected' : ''}`} style={{ left: point(a.id).x, top: point(a.id).y }}
          onPointerDown={e => {
            suppressClick.current = false;
            const control = (e.target as Element).closest('button,a,input,textarea,select,[contenteditable=true]');
            if (control && !control.classList.contains('graph-node-open')) return;
            e.stopPropagation(); start(e, a.id);
          }} onClickCapture={e => {
            if (suppressClick.current && e.detail !== 0) { suppressClick.current = false; e.preventDefault(); e.stopPropagation(); }
          }} onDragStart={e => e.preventDefault()}>
          <div className="drag-handle" role="button" tabIndex={0} aria-label={`Переместить довод ${i + 1}`} onKeyDown={e => { if (shift(a.id, e.key)) e.preventDefault(); }}><span>⠿ ДОВОД {i + 1}</span><span>{originNames[a.origin]}</span></div>
          <button className="graph-node-open" onClick={() => open(a)}><h3>{a.conclusion}</h3>{!collapsed.has(a.id) && a.premises && <p>{a.premises}</p>}<span>Открыть довод ↗</span></button>
          {a.premises && <button className="collapse-node" onClick={() => setCollapsed(s => { const n = new Set(s); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n; })}>{collapsed.has(a.id) ? 'Развернуть основания' : 'Свернуть основания'}</button>}
        </article>)}
      </div>
    </div>
    <div className="graph-legend"><span className="supports">→ Поддержка</span><span className="rebuts">→ Возражение</span><span className="undercuts">⇢ Критика перехода</span><span>{Math.round(zoom * 100)}%</span></div>
    {focusedRelation && (() => { const r = map.relations.find(x => x.id === focusedRelation); return r && <div className="focused-relation"><p><strong>{relationNames[r.type]}</strong><br />{map.arguments.find(a => a.id === r.fromId)?.conclusion} → {map.arguments.find(a => a.id === r.toId)?.conclusion}</p>{editable && <button className="text-button danger" disabled={busy} onClick={() => removeRelation(r)}>Удалить связь</button>}<button className="text-button" onClick={() => setFocusedRelation(undefined)}>Закрыть</button></div>; })()}
  </div>;
}
