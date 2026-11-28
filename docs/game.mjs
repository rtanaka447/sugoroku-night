export const GOAL = 24;

export const cards = {
  self: { title: 'まずは一口', icon: '杯' },
  double: { title: 'もう一口', icon: '重' },
  next: { title: '次の人と乾杯', icon: '双' },
  lead: { title: '首位に乾杯', icon: '冠' },
  toast: { title: '全員で乾杯', icon: '輪' },
  choose: { title: '乾杯相手を指名', icon: '指' },
  guess: { title: '奇数か、偶数か', icon: '賽' },
  boost: { title: '次はダイス2個', icon: '倍' },
};

const deck = ['self', 'self', 'double', 'double', 'next', 'next', 'next', 'lead', 'lead', 'toast', 'toast', 'choose', 'choose', 'guess', 'guess', 'boost', 'boost'];

function shuffle(values, random) {
  const shuffled = [...values];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function startGame(players, random = Math.random) {
  const opener = shuffle(['next', 'choose', 'self'], random);
  const middle = shuffle(deck, random);
  const ending = shuffle(['lead', 'guess', 'toast'], random);
  return {
    players: players.map(player => ({ ...player, position: 0, dice: 1 })),
    track: [null, ...opener, ...middle, ...ending, null],
    turn: 0,
    phase: 'ready',
    rolls: [],
    event: null,
  };
}

export function activePlayer(game) {
  return game.players[game.turn];
}

export function throwDice(count, random = Math.random) {
  return Array.from({ length: count }, () => 1 + Math.floor(random() * 6));
}

export function advance(game, rolls) {
  if (game.phase !== 'ready') return game;
  const player = activePlayer(game);
  const position = Math.min(GOAL, player.position + rolls.reduce((sum, die) => sum + die, 0));
  const moved = { ...player, position, dice: 1 };
  const players = game.players.map((item, index) => index === game.turn ? moved : item);
  if (position === GOAL) return { ...game, players, phase: 'finished', rolls };
  const card = game.track[position];
  const event = { card, target: null, prediction: null, landed: position };
  return { ...game, players, phase: 'card', rolls, event };
}

export function pickTarget(game, target) {
  if (game.phase !== 'card' || game.event.card !== 'choose' || game.event.target !== null) return game;
  if (!game.players[target] || target === game.turn) return game;
  return { ...game, event: { ...game.event, target } };
}

export function predict(game, parity, die) {
  if (game.phase !== 'card' || game.event.card !== 'guess' || game.event.prediction) return game;
  const correct = die % 2 === parity;
  const player = activePlayer(game);
  const position = correct ? Math.min(GOAL, player.position + 2) : player.position;
  const players = game.players.map((item, index) => index === game.turn ? { ...player, position } : item);
  const event = { ...game.event, prediction: { die, correct } };
  const phase = position === GOAL ? 'finished' : 'card';
  return { ...game, players, event, phase };
}

export function passTurn(game) {
  if (game.phase !== 'card') return game;
  const players = game.event.card === 'boost'
    ? game.players.map((player, index) => index === game.turn ? { ...player, dice: 2 } : player)
    : game.players;
  return { ...game, players, turn: (game.turn + 1) % players.length, phase: 'ready', rolls: [], event: null };
}

export function restartGame(game, random = Math.random) {
  return startGame([...game.players.slice(1), game.players[0]], random);
}
