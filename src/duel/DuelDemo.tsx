import { useEffect, useRef, useState } from 'react';
import { createDuel, evaluateScenario, initialArgument, nextOpponentReply, playerReplies, question, transition, type Duel, type Event, type Side } from './duel';
import { ArgumentSketch, AttemptTokens, Face, Icon, JudgeSeal, type SymbolName } from './DuelVisuals';
import './duel.css';
const names: Record<Side, string> = { player: 'Вы', opponent: 'Мира' };
export default function DuelDemo() {
  const [limit, setLimit] = useState(2);
  const [game, setGame] = useState<Duel | null>(null);
  const gameRef = useRef<Duel | null>(null);
  const mounted = useRef(true);
  const [selection, setSelection] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; gameRef.current = null; }; }, []);
  const finished = game?.phase === 'finished';
  useEffect(() => { heading.current?.focus(); }, [!!game, finished, review]);
  function send(event: Event) {
    const current = gameRef.current; if (!current) return null;
    const next = transition(current, event); gameRef.current = next; setGame(next); return next;
  }
  function reset() { gameRef.current = null; setGame(null); setSelection(''); setReview(false); setSimulateFailure(false); }
  function start() { const next = createDuel(limit, crypto.randomUUID()); gameRef.current = next; setGame(next); setSelection(''); }
  async function process(current: Duel, fail: boolean) {
    const pending = current.pending; if (!pending) return;
    try {
      await evaluateScenario(pending.reply, fail);
      if (mounted.current) send({ type: 'resolved', gameId: current.id, requestId: pending.id });
    } catch {
      if (mounted.current) send({ type: 'failed', gameId: current.id, requestId: pending.id });
    }
  }
  function submit() {
    const current = gameRef.current; if (!current || current.phase !== 'ready') return;
    const reply = current.attacker === 'player' ? playerReplies.find(r => r.id === selection) : nextOpponentReply(current);
    if (!reply) return;
    const next = send({ type: 'submit', gameId: current.id, requestId: crypto.randomUUID(), reply });
    if (next) { const fail = simulateFailure; setSimulateFailure(false); setSelection(''); void process(next, fail); }
  }
  function retry() {
    const current = gameRef.current; if (!current?.pending || current.phase !== 'error') return;
    const next = send({ type: 'retry', gameId: current.id, requestId: current.pending.id });
    if (next) void process(next, false);
  }
  const last = game?.history.at(-1);
  const selectedReply = playerReplies.find(r => r.id === selection);
  return <div className="duel-app">
    <a className="skip-link" href="#duel-main" onClick={e => { e.preventDefault(); heading.current?.focus(); }}>К содержимому</a>
    <header className="site-header duel-header"><a className="brand" href="#/catalog">teza<span className="brand-dot">✳</span></a><span className="duel-wordmark">ДУЭЛЬ АРГУМЕНТОВ</span><a className="text-button" href="#/catalog">← К вопросам</a></header>
    <main id="duel-main" className="container duel-main">
      <div className="duel-demo-notice"><span className="demo-badge">ДЕМО</span><span>Учебная партия: реплики и решения подготовлены заранее, AI не вызывается</span></div>
      {!game ? <section className="duel-lobby">
        <div className="lobby-title"><span className="eyebrow">БЫСТРЫЙ СПОР</span><h1 ref={heading} tabIndex={-1}>Чей довод <em>устоит?</em></h1></div>
        <div className="duel-matchup"><Contestant side="player" label="Против запрета" /><span className="versus">vs</span><Contestant side="opponent" label="За запрет" /></div>
        <div className="lobby-topic"><h2>{question}</h2><ArgumentSketch argument={initialArgument} compact /><span className="opening-owner">Мира начинает · вы возражаете</span></div>
        <div className="lobby-bottom"><fieldset className="duel-limits"><legend>Попытки на один довод</legend><div>{[2, 5, 10].map(n => <label key={n} className={limit === n ? 'chosen' : ''}><input type="radio" name="limit" value={n} aria-label={`${n} попыток`} checked={limit === n} onChange={() => setLimit(n)} /><strong>{n}</strong></label>)}</div><span className="limit-hint">Меньше — сложнее атаковать</span></fieldset><button className="primary duel-start" aria-label="Начать дуэль ↗" onClick={start}>В бой <Icon name="attack" /></button></div>
        <div className="lobby-judge"><JudgeSeal /><span><strong>Нокс</strong><small>Вампир-нотариус · судья</small></span><span className="local-badge">Без AI</span></div>
        <Rules limit={limit} />
      </section> : <>
        <div className="duel-game-title"><div><h1 ref={heading} tabIndex={-1}>{finished ? review ? 'Разбор партии' : game.winner === 'player' ? 'Вы победили.' : 'Мира победила.' : 'Дуэль.'}</h1><details className="duel-topic"><summary><Icon name="car" />Авто в центре</summary><p>{question}</p></details></div><button className="text-button" aria-label={finished ? 'Новая партия ↗' : 'К настройке ↗'} onClick={reset}>{finished ? 'Ещё раз ↗' : 'Заново ↗'}</button></div>
        <section className="duel-scoreboard" aria-label="Состояние дуэли"><span className="turn-chip">{finished ? <><Icon name="trophy" />{names[game.winner!]} победили</> : <><Icon name="attack" /><span>{game.attacker === 'player' ? 'Ваш ход' : 'Ход Миры'}</span></>}</span><AttemptTokens remaining={game.remaining} limit={game.limit} /><span className={`verdict-mini ${last ? last.reply.accepted ? 'accepted' : 'rejected' : ''}`}>{last ? last.reply.accepted ? '✓ Засчитан' : '× Не засчитан' : 'Нокс ждёт'}</span></section>
        {finished ? review ? <DuelReview game={game} /> : <section className={`duel-result ${game.winner === 'player' ? 'win' : 'loss'}`}><div className="winner-portrait"><Face side={game.winner!} /><span className="trophy-badge"><Icon name="trophy" /></span></div><h2>Довод устоял</h2><ArgumentSketch argument={game.active} /><div className="end-cause"><span className="exhausted-tokens" aria-hidden="true">{Array.from({ length: game.limit }, (_, i) => <span key={i}>×</span>)}</span><span>{names[game.attacker]}: попытки закончились</span></div><div className="result-actions"><button className="primary" aria-label="Разобрать партию →" onClick={() => setReview(true)}>Разбор <span>→</span></button><button className="outline" aria-label="Новая партия ↗" onClick={reset}>Ещё раз ↗</button></div><small className="result-note">Победа в демо ≠ доказанная истина</small></section> : <>
          <div className="arena-sides"><Contestant side="player" label={game.attacker === 'player' ? 'Атака' : 'Защита'} roleIcon={game.attacker === 'player' ? 'attack' : 'shield'} active={game.attacker === 'player'} /><span className="arena-direction" aria-hidden="true">{game.attacker === 'player' ? '→' : '←'}</span><Contestant side="opponent" label={game.attacker === 'opponent' ? 'Атака' : 'Защита'} roleIcon={game.attacker === 'opponent' ? 'attack' : 'shield'} active={game.attacker === 'opponent'} /></div>
          <section className={`duel-active owner-${game.active.owner}`} aria-label="Активный довод"><div className="active-owner"><Icon name="shield" /><span>Довод {game.active.owner === 'player' ? 'ваш' : 'Миры'}</span></div><ArgumentSketch argument={game.active} /></section>
          <aside className={`duel-judge ${game.phase === 'judging' ? 'thinking' : last?.reply.accepted ? 'judge-accepted' : last ? 'judge-rejected' : ''}`} aria-label="Решение судьи"><div className="judge-identity"><JudgeSeal /><span>Нокс<small>судья</small></span></div><div className="judge-signal" aria-live="polite" aria-atomic="true">{game.phase === 'judging' ? <span className="thinking-label" role="status"><span className="thinking-dots" aria-hidden="true">● ● ●</span>Рассматривает</span> : game.phase === 'error' ? <div className="judge-error" role="alert"><span>↻ Сбой: попытка не потрачена.</span><button className="text-button" aria-label="Повторить обработку" onClick={retry}>Повторить ↻</button></div> : last ? <><strong>{last.reply.accepted ? '✓' : '×'}</strong><span>{replyVisuals[last.reply.id].reason}</span></> : <span className="judge-idle">Ваше возражение?</span>}</div>{last && game.phase !== 'error' && game.phase !== 'judging' && <details className="judge-explanation" key={last.id}><summary>Почему?</summary><p>{last.reply.explanation}</p></details>}</aside>
          {last?.reply.accepted && game.phase === 'ready' && <div className="duel-role-change"><Icon name="swap" /><span>Роли сменились</span><span>◆ × {game.limit}</span></div>}
          <section className="duel-moves" aria-label="Предъявление контраргумента"><h2>{game.attacker === 'player' ? 'Ваш ответ?' : 'Мира возражает'}</h2><form onSubmit={e => { e.preventDefault(); submit(); }}><fieldset className="duel-replies" disabled={game.phase !== 'ready'}><legend className="sr-only">Подготовленные контраргументы</legend>{game.attacker === 'player' ? playerReplies.map((r, i) => <label key={r.id} className={`duel-reply ${selection === r.id ? 'selected' : ''}`}><input type="radio" name="reply" value={r.id} aria-label={r.text} checked={selection === r.id} onChange={() => setSelection(r.id)} /><span className="reply-icon"><Icon name={replyVisuals[r.id].icon} /></span><span className="reply-copy"><strong>{replyVisuals[r.id].title}</strong><small>{replyVisuals[r.id].subtitle}</small></span><span className="reply-key" aria-hidden="true">{selection === r.id ? '✓' : i + 1}</span></label>) : <div className="duel-opponent-reply"><Icon name={replyVisuals[nextOpponentReply(game).id].icon} /><strong>{replyVisuals[nextOpponentReply(game).id].title}</strong><details><summary>Реплика целиком</summary><p>{nextOpponentReply(game).text}</p></details></div>}</fieldset>{game.attacker === 'player' && selectedReply && <details className="selected-reply" key={selectedReply.id}><summary>Реплика целиком</summary><p>{selectedReply.text}</p></details>}<button className="primary duel-submit" aria-label={game.phase === 'judging' ? 'Арбитр рассматривает ход…' : game.attacker === 'player' ? 'Предъявить контраргумент →' : 'Ход соперника →'} disabled={game.phase !== 'ready' || (game.attacker === 'player' && !selection)}>{game.phase === 'judging' ? '● ● ●' : game.attacker === 'player' ? 'Возразить' : 'Дальше'}<span aria-hidden="true">→</span></button></form></section>
          {!!game.history.length && <details className="duel-history"><summary>Ходы <span>{game.history.map(t => <span key={t.id} className={t.reply.accepted ? 'accepted' : 'rejected'}>{t.reply.accepted ? '✓' : '×'}</span>)}</span></summary><ol>{game.history.map((turn, i) => <li key={turn.id}><span>{i + 1}. {names[turn.side]}</span><strong className={turn.reply.accepted ? 'accepted' : 'rejected'}>{turn.reply.accepted ? 'Засчитан' : 'Не засчитан'}</strong><p>{turn.reply.text}</p></li>)}</ol></details>}
          <Rules limit={game.limit} />
          <details className="duel-error-demo"><summary>Проверить сбой обработки</summary><label><input type="checkbox" checked={simulateFailure} disabled={game.phase !== 'ready'} onChange={e => setSimulateFailure(e.target.checked)} />Сбой на следующем ходу. Попытка сохранится.</label></details>
        </>}
      </>}
      <footer className="duel-footer"><span>⟳ Перезагрузка сбросит партию</span><a href="#/catalog">К вопросам ↗</a></footer>
    </main>
  </div>;
}
const replyVisuals: Record<string, { title: string; subtitle: string; icon: SymbolName; reason: string }> = {
  exceptions: { title: 'А как же скорая?', subtitle: 'Исключения для необходимых поездок', icon: 'ambulance', reason: 'Найдено упущенное условие' },
  personal: { title: 'Ты не любишь водителей', subtitle: 'Поэтому предложение неверно', icon: 'person', reason: 'Личная атака' },
  slope: { title: 'Потом запретят гулять?', subtitle: 'От запрета машин к запрету прогулок', icon: 'walk', reason: 'Необоснованная цепочка' },
  'all-or-nothing': { title: 'С исключениями тише не станет', subtitle: '', icon: 'sound', reason: 'Ложная развилка' },
  repeat: { title: 'Но тишина же важнее!', subtitle: '', icon: 'sound', reason: 'Повтор вместо ответа' },
  everyone: { title: 'Все за запрет — значит, он нужен', subtitle: '', icon: 'person', reason: 'Поддержка ≠ обоснование' },
};
function Contestant({ side, label, roleIcon, active }: { side: Side; label: string; roleIcon?: 'attack' | 'shield'; active?: boolean }) { return <div className={`contestant ${side} ${active ? 'is-attacking' : ''}`}><span className="contestant-face"><Face side={side} />{roleIcon && <span className="role-icon"><Icon name={roleIcon} /></span>}</span><strong>{names[side]}</strong><span className="contestant-label">{label}</span></div>; }
function Rules({ limit }: { limit: number }) { return <details className="duel-rules"><summary>Как играть <span>?</span></summary><div className="rule-pictograms"><div><b>× → −1</b><span>попытка</span></div><div><Icon name="swap" /><span>✓ смена ролей</span></div><div><Icon name="trophy" /><span>0 → защита выиграла</span></div></div><p>Не засчитан — минус одна попытка, довод и атакующий прежние. Засчитан — ваш ответ становится активным доводом, роли меняются; другой игрок получает все {limit} попытки. Ровно {limit} неудач против одного довода — победа его владельца. Сбой попытку не расходует. Числа 2/5/10 — настройки прототипа, не баланс игры.</p></details>; }
function DuelReview({ game }: { game: Duel }) {
  const chain = [initialArgument, ...game.history.filter(t => t.reply.accepted).map(t => ({ id: t.id, text: t.reply.text, owner: t.side }))];
  return <section className="duel-review" aria-label="Разбор партии"><ol className="duel-chain">{chain.map((a, i) => <li key={a.id}><span className="chain-side"><Face side={a.owner} /><strong>{names[a.owner]}</strong></span><div className="chain-argument"><span className="chain-state">{i === chain.length - 1 ? <><Icon name="shield" />Устоял</> : 'Начало'}</span><ArgumentSketch argument={a} compact /><details><summary>Довод целиком</summary><p>{a.text}</p></details></div>{i < chain.length - 1 && <span className="chain-link" aria-label="Засчитанное возражение">↓ ✓</span>}</li>)}</ol><h2>Ходы <span className="review-marks">{game.history.map(t => <span key={t.id} className={t.reply.accepted ? 'accepted' : 'rejected'}>{t.reply.accepted ? '✓' : '×'}</span>)}</span></h2><div className="duel-review-turns">{game.history.map((turn, i) => <details key={turn.id}><summary><span>{i + 1} · {names[turn.side]}</span><strong className={turn.reply.accepted ? 'accepted' : 'rejected'}>{turn.reply.accepted ? '✓ Засчитан' : '× Не засчитан'}</strong><span>{replyVisuals[turn.reply.id].reason}</span></summary><div><h3>Реплика</h3><p>{turn.reply.text}</p><h3>Цель возражения</h3><p>{turn.target.text}</p><h3>Решение Нокса</h3><p>{turn.reply.explanation}</p></div></details>)}</div></section>;
}
