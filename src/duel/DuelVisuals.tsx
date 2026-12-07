import type { ReactNode } from 'react';
import type { Argument, Side } from './duel';
export type SymbolName = 'car' | 'sound' | 'ban' | 'ambulance' | 'access' | 'person' | 'walk' | 'attack' | 'shield' | 'swap' | 'trophy';
const symbols: Record<SymbolName, ReactNode> = {
  car: <><path d="m5 10 2-5h10l2 5M4 10h16v8H4zM7 18v2m10-2v2M4 13h3m10 0h3" /><path d="M8 5v5m8-5v5" /></>,
  sound: <><path d="m4 10 5-1 5-4v14l-5-4-5-1zM17 8q5 4 0 8m3-11q7 7 0 14" /></>,
  ban: <><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></>,
  ambulance: <><path d="M3 7h12v12H3zM15 11h4l3 4v4h-7M7 10v5m-2-2h5M7 4h4v3" /><circle cx="6" cy="19" r="2" /><circle cx="18" cy="19" r="2" /></>,
  access: <><circle cx="12" cy="4" r="2" /><path d="m5 9 7 2 7-2m-7 2v4m0 0-4 7m4-7 4 7" /></>,
  person: <><circle cx="12" cy="7" r="4" /><path d="M4 22v-3a8 8 0 0 1 16 0v3M4 7l-3 1m19-1 3 1" /></>,
  walk: <><circle cx="14" cy="4" r="2" /><path d="m8 10 4-3 4 5 4 1m-8-6-2 8-5 6m5-6 5 2 1 5M8 10l-2 4" /></>,
  attack: <><path d="M20 3 8 15l-3-3L18 1zM4 12l8 8M2 22l6-6M2 18l4 4" /></>,
  shield: <><path d="m12 2 9 4-1 8c-1 4-5 6-8 8-3-2-7-4-8-8L3 6zM8 12l3 3 6-7" /></>,
  swap: <><path d="M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5" /></>,
  trophy: <><path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H2v3a5 5 0 0 0 5 5m10-8h5v3a5 5 0 0 1-5 5M12 15v6m-5 0h10" /></>,
};
export function Icon({ name }: { name: SymbolName }) { return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">{symbols[name]}</svg>; }
export function Face({ side }: { side: Side }) { return <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="39" fill={side === 'player' ? '#dce7c2' : '#e9d9ba'} /><path d={side === 'player' ? 'M17 72v-7c0-12 9-19 23-19s23 7 23 19v7' : 'M14 72V38c0-20 12-29 26-29s26 9 26 29v34'} fill={side === 'player' ? '#5b7651' : '#69564b'} /><ellipse cx="40" cy="34" rx="17" ry="21" fill="#f5e6ca" /><path d={side === 'player' ? 'M22 30c-3-19 8-24 19-24 13 0 19 9 17 22l-8-9-25 5' : 'M23 34c-4-18 5-25 17-25 13 0 20 7 18 24L46 18 29 28'} fill={side === 'player' ? '#3d5140' : '#69564b'} /><path d="M31 35h3m12 0h3m-14 10q5 4 10 0" fill="none" stroke="#4e5140" strokeWidth="2" strokeLinecap="round" /></svg>; }
export function JudgeSeal() { return <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36" fill="#ece6d3" /><path d="m22 30-5-15 16 8m25 7 5-15-16 8" fill="#50604a" /><path d="M20 32 30 21 40 26 50 21 60 32 54 56 40 66 26 56Z" fill="#3a4e40" /><path d="m28 36 8 3m16-3-8 3m-11 8 7 4 7-4" stroke="#d8ca94" strokeWidth="2" fill="none" /><path d="m33 51 3 8 3-7m8-1-3 8-3-7" fill="#f8edcd" /></svg>; }
export function AttemptTokens({ remaining, limit }: { remaining: number; limit: number }) { return <div className="duel-attempts" aria-label={`Осталось попыток: ${remaining} из ${limit}`}><div className="attempt-tokens" aria-hidden="true">{Array.from({ length: limit }, (_, i) => <span key={i} className={i < remaining ? 'available' : 'spent'}>{i < remaining ? '◆' : '×'}</span>)}</div><span className="attempt-label">Попытки <strong>{remaining}/{limit}</strong></span></div>; }
export function ArgumentSketch({ argument, compact = false }: { argument: Argument; compact?: boolean }) {
  const opening = argument.id === 'opening';
  const steps: { icon: SymbolName; label: string }[] = opening ? [{ icon: 'car', label: 'Машины' }, { icon: 'sound', label: 'Шум' }, { icon: 'ban', label: 'Запретить все' }] : [{ icon: 'ambulance', label: 'Скорая' }, { icon: 'access', label: 'Нужен доступ' }, { icon: 'shield', label: 'Нужны исключения' }];
  return <div className={`argument-sketch ${compact ? 'compact' : ''}`}><div className="sketch-flow" role="img" aria-label={argument.text}>{steps.map((step, i) => <div className="sketch-piece" key={step.icon}>{i > 0 && <span className="sketch-arrow" aria-hidden="true">{i === 2 ? '⇒' : '→'}</span>}<div className="sketch-node"><Icon name={step.icon} /><span>{step.label}</span></div></div>)}</div>{!compact && <details className="full-argument"><summary>Довод целиком</summary><p>{argument.text}</p></details>}</div>;
}
