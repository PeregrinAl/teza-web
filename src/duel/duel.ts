export type Side = 'player' | 'opponent';
export type Argument = { id: string; owner: Side; text: string };
export type Reply = { id: string; text: string; accepted: boolean; explanation: string };
export type Turn = { id: string; side: Side; target: Argument; reply: Reply };
export type Duel = {
  id: string; limit: number; remaining: number; active: Argument; attacker: Side;
  phase: 'ready' | 'judging' | 'error' | 'finished'; history: Turn[];
  pending?: { id: string; reply: Reply }; winner?: Side;
};
export type Event =
  | { type: 'submit'; gameId: string; requestId: string; reply: Reply }
  | { type: 'resolved'; gameId: string; requestId: string }
  | { type: 'failed'; gameId: string; requestId: string }
  | { type: 'retry'; gameId: string; requestId: string };
export const question = 'Нужно ли полностью закрыть центр для автомобилей?';
export const initialArgument: Argument = { id: 'opening', owner: 'opponent', text: 'Автомобили создают шум. Поэтому центр нужно полностью закрыть для любых машин, без исключений.' };
export const playerReplies: Reply[] = [
  { id: 'exceptions', text: 'Снижение шума не оправдывает запрет без исключений: экстренным службам и маломобильным жителям всё равно нужен доступ.', accepted: true,
    explanation: 'Засчитано. Вы оспорили переход от полезной цели к слишком широкому решению. Снижение шума само по себе не обосновывает запрет для любых машин. Доступ экстренных служб — конкретное упущенное условие.' },
  { id: 'personal', text: 'Ты просто не любишь автомобилистов. Поэтому твоё предложение неверно.', accepted: false,
    explanation: 'Не засчитано. Предположение о мотивах Миры не опровергает её довод. Это личная атака вместо ответа на связь между шумом и полным запретом.' },
  { id: 'slope', text: 'Сначала запретят машины, а потом вообще не разрешат выходить из дома.', accepted: false,
    explanation: 'Не засчитано. Переход от ограничения машин к запрету выходить из дома ничем не обоснован. Эта цепочка последствий не отвечает на довод о шуме.' },
];
const opponentReplies: Reply[] = [
  { id: 'all-or-nothing', text: 'Если оставить хотя бы одно исключение, уменьшить шум вообще не получится.', accepted: false,
    explanation: 'Не засчитано. Здесь ложная развилка: либо абсолютный запрет, либо никакого эффекта. Мира не объяснила, почему исключения для необходимых поездок исключают снижение шума.' },
  { id: 'repeat', text: 'Но тишина очень важна, поэтому полный запрет всё-таки нужен.', accepted: false,
    explanation: 'Не засчитано. Повтор важности цели не отвечает на возражение о необходимых поездках. Упущенное условие доступа осталось без ответа.' },
  { id: 'everyone', text: 'Все наверняка поддержат запрет. Значит, исключения не нужны.', accepted: false,
    explanation: 'Не засчитано. Предполагаемая поддержка не устраняет необходимость доступа. Даже согласие большинства само по себе не обосновывает отсутствие исключений.' },
];
export function nextOpponentReply(game: Duel): Reply {
  const index = game.history.filter(t => t.side === 'opponent').length;
  return opponentReplies[index % opponentReplies.length];
}
export function createDuel(limit: number, id: string): Duel {
  if (![2, 5, 10].includes(limit)) throw new Error('Unsupported demo limit');
  return { id, limit, remaining: limit, active: initialArgument, attacker: 'player', phase: 'ready', history: [] };
}
export function transition(game: Duel, event: Event): Duel {
  if (event.gameId !== game.id || game.phase === 'finished') return game;
  if (event.type === 'submit') {
    if (game.phase !== 'ready' || game.history.some(t => t.id === event.requestId)) return game;
    return { ...game, phase: 'judging', pending: { id: event.requestId, reply: event.reply } };
  }
  if (!game.pending || game.pending.id !== event.requestId) return game;
  if (event.type === 'retry') return game.phase === 'error' ? { ...game, phase: 'judging' } : game;
  if (game.phase !== 'judging') return game;
  if (event.type === 'failed') return { ...game, phase: 'error' };
  const reply = game.pending.reply;
  const history = [...game.history, { id: game.pending.id, side: game.attacker, target: game.active, reply }];
  if (reply.accepted) return { ...game, history, pending: undefined, phase: 'ready',
    active: { id: game.pending.id, text: reply.text, owner: game.attacker },
    attacker: game.active.owner, remaining: game.limit };
  const remaining = game.remaining - 1;
  return { ...game, history, remaining, pending: undefined, phase: remaining === 0 ? 'finished' : 'ready',
    ...(remaining === 0 ? { winner: game.active.owner } : {}) };
}
// Explicit prototype boundary. No network, randomness or free-text scoring.
// A future judge needs its own validated result contract, not the graph-generation API.
export async function evaluateScenario(_reply: Reply, fail = false): Promise<void> {
  await new Promise<void>(resolve => window.setTimeout(resolve, 650));
  if (fail) throw new Error('Demonstration processing failure');
}
