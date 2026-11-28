import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOAL, activePlayer, advance, cards, isGame, passTurn, pickTarget, predict, restartGame, startGame, throwDice } from './src/game.ts';
import type { Card } from './src/game.ts';

const players = [{ name: '同じ名前', piece: 1 }, { name: '同じ名前', piece: 2 }];
const random = () => 0;

function withCard(card: Card, position = 1) {
  const round = startGame(players, random);
  round.track[position] = card;
  return round;
}

test('the board contains a valid card on every playable square', () => {
  const round = startGame(players, random);
  assert.equal(round.track.length, GOAL + 1);
  assert.equal(round.track[0], null);
  assert.equal(round.track[GOAL], null);
  assert.ok(round.track.slice(1, -1).every(card => card !== null && Object.hasOwn(cards, card)));
  assert.deepEqual(throwDice(2, random), [1, 1]);
  assert.deepEqual(throwDice(1, () => 0.999), [6]);
});

test('landing and choosing a target respect player identity and lock after selection', () => {
  const landed = advance(withCard('choose'), [1]);
  assert.equal(landed.phase, 'card');
  assert.equal(activePlayer(landed).position, 1);
  assert.equal(pickTarget(landed, 0), landed);
  const chosen = pickTarget(landed, 1);
  assert.equal(chosen.event?.target, 1);
  assert.equal(pickTarget(chosen, 1), chosen);
  assert.equal(activePlayer(passTurn(chosen)).piece, 2);
});

test('stored rounds keep their phase and malformed data is rejected', () => {
  const ready = withCard('choose');
  const landed = advance(ready, [1]);
  assert.ok(isGame(JSON.parse(JSON.stringify(ready))));
  assert.ok(isGame(JSON.parse(JSON.stringify(landed))));
  assert.ok(!isGame({ ...landed, event: null }));
  assert.ok(!isGame({ ...ready, turn: -1 }));
});

test('a dice bonus is scoped to the same player and consumed on their next move', () => {
  const passed = passTurn(advance(withCard('boost'), [1]));
  assert.equal(activePlayer(passed).dice, 1);
  const returned = passTurn(advance(passed, [2]));
  assert.equal(activePlayer(returned).dice, 2);
  assert.equal(activePlayer(advance(returned, [4, 5])).dice, 1);
});

test('goal, prediction and rematch reset the round and rotate the starter', () => {
  const round = withCard('guess', GOAL - 1);
  round.players[0].position = GOAL - 2;
  const landed = advance(round, [1]);
  const missed = predict(landed, 0, 3);
  assert.equal(missed.phase, 'card');
  assert.equal(predict(missed, 1, 3), missed);
  const finished = predict(landed, 1, 3);
  assert.equal(finished.phase, 'finished');
  assert.equal(activePlayer(finished).position, GOAL);
  assert.equal(advance(round, [6]).phase, 'finished');
  assert.equal(passTurn(finished), finished);
  const rematch = restartGame(finished, random);
  assert.equal(rematch.phase, 'ready');
  assert.equal(activePlayer(rematch).piece, 2);
  assert.ok(rematch.players.every(player => player.position === 0 && player.dice === 1));
});
