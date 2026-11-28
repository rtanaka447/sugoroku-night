import { GOAL, cards, isGame, startGame, activePlayer, leaderIndex, throwDice, advance, pickTarget, chooseParity, predict, passTurn, restartGame, settleFinishDrinks } from './game.ts';
import type { Game, Player, PlayerSetup } from './game.ts';
import diceSound from './dice_hit.mp3?inline';
import './table.css';

const appElement = document.querySelector<HTMLElement>('#app');
const soundButton = document.querySelector<HTMLButtonElement>('#sound');
if (!appElement || !soundButton) throw new Error('Game controls are missing.');
const app = appElement;
const sound = new Audio(diceSound);
sound.volume = 0.65;
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => {
      console.warn('オフライン用のファイルを保存できませんでした。', error);
    });
  });
}
const storageKey = 'sugoroku-night-round-v1';
const rollDuration = 900;
const rollResultDuration = 1000;
const moveStepDuration = 1000 / 3;
let game = restore();
let muted = false;
let diceRoll: { values: number[]; phase: 'rolling' | 'settled' } | null = null;
let setup: PlayerSetup[] = game?.players ?? [{ name: '', piece: 1 }, { name: '', piece: 2 }];

function restore(): Game | null {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (!stored) return null;
    const data: unknown = JSON.parse(stored);
    if (!isGame(data)) return null;
    return data.phase === 'finished' ? settleFinishDrinks(data, true) : data;
  } catch {
    return null;
  }
}

function save(next: Game | null) {
  game = next;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // The current round can continue when storage is unavailable.
  }
  render();
}

function safe(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

function piece(number: number, extra = '') {
  return `<img class="piece ${extra}" src="./assets/piece${number}.webp" alt="" width="64" height="64">`;
}

function dice(value: number) {
  const positions = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
  return `<span class="die" aria-label="${value}">${Array.from({ length: 9 }, (_, i) =>
    `<i class="${positions[value].includes(i + 1) ? 'pip' : ''}"></i>`).join('')}</span>`;
}

function bowl(values: number[], rolling = false) {
  return `<div class="bowl${rolling ? ' rolling' : ''}" aria-hidden="true"${rolling ? ` style="--roll-duration: ${rollDuration}ms"` : ''}><div class="dice">${values.map(dice).join('')}</div></div>`;
}

function rollPanel(heading: string, restingDice: number[], action: 'roll' | 'roll-prediction') {
  const values = diceRoll?.values ?? restingDice;
  const rolling = diceRoll?.phase === 'rolling';
  const result = values.length === 2 ? `${values[0]} ＋ ${values[1]} ＝ ${values[0] + values[1]}` : `${values[0]}！`;
  return `<div class="roll">
    <div class="turn">${heading}</div>
    <div class="roll-bowl">${bowl(values, rolling)}</div>
    ${diceRoll?.phase === 'settled' ? `<div class="roll-result" role="status" aria-label="出目">${result}</div>` :
      `<button type="button" class="primary" data-action="${action}" ${rolling ? 'disabled' : ''}>${rolling ? '転がっています…' : 'サイコロを振る'}</button>`}
  </div>`;
}

function renderSetup() {
  app.innerHTML = `
    <div class="setup">
      <section class="cover">
        <div class="cover-copy">
          <h1>乾杯<br><span>すごろく</span></h1>
          <p>振って、進んで、乾杯。<br>一番乗りで、今夜の卓を制しよう。</p>
        </div>
        <div class="cover-art">${bowl([5, 3])}${piece(1, 'beer')}${piece(2, 'whisky')}</div>
      </section>
      <form id="setup" class="setup-panel">
        <h2>今夜のメンバー</h2>
        <fieldset class="counts">
          <legend>人数</legend>
          ${[2, 3, 4, 5, 6].map(count => `<button type="button" data-count="${count}" aria-pressed="${setup.length === count}">${count}人</button>`).join('')}
        </fieldset>
        <div class="member-list">
          ${setup.map((player, index) => `<div class="member">
            <button type="button" class="piece-select" data-piece="${index}" aria-label="${index + 1}人目のコマを変更">${piece(player.piece)}</button>
            <input aria-label="${index + 1}人目の名前" data-name="${index}" maxlength="16" value="${safe(player.name)}" placeholder="プレイヤー${index + 1}" autocomplete="off">
          </div>`).join('')}
        </div>
        <button type="submit" class="primary">ゲームを始める</button>
        <p class="small">端末を回して遊ぶ、2〜6人用。</p>
      </form>
    </div>`;
}

function board(game: Game) {
  const current = activePlayer(game);
  return `<section class="board-panel" aria-label="盤面">
    <div class="board-head"><h2>盤面</h2><span>ゴールまで <strong>${GOAL - current.position}</strong> マス</span></div>
    <ol class="track">
      ${game.track.map((card, index) => {
        const occupants = game.players.filter(player => player.position === index);
        return `<li class="tile ${current.position === index ? 'current' : ''} ${index === GOAL ? 'goal' : ''}" aria-label="${index === 0 ? 'スタート' : index === GOAL ? 'ゴール' : index + 'マス目'}">
          <span>${index === 0 ? '始' : index === GOAL ? '終' : index}</span>
          <div class="occupants">${occupants.map(player => piece(player.piece, player === current ? 'active-piece' : '')).join('')}</div>
        </li>`;
      }).join('')}
    </ol>
    <ul class="standings">${game.players.map((player, index) => `<li class="${index === game.turn ? 'active' : ''}">
      ${piece(player.piece)}
      <span class="standing-name">${safe(player.name)}${player.dice === 2 ? '<small class="bonus">次は2個</small>' : ''}</span>
      <span class="standing-stats">
        <strong>${player.position}<small> / ${GOAL}</small></strong>
        <span class="drink-count" title="この対局で飲んだ杯数"><span aria-hidden="true">🍺</span> ${(player.drinkUnits ?? 0) / 2}杯</span>
      </span>
    </li>`).join('')}</ul>
  </section>`;
}

function drinkAction(drinkers: readonly Player[], cups: number, everyone = false) {
  return `<div class="drink-action">
    <div class="drink-amount"><span aria-hidden="true">🍺</span> <strong>${cups}<small>杯${drinkers.length > 1 ? 'ずつ' : ''}</small></strong></div>
    <div class="drink-players">${everyone
      ? `<span class="group-pieces">${drinkers.map(drinker => piece(drinker.piece)).join('')}</span><strong>全員</strong>`
      : drinkers.map(drinker => `<span class="drink-player">${piece(drinker.piece)}<strong>${safe(drinker.name)}</strong></span>`).join('')}
    </div>
  </div>`;
}

function eventPanel(game: Extract<Game, { phase: 'card' }>) {
  const { card, target, parity, prediction } = game.event;
  const player = activePlayer(game);
  const following = game.players[(game.turn + 1) % game.players.length];
  const leader = game.players[leaderIndex(game)];
  const next = `<button type="button" class="primary handoff" data-action="pass" aria-label="${safe(following.name)}に渡す">
    <span aria-hidden="true">→</span> ${piece(following.piece)} ${safe(following.name)}
  </button>`;
  let content;
  let controls = next;
  switch (card) {
    case 'self': content = drinkAction([player], 0.5); break;
    case 'double': content = drinkAction([player], 1); break;
    case 'next': content = drinkAction([player, following], 0.5); break;
    case 'lead': content = drinkAction([leader], 0.5); break;
    case 'toast': content = drinkAction(game.players, 0.5, true); break;
    case 'boost':
      content = `<div class="drink-amount"><span aria-hidden="true">🎲</span> <strong>× 2</strong></div><h1>次の自分の番</h1>`;
      break;
    case 'choose':
      if (target === null) {
        content = '<h1>乾杯相手を選ぶ</h1>';
        controls = `<div class="choices target-choices">${game.players.map((candidate, index) => index === game.turn ? '' :
          `<button type="button" class="secondary" data-target="${index}">${piece(candidate.piece)}<span>${safe(candidate.name)}</span></button>`).join('')}</div>
          <button type="button" class="quiet skip" data-action="pass">パス</button>`;
      } else {
        content = drinkAction([player, game.players[target]], 0.5);
      }
      break;
    case 'guess':
      if (prediction) {
        content = prediction.correct ? '<h1>的中！ +2マス</h1>' : `<h1>はずれ</h1>${drinkAction(game.players, 0.5, true)}`;
      } else if (parity !== undefined) {
        return rollPanel(`<h1>${parity === 1 ? '奇数' : '偶数'}と予想</h1>`, [5], 'roll-prediction');
      } else {
        content = '<h1>奇数？ 偶数？</h1><div class="guess-stakes">○ +2マス　× 全員 0.5杯</div>';
        controls = `<div class="choices"><button type="button" class="secondary" data-parity="1">奇数</button><button type="button" class="secondary" data-parity="0">偶数</button></div>`;
      }
      break;
  }
  return `<div class="event" aria-live="polite">
    ${prediction ? `<div class="prediction-die" role="img" aria-label="出目は${prediction.die}">${dice(prediction.die)}</div>` :
      `<div class="card-reveal" aria-hidden="true"><img src="./assets/card.webp" alt="" width="36" height="54"><span>${cards[card].icon}</span></div>`}
    ${content}
    ${controls}
  </div>`;
}

function renderTable(game: Game) {
  const player = activePlayer(game);
  let action;
  if (game.phase === 'finished') {
    const ranking = [...game.players].sort((a, b) => b.position - a.position);
    action = `<div class="finish">
      ${piece(player.piece)}
      <h1>${safe(player.name)}の勝ち！</h1>
      ${game.event?.prediction?.correct ? `<p>出目は ${game.event.prediction.die}。予想が的中して、ゴールへ！</p>` : ''}
      <p>最後に飲む量は、ゴールまでの残りマス数 × 0.5杯。</p>
      <ol class="results">${ranking.map(item => {
        const gap = GOAL - item.position;
        return `<li>${safe(item.name)}<strong>${gap === 0 ? 'ゴール · 0杯' : `${gap}マス差 → ${gap / 2}杯`}</strong></li>`;
      }).join('')}</ol>
      <button type="button" class="primary" data-action="rematch">同じメンバーでもう一局</button>
      <button type="button" class="quiet skip" data-action="setup">メンバーを変更</button>
    </div>`;
  } else if (game.phase === 'card') {
    action = eventPanel(game);
  } else {
    action = rollPanel(`${piece(player.piece)}<h1>${safe(player.name)}の番</h1>`,
      player.dice === 2 ? [3, 5] : [5], 'roll');
  }
  app.innerHTML = `<div class="table"><section class="action-panel${game.phase === 'finished' ? '' : ' playing'}">${action}</section>${board(game)}</div>`;
}

function render() {
  if (game) renderTable(game);
  else renderSetup();
}

function focusControl() {
  app.querySelector<HTMLButtonElement>('.action-panel button:not(:disabled)')?.focus({ preventScroll: true });
}

function playSound() {
  if (muted) return;
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

async function animateMove(from: number, to: number) {
  const tiles = app.querySelectorAll<HTMLElement>('.track .tile');
  const token = tiles[from]?.querySelector<HTMLElement>('.active-piece');
  if (!token) return;
  const mobile = matchMedia('(max-width: 690px)').matches;
  let followedBoard = false;
  token.classList.add('moving-piece');

  for (let position = from + 1; position <= to; position++) {
    const tile = tiles[position];
    const before = token.getBoundingClientRect();
    tiles[position - 1].classList.remove('current');
    tile.classList.add('current');
    tile.querySelector('.occupants')!.append(token);
    const after = token.getBoundingClientRect();

    if (mobile) {
      const bounds = tile.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
        tile.scrollIntoView({ block: 'center', behavior: 'smooth' });
        followedBoard = true;
      }
    }

    await token.animate([
      { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(1.15)` },
      { transform: 'translate(0, 0) scale(1)' },
    ], { duration: moveStepDuration, easing: 'ease-out' }).finished;
  }

  if (followedBoard) await new Promise<void>(resolve => setTimeout(resolve, 220));
  return followedBoard;
}

function animateRoll(count: 1 | 2, resolve: (rolls: number[]) => Game, resultDuration = 0) {
  const rolls = throwDice(count);
  const start = game && activePlayer(game).position;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  playSound();
  diceRoll = { values: rolls, phase: 'rolling' };
  render();
  const finish = async () => {
    const next = resolve(rolls);
    const destination = activePlayer(next).position;
    let followedBoard = false;
    if (start !== null && destination > start && !reducedMotion) {
      if (diceRoll?.phase === 'rolling') {
        diceRoll = { values: rolls, phase: 'settled' };
        render();
      }
      followedBoard = (await animateMove(start, destination)) ?? false;
    }
    diceRoll = null;
    save(next);
    if (followedBoard) {
      app.querySelector('.action-panel')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    focusControl();
  };
  const duration = reducedMotion ? 0 : rollDuration;
  setTimeout(() => {
    if (resultDuration === 0) {
      finish();
      return;
    }
    diceRoll = { values: rolls, phase: 'settled' };
    render();
    setTimeout(finish, resultDuration);
  }, duration);
}

app.addEventListener('submit', event => {
  event.preventDefault();
  save(startGame(setup.map((player, index) => ({
    ...player, name: player.name.trim() || `プレイヤー${index + 1}`,
  }))));
  focusControl();
});

app.addEventListener('input', event => {
  if (event.target instanceof HTMLInputElement && event.target.dataset.name !== undefined) {
    setup[Number(event.target.dataset.name)].name = event.target.value;
  }
});

app.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const { count, piece: pieceIndex, action, target, parity } = button.dataset;
  if (count) {
    setup = Array.from({ length: Number(count) }, (_, index) => setup[index] ?? { name: '', piece: 0 });
    const used = new Set(setup.filter(player => player.piece !== 0).map(player => player.piece));
    for (const player of setup) {
      if (player.piece) continue;
      let available = 1;
      while (used.has(available)) available++;
      player.piece = available;
      used.add(player.piece);
    }
    render();
    app.querySelector<HTMLButtonElement>(`[data-count="${count}"]`)?.focus();
    return;
  }
  if (pieceIndex !== undefined) {
    const index = Number(pieceIndex);
    const taken = new Set(setup.filter((_, i) => i !== index).map(player => player.piece));
    let candidate = setup[index].piece;
    do {
      candidate = candidate % 10 + 1;
    } while (taken.has(candidate));
    setup[index].piece = candidate;
    render();
    app.querySelector<HTMLButtonElement>(`[data-piece="${index}"]`)?.focus();
    return;
  }
  if (!game || diceRoll) return;
  if (target !== undefined) save(pickTarget(game, Number(target)));
  if (parity === '0' || parity === '1') {
    save(chooseParity(game, parity === '1' ? 1 : 0));
  }
  if (action === 'pass') save(passTurn(game));
  if (action === 'rematch') save(restartGame(game));
  if (action === 'setup') {
    setup = game.players.map(({ name, piece }) => ({ name, piece }));
    save(null);
    app.querySelector('input')?.focus();
    return;
  }
  if (action === 'roll' && game.phase === 'ready') {
    const current = game;
    animateRoll(activePlayer(current).dice, rolls => advance(current, rolls), rollResultDuration);
    return;
  }
  if (action === 'roll-prediction' && game.phase === 'card' && game.event.card === 'guess'
    && game.event.parity !== undefined && !game.event.prediction) {
    const current = game;
    animateRoll(1, ([die]) => predict(current, die));
    return;
  }
  focusControl();
});

soundButton.addEventListener('click', () => {
  muted = !muted;
  soundButton.textContent = muted ? '効果音 OFF' : '効果音 ON';
  soundButton.setAttribute('aria-pressed', String(!muted));
});

render();
