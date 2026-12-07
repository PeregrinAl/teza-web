import { describe, expect, it } from 'vitest';
import { createDuel, nextOpponentReply, playerReplies, transition, type Duel, type Reply } from './duel';
function submit(game: Duel, reply: Reply, id: string) { return transition(game, { type: 'submit', gameId: game.id, requestId: id, reply }); }
function resolve(game: Duel) { return transition(game, { type: 'resolved', gameId: game.id, requestId: game.pending!.id }); }
const rejected = playerReplies[1], accepted = playerReplies[0];
describe('duel rules: GAME-AC-03/05/09', () => {
  it('finishes after exactly two rejected attempts; no further moves are accepted', () => {
    let game = createDuel(2, 'game');
    game = resolve(submit(game, rejected, 'one'));
    expect(game).toMatchObject({ remaining: 1, attacker: 'player', phase: 'ready', active: { owner: 'opponent', id: 'opening' } });
    game = resolve(submit(game, rejected, 'two'));
    expect(game).toMatchObject({ remaining: 0, phase: 'finished', winner: 'opponent' });
    expect(game.history).toHaveLength(2);
    expect(submit(game, accepted, 'three')).toBe(game);
  });
  it('accepts the last attempt, changes roles and resets the full per-argument limit', () => {
    let game = resolve(submit(createDuel(2, 'game'), rejected, 'one'));
    game = resolve(submit(game, accepted, 'two'));
    expect(game).toMatchObject({ remaining: 2, attacker: 'opponent', phase: 'ready', active: { owner: 'player', text: accepted.text } });
    expect(game.winner).toBeUndefined();
    for (let i = 0; i < 2; i++) game = resolve(submit(game, nextOpponentReply(game), `opponent-${i}`));
    expect(game.winner).toBe('player'); expect(game.history).toHaveLength(4);
  });
  it('does not spend a turn on failure and retries the same pending move', () => {
    const waiting = submit(createDuel(2, 'game'), rejected, 'one');
    const error = transition(waiting, { type: 'failed', gameId: 'game', requestId: 'one' });
    expect(error).toMatchObject({ phase: 'error', remaining: 2, history: [] });
    const retry = transition(error, { type: 'retry', gameId: 'game', requestId: 'one' });
    expect(resolve(retry)).toMatchObject({ remaining: 1, phase: 'ready' });
    expect(resolve(retry).history).toHaveLength(1);
  });
  it('ignores a repeated submit, repeated delivery and the response of an earlier game', () => {
    const waiting = submit(createDuel(2, 'game'), rejected, 'one');
    expect(submit(waiting, accepted, 'another')).toBe(waiting);
    const done = resolve(waiting);
    expect(transition(done, { type: 'resolved', gameId: 'game', requestId: 'one' })).toBe(done);
    expect(submit(done, rejected, 'one')).toBe(done);
    const newGame = submit(createDuel(2, 'new-game'), accepted, 'new-turn');
    expect(transition(newGame, { type: 'resolved', gameId: 'game', requestId: 'one' })).toBe(newGame);
  });
});
