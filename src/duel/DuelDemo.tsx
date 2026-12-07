import { useEffect, useRef, useState } from 'react';
import { createDuel, evaluateScenario, initialArgument, nextOpponentReply, playerReplies, question, transition, type Duel, type Event, type Side } from './duel';
import './duel.css';
const names: Record<Side, string> = { player: 'Вы', opponent: 'Мира' };
function JudgeSeal() {
  return <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="1" /><path d="M18 34 29 21 40 30 51 21 62 34 55 57 40 64 25 57Z" fill="currentColor" opacity=".15" /><path d="m27 34 8 3m18-3-8 3M33 46l7 5 7-5m-11 9 2 6m6-6-2 6" stroke="currentColor" strokeWidth="2" fill="none" /><path d="m25 14-4-7m34 7 4-7" stroke="currentColor" /></svg>;
}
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
  return <div className="duel-app">
    <a className="skip-link" href="#duel-main" onClick={e => { e.preventDefault(); heading.current?.focus(); }}>К содержимому</a>
    <header className="site-header duel-header"><a className="brand" href="#/catalog">teza<span className="brand-dot">✳</span></a><span className="duel-wordmark">ДУЭЛЬ АРГУМЕНТОВ</span><a className="text-button" href="#/catalog">← К вопросам</a></header>
    <main id="duel-main" className="container duel-main">
      <div className="duel-demo-notice"><span className="duel-live-dot" /><span>Учебная партия: реплики и решения подготовлены заранее, AI не вызывается</span></div>
      {!game ? <>
        <section className="duel-intro"><div><span className="eyebrow">ОДИН ДОВОД. ПОСЛЕДНЕЕ СЛОВО — ЗА ЛОГИКОЙ.</span><h1 ref={heading} tabIndex={-1}>Сможете<br /><em>возразить?</em></h1><p>Убедительная мысль или красивая ошибка?<br />Выберите ответ и проверьте, устоит ли довод.</p><span className="duel-duration">Одна учебная тема · около двух минут · без регистрации</span></div><div className="duel-poster"><div className="duel-poster-top">УЧЕБНАЯ ДУЭЛЬ <span>01 /</span></div><span className="duel-poster-vs">vs</span><div className="duel-poster-sides"><span>ВЫ<small>против полного запрета</small></span><span>МИРА<small>за полный запрет</small></span></div><div className="duel-poster-judge"><JudgeSeal /><span>Нокс<small>Вампир-нотариус · отдельный арбитр</small></span></div></div></section>
        <section className="duel-setup" aria-labelledby="duel-setup-title"><div className="duel-setup-topic"><span className="eyebrow">ТЕМА ПАРТИИ</span><h2 id="duel-setup-title">{question}</h2><p className="muted">Вымышленная дискуссия. Мира начинает с довода за запрет, вы первым предъявляете возражение.</p></div><div><fieldset className="duel-limits"><legend>Попыток против одного довода</legend><div>{[2, 5, 10].map(n => <label key={n} className={limit === n ? 'chosen' : ''}><input type="radio" name="limit" value={n} checked={limit === n} onChange={() => setLimit(n)} /><strong>{n}</strong><span>попыток</span></label>)}</div></fieldset><p className="duel-rule-hint">Меньше попыток — сложнее атаковать. Это настройки прототипа, не игровой баланс.</p><button className="primary duel-start" onClick={start}>Начать дуэль <span>↗</span></button></div></section>
        <section className="duel-rules" aria-label="Правила дуэли"><div><span>01</span><h3>Возражайте по существу</h3><p>Выбирайте подготовленную реплику. Нокс объяснит, засчитан ли ответ.</p></div><div><span>02</span><h3>Перехватите инициативу</h3><p>Засчитанный ответ становится активным доводом. Роли меняются, соперник получает полный лимит.</p></div><div><span>03</span><h3>Дайте доводу устоять</h3><p>Ровно {limit} незасчитанных попыток — и побеждает владелец довода. Сбой попытку не расходует.</p></div></section>
      </> : <>
        <div className="duel-game-title"><div><span className="eyebrow">ДУЭЛЬ · {game.limit} ПОПЫТОК НА ДОВОД</span><h1 ref={heading} tabIndex={-1}>{finished ? review ? 'Разбор партии' : game.winner === 'player' ? 'Вы победили.' : 'Мира победила.' : 'Чей довод устоит?'}</h1></div><button className="text-button" onClick={reset}>{finished ? 'Новая партия ↗' : 'К настройке ↗'}</button></div>
        <p className="duel-question">{question}</p>
        <section className="duel-scoreboard" aria-label="Состояние дуэли"><div><span className="eyebrow">{finished ? 'ДУЭЛЬ ЗАВЕРШЕНА' : 'СЕЙЧАС АТАКУЕТ'}</span><strong>{finished ? `Победитель: ${names[game.winner!]}` : game.attacker === 'player' ? 'Ваш ход' : 'Ход Миры'}</strong></div><div className="duel-attempts" aria-label={`Осталось попыток: ${game.remaining} из ${game.limit}`}><strong>{game.remaining}<small> / {game.limit}</small></strong><span>попыток у атакующего</span></div><div className={`duel-verdict ${last ? last.reply.accepted ? 'accepted' : 'rejected' : ''}`}><span className="eyebrow">ПОСЛЕДНИЙ ВЕРДИКТ</span><strong>{last ? last.reply.accepted ? '✓ Засчитан' : '× Не засчитан' : 'Пока нет решения'}</strong></div></section>
        {finished ? <>
          {!review && <section className={`duel-result ${game.winner === 'player' ? 'win' : 'loss'}`}><span className="result-seal" aria-hidden="true">{game.winner === 'player' ? '✳' : '◇'}</span><div><span className="eyebrow">{game.winner === 'player' ? 'ВАШ ДОВОД УСТОЯЛ' : 'ДОВОД МИРЫ УСТОЯЛ'}</span><h2>{game.active.text}</h2><p>{names[game.attacker]} {game.attacker === 'player' ? 'исчерпали' : 'исчерпала'} все попытки ({game.limit} из {game.limit}) против этого довода. Ни одно возражение в этом цикле не засчитано.</p><button className="primary" onClick={() => setReview(true)}>Разобрать партию →</button><p className="duel-fineprint">Это результат учебной партии, а не доказательство истинности позиции.</p></div></section>}
          {review && <DuelReview game={game} />}
        </> : <>
          <div className="duel-arena"><section className="duel-active" aria-label="Активный довод"><div className="duel-player-label"><span className={`duel-avatar ${game.active.owner}`}>{game.active.owner === 'player' ? 'В' : 'М'}</span><span><strong>{names[game.active.owner]}</strong><small>Защищает активный довод</small></span><span className="duel-active-badge">АКТИВНЫЙ</span></div><blockquote>{game.active.text}</blockquote><p className="duel-target-hint">Возражение должно отвечать именно на этот довод.</p></section><aside className="duel-judge" aria-label="Решение судьи"><div className="duel-judge-heading"><JudgeSeal /><div><strong>Нокс</strong><span>Вампир-нотариус · арбитр</span></div></div><span className="eyebrow">{game.phase === 'judging' ? 'ПРОВЕРЯЕТ РЕПЛИКУ' : game.phase === 'error' ? 'ОБРАБОТКА ПРЕРВАНА' : 'ПОСЛЕДНЕЕ РЕШЕНИЕ'}</span><div aria-live="polite" aria-atomic="true">{game.phase === 'judging' ? <p role="status">Сверяю с учебным сценарием…<br /><span className="duel-fineprint">Попытка пока не расходуется.</span></p> : game.phase === 'error' ? <div role="alert"><p>Демонстрационный сбой обработки. Ход не оценён, попытка не потрачена.</p><button className="outline" onClick={retry}>Повторить обработку</button></div> : <p>{last ? last.reply.explanation : '«Цель может быть благой. Но следует ли из неё именно это решение? Предъявите возражение — и разберём переход к выводу».'}</p>}</div>{last?.reply.accepted && game.phase === 'ready' && <p className="duel-role-change">Роли сменились. {names[game.attacker]} получает полный лимит: {game.limit}.</p>}</aside></div>
          <section className="duel-moves" aria-label="Предъявление контраргумента"><div className="duel-moves-top"><span className="eyebrow">{game.attacker === 'player' ? 'ВЫ АТАКУЕТЕ' : 'МИРА АТАКУЕТ'}</span><h2>{game.attacker === 'player' ? 'Что вы возразите?' : 'Теперь ответ держите вы.'}</h2><p className="muted">{game.attacker === 'player' ? 'Выберите реплику. Ответ судьи будет объяснён после хода.' : 'Мира — сценарный соперник. Дайте ей слово, чтобы увидеть следующий подготовленный ответ.'}</p></div>
            <form onSubmit={e => { e.preventDefault(); submit(); }}><fieldset className="duel-replies" disabled={game.phase !== 'ready'}><legend className="sr-only">Подготовленные контраргументы</legend>{(game.attacker === 'player' ? playerReplies : [nextOpponentReply(game)]).map((r, i) => game.attacker === 'player' ? <label key={r.id} className={`duel-reply ${selection === r.id ? 'selected' : ''}`}><input type="radio" name="reply" value={r.id} checked={selection === r.id} onChange={() => setSelection(r.id)} /><span className="duel-reply-number">0{i + 1}</span><span>{r.text}</span><span className="duel-reply-check" aria-hidden="true">{selection === r.id ? '●' : '○'}</span></label> : <blockquote className="duel-opponent-reply" key={r.id}>{r.text}</blockquote>)}</fieldset><div className="duel-submit-row"><button className="primary" disabled={game.phase !== 'ready' || (game.attacker === 'player' && !selection)}>{game.phase === 'judging' ? 'Арбитр рассматривает ход…' : game.attacker === 'player' ? 'Предъявить контраргумент →' : 'Ход соперника →'}</button><span>Содержимое реплик фиксировано.<br />Свободный текст пока не оценивается.</span></div></form>
          </section>
          <details className="duel-error-demo"><summary>Проверить сбой обработки</summary><label><input type="checkbox" checked={simulateFailure} disabled={game.phase !== 'ready'} onChange={e => setSimulateFailure(e.target.checked)} />Следующий ход прервётся демонстрационной ошибкой. Повтор сохранит реплику и попытку.</label></details>
          {!!game.history.length && <details className="duel-history"><summary>История · {game.history.length} {game.history.length === 1 ? 'ход' : 'ходов'}</summary><ol>{game.history.map((turn, i) => <li key={turn.id}><span>{i + 1}. {names[turn.side]}</span><strong className={turn.reply.accepted ? 'accepted' : 'rejected'}>{turn.reply.accepted ? 'Засчитан' : 'Не засчитан'}</strong><p>{turn.reply.text}</p></li>)}</ol></details>}
        </>}
      </>}
      <footer className="duel-footer"><span>Учебная партия хранится только в этой вкладке. Перезагрузка сбросит её.</span><a href="#/catalog">Вернуться к вопросам ↗</a></footer>
    </main>
  </div>;
}
function DuelReview({ game }: { game: Duel }) {
  const chain = [initialArgument, ...game.history.filter(t => t.reply.accepted).map(t => ({ id: t.id, text: t.reply.text, owner: t.side }))];
  return <section className="duel-review" aria-label="Разбор партии"><div className="duel-review-title"><h2>Как развивался спор</h2><p className="muted">Цепочка принятых доводов и все попытки возражения. Разбор не меняет итог и не вызывает AI.</p></div><ol className="duel-chain">{chain.map((a, i) => <li key={a.id}><span className="duel-chain-step">{String(i + 1).padStart(2, '0')}</span><div><span className="eyebrow">{names[a.owner]} · {i === chain.length - 1 ? 'ДОВОД УСТОЯЛ' : 'СТАРТОВЫЙ ДОВОД'}</span><h3>{a.text}</h3>{i < chain.length - 1 && <p className="duel-chain-arrow">↓ Засчитанное возражение</p>}</div></li>)}</ol><h2>Каждый ход — с объяснением</h2><div className="duel-review-turns">{game.history.map((turn, i) => <details key={turn.id}><summary><span>Ход {i + 1} · {names[turn.side]}</span><strong className={turn.reply.accepted ? 'accepted' : 'rejected'}>{turn.reply.accepted ? '✓ Засчитан' : '× Не засчитан'}</strong><span>{turn.reply.text}</span></summary><div><h3>Цель возражения</h3><p>{turn.target.text}</p><h3>Решение Нокса</h3><p>{turn.reply.explanation}</p></div></details>)}</div><p className="duel-fineprint">Первый срез показывает цепочку партии. Редактор сохранённых карт, экспорт и переоценка другим судьёй сюда не подключены.</p></section>;
}
