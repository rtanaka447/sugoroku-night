import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOAL, activePlayer, advance, cards, chooseParity, isGame, passTurn, pickTarget, predict, restartGame, settleFinishDrinks, startGame, throwDice } from './src/game.ts';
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

test('drink totals follow the card when the turn is passed', () => {
  const totals = (round: ReturnType<typeof startGame>) => round.players.map(player => player.drinkUnits ?? 0);
  for (const [card, expected] of [
    ['self', [1, 0]], ['double', [2, 0]], ['next', [1, 1]], ['toast', [1, 1]], ['choose', [0, 0]], ['boost', [0, 0]],
  ] as const) {
    const landed = advance(withCard(card), [1]);
    assert.deepEqual(totals(landed), [0, 0]);
    assert.deepEqual(totals(passTurn(passTurn(landed))), expected);
  }
  const lead = withCard('lead');
  lead.players[1].position = 2;
  delete lead.players[1].drinkUnits;
  assert.ok(isGame(lead));
  assert.deepEqual(totals(passTurn(advance(lead, [1]))), [0, 1]);
  assert.deepEqual(totals(passTurn(pickTarget(advance(withCard('choose'), [1]), 1))), [1, 1]);
  assert.deepEqual(totals(passTurn(predict(chooseParity(advance(withCard('guess'), [1]), 0), 1))), [1, 1]);
});

test('a parity choice is saved before the roll and can only be resolved once', () => {
  const landed = advance(withCard('guess'), [1]);
  assert.equal(predict(landed, 3), landed);
  const chosen = chooseParity(landed, 0);
  assert.equal(chosen.event?.parity, 0);
  assert.equal(chosen.event?.prediction, null);
  assert.equal(chooseParity(chosen, 1), chosen);
  assert.equal(passTurn(chosen), chosen);
  const restored: unknown = JSON.parse(JSON.stringify(chosen));
  assert.ok(isGame(restored));
  assert.ok(!isGame({ ...chosen, event: { ...chosen.event, parity: 2 } }));
  assert.equal(activePlayer(predict(restored, 2)).position, 3);
  const missed = predict(restored, 3);
  assert.deepEqual(missed.event?.prediction, { die: 3, correct: false });
  assert.equal(activePlayer(missed).position, 1);
  assert.equal(predict(missed, 2), missed);
  assert.equal(activePlayer(passTurn(missed)).piece, 2);
});

test('reaching the goal ends the round and rematch rotates the starter', () => {
  const round = withCard('guess', GOAL - 1);
  round.players[0].position = GOAL - 2;
  const landed = advance(round, [1]);
  const finished = predict(chooseParity(landed, 1), 3);
  assert.equal(finished.phase, 'finished');
  assert.equal(activePlayer(finished).position, GOAL);
  assert.deepEqual(finished.players.map(player => player.drinkUnits), [0, GOAL]);
  const directFinish = advance(round, [6]);
  assert.equal(directFinish.phase, 'finished');
  assert.deepEqual(directFinish.players.map(player => player.drinkUnits), [0, GOAL]);
  assert.equal(passTurn(finished), finished);
  const rematch = restartGame(finished, random);
  assert.equal(rematch.phase, 'ready');
  assert.equal(activePlayer(rematch).piece, 2);
  assert.ok(rematch.players.every(player => player.position === 0 && player.dice === 1));
  assert.deepEqual(rematch.players.map(player => player.drinkUnits), [0, 0]);
});

test('a saved finish replaces the previous toast without counting the gap twice', () => {
  const round = startGame(players, random);
  const saved = {
    ...round, phase: 'finished' as const, event: null, rolls: [1],
    players: [
      { ...round.players[0], position: GOAL, drinkUnits: 3 },
      { ...round.players[1], position: GOAL - 3, drinkUnits: 5 },
    ],
  };
  const finished = settleFinishDrinks(saved, true);
  assert.equal(finished.phase, 'finished');
  assert.deepEqual(finished.players.map(player => player.drinkUnits), [2, 7]);
  assert.equal(settleFinishDrinks(finished, true), finished);
});
