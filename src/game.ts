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
} as const;

export type Card = keyof typeof cards;
export type PlayerSetup = { name: string; piece: number };
export type Player = PlayerSetup & { position: number; dice: 1 | 2 };
export type Event = {
  card: Card;
  target: number | null;
  prediction: { die: number; correct: boolean } | null;
  landed: number;
};
type Round = {
  players: Player[];
  track: (Card | null)[];
  turn: number;
  rolls: number[];
};
export type Game = Round & (
  | { phase: 'ready'; event: null }
  | { phase: 'card'; event: Event }
  | { phase: 'finished'; event: Event | null }
);

const deck: Card[] = ['self', 'self', 'double', 'double', 'next', 'next', 'next', 'lead', 'lead', 'toast', 'toast', 'choose', 'choose', 'guess', 'guess', 'boost', 'boost'];

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const shuffled = [...values];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function intBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && min <= value && value <= max;
}

function isCard(value: unknown): value is Card {
  return typeof value === 'string' && Object.hasOwn(cards, value);
}

export function isGame(value: unknown): value is Game {
  if (!isRecord(value)) return false;
  const { players, track, turn, rolls, phase, event } = value;
  if (!Array.isArray(players) || !intBetween(players.length, 2, 6) || !intBetween(turn, 0, players.length - 1)) return false;
  if (!players.every(player => isRecord(player) && typeof player.name === 'string'
    && intBetween(player.piece, 1, 10) && intBetween(player.position, 0, GOAL) && intBetween(player.dice, 1, 2))) return false;
  if (!Array.isArray(track) || track.length !== GOAL + 1 || track[0] !== null || track[GOAL] !== null
    || !track.slice(1, -1).every(isCard)) return false;
  if (!Array.isArray(rolls) || rolls.length > 2 || !rolls.every(roll => intBetween(roll, 1, 6))) return false;
  if (phase === 'ready') return event === null && rolls.length === 0;
  if ((phase !== 'card' && phase !== 'finished') || rolls.length === 0) return false;
  if (event === null) return phase === 'finished';
  if (!isRecord(event) || !isCard(event.card) || !intBetween(event.landed, 1, GOAL - 1)
    || (event.target !== null && !intBetween(event.target, 0, players.length - 1))) return false;
  const { prediction } = event;
  return prediction === null
    || (isRecord(prediction) && intBetween(prediction.die, 1, 6) && typeof prediction.correct === 'boolean');
}

export function startGame(players: readonly PlayerSetup[], random = Math.random): Game {
  const opener = shuffle<Card>(['next', 'choose', 'self'], random);
  const middle = shuffle(deck, random);
  const ending = shuffle<Card>(['lead', 'guess', 'toast'], random);
  return {
    players: players.map(player => ({ ...player, position: 0, dice: 1 })),
    track: [null, ...opener, ...middle, ...ending, null],
    turn: 0,
    phase: 'ready',
    rolls: [],
    event: null,
  };
}

export function activePlayer(game: Game): Player {
  return game.players[game.turn];
}

export function throwDice(count: 1 | 2, random = Math.random): number[] {
  return Array.from({ length: count }, () => 1 + Math.floor(random() * 6));
}

export function advance(game: Game, rolls: number[]): Game {
  if (game.phase !== 'ready') return game;
  const player = activePlayer(game);
  const position = Math.min(GOAL, player.position + rolls.reduce((sum, die) => sum + die, 0));
  const moved: Player = { ...player, position, dice: 1 };
  const players = game.players.map((item, index) => index === game.turn ? moved : item);
  if (position === GOAL) return { ...game, players, phase: 'finished', rolls };
  const card = game.track[position];
  if (!card) return game;
  const event: Event = { card, target: null, prediction: null, landed: position };
  return { ...game, players, phase: 'card', rolls, event };
}

export function pickTarget(game: Game, target: number): Game {
  if (game.phase !== 'card' || game.event.card !== 'choose' || game.event.target !== null) return game;
  if (!game.players[target] || target === game.turn) return game;
  return { ...game, event: { ...game.event, target } };
}

export function predict(game: Game, parity: 0 | 1, die: number): Game {
  if (game.phase !== 'card' || game.event.card !== 'guess' || game.event.prediction) return game;
  const correct = die % 2 === parity;
  const player = activePlayer(game);
  const position = correct ? Math.min(GOAL, player.position + 2) : player.position;
  const players = game.players.map((item, index) => index === game.turn ? { ...player, position } : item);
  const event = { ...game.event, prediction: { die, correct } };
  const phase = position === GOAL ? 'finished' : 'card';
  return { ...game, players, event, phase };
}

export function passTurn(game: Game): Game {
  if (game.phase !== 'card') return game;
  const players = game.event.card === 'boost'
    ? game.players.map<Player>((player, index) => index === game.turn ? { ...player, dice: 2 } : player)
    : game.players;
  return { ...game, players, turn: (game.turn + 1) % players.length, phase: 'ready', rolls: [], event: null };
}

export function restartGame(game: Game, random = Math.random): Game {
  return startGame([...game.players.slice(1), game.players[0]], random);
}
