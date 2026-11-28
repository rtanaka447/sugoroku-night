import { GOAL, cards, isGame, startGame, activePlayer, throwDice, advance, pickTarget, predict, passTurn, restartGame } from './game.ts';
import type { Game, Player, PlayerSetup } from './game.ts';
import './table.css';

const appElement = document.querySelector<HTMLElement>('#app');
const soundButton = document.querySelector<HTMLButtonElement>('#sound');
if (!appElement || !soundButton) throw new Error('Game controls are missing.');
const app = appElement;
const sound = new Audio('./assets/dice_hit.mp3');
sound.volume = 0.65;
const storageKey = 'sugoroku-night-round-v1';
let game = restore();
let muted = false;
let rollingDice: number[] | null = null;
let setup: PlayerSetup[] = game?.players ?? [{ name: '', piece: 1 }, { name: '', piece: 2 }];

function restore(): Game | null {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (!stored) return null;
    const data: unknown = JSON.parse(stored);
    return isGame(data) ? data : null;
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

function bowl(values: number[], extra = '') {
  return `<div class="bowl ${extra}" aria-hidden="true"><div class="dice">${values.map(dice).join('')}</div></div>`;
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
          <div class="occupants">${occupants.map(player => piece(player.piece)).join('')}</div>
        </li>`;
      }).join('')}
    </ol>
    <ul class="standings">${game.players.map((player, index) => `<li class="${index === game.turn ? 'active' : ''}">
      ${piece(player.piece)}<span>${safe(player.name)}</span><strong>${player.position}<small> / ${GOAL}</small></strong>
      ${player.dice === 2 ? '<small class="bonus">次は2個</small>' : ''}
    </li>`).join('')}</ul>
  </section>`;
}

function eventPanel(game: Extract<Game, { phase: 'card' }>) {
  const { card, target, prediction } = game.event;
  const player = activePlayer(game);
  const following = game.players[(game.turn + 1) % game.players.length];
  const leader = [...game.players].sort((a, b) => b.position - a.position)[0];
  const next = `<button type="button" class="primary" data-action="pass">${safe(following.name)}に渡す</button>`;
  let instruction = '';
  let controls = next;
  let focus: Player | null = null;
  switch (card) {
    case 'self': focus = player; instruction = '一口飲んで、次の人へ。'; break;
    case 'double': focus = player; instruction = '今回は二口。飲んだら次の人へ。'; break;
    case 'next': focus = following; instruction = '二人で乾杯して、一口ずつ。'; break;
    case 'lead': focus = leader; instruction = '今の首位が一口。'; break;
    case 'toast': instruction = 'グラスを上げて、みんなで一口。'; break;
    case 'boost': focus = player; instruction = '次の手番でダイスを2個振る。'; break;
    case 'choose':
      if (target === null) {
        instruction = '一緒に一口飲む相手を選ぶ。';
        controls = `<div class="choices">${game.players.map((candidate, index) => index === game.turn ? '' :
          `<button type="button" class="secondary" data-target="${index}">${piece(candidate.piece)}${safe(candidate.name)}</button>`).join('')}</div>
          <button type="button" class="quiet skip" data-action="pass">パスして交代</button>`;
      } else {
        focus = game.players[target];
        instruction = '指名した相手と乾杯して、一口ずつ。';
      }
      break;
    case 'guess':
      if (prediction) {
        instruction = prediction.correct ? `出目は ${prediction.die}。的中！ 2マス進む。` : `出目は ${prediction.die}。外れたので卓のみんなで一口。`;
      } else {
        instruction = '卓で相談して選ぶ。当たれば2マス進む。外れたら全員で一口。';
        controls = `<div class="choices"><button type="button" class="secondary" data-parity="1">奇数</button><button type="button" class="secondary" data-parity="0">偶数</button></div>`;
      }
      break;
  }
  return `<div class="event" aria-live="polite">
    <div class="card-reveal" aria-hidden="true"><img src="./assets/card.webp" alt="" width="36" height="54"><span>${cards[card].icon}</span></div>
    <div class="roll-summary">${safe(player.name)} · ${game.rolls.join(' ＋ ')} で ${game.event.landed} マス目へ</div>
    <h1>${cards[card].title}</h1>
    ${focus ? `<div class="target">${piece(focus.piece)}<strong>${safe(focus.name)}</strong></div>` : ''}
    <p>${instruction}</p>
    ${controls}
  </div>`;
}

function renderTable(game: Game) {
  const player = activePlayer(game);
  const values = rollingDice ?? (player.dice === 2 ? [3, 5] : [5]);
  let action;
  if (game.phase === 'finished') {
    const ranking = [...game.players].sort((a, b) => b.position - a.position);
    action = `<div class="finish">
      ${piece(player.piece)}
      <h1>${safe(player.name)}の勝ち！</h1><p>勝者に乾杯。全員で最後の一口。</p>
      ${game.event?.prediction?.correct ? '<p>出目の予想が的中して、ゴールへ！</p>' : ''}
      <ol class="results">${ranking.map(item => `<li>${safe(item.name)}<strong>${item.position === GOAL ? 'ゴール' : GOAL - item.position + 'マス差'}</strong></li>`).join('')}</ol>
      <button type="button" class="primary" data-action="rematch">同じメンバーでもう一局</button>
      <button type="button" class="quiet skip" data-action="setup">メンバーを変更</button>
    </div>`;
  } else if (game.phase === 'card') {
    action = eventPanel(game);
  } else {
    action = `<div class="roll">
      <div class="turn">${piece(player.piece)}<h1>${safe(player.name)}の番</h1></div>
      ${bowl(values, rollingDice ? 'rolling' : '')}
      <button type="button" class="primary" data-action="roll" ${rollingDice ? 'disabled' : ''}>${rollingDice ? '転がっています…' : 'サイコロを振る'}</button>
    </div>`;
  }
  app.innerHTML = `<div class="table"><section class="action-panel">${action}</section>${board(game)}</div>`;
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
  if (!game) return;
  if (target !== undefined) save(pickTarget(game, Number(target)));
  if (parity === '0' || parity === '1') {
    playSound();
    save(predict(game, parity === '1' ? 1 : 0, throwDice(1)[0]));
  }
  if (action === 'pass') save(passTurn(game));
  if (action === 'rematch') save(restartGame(game));
  if (action === 'setup') {
    setup = game.players.map(({ name, piece }) => ({ name, piece }));
    save(null);
    app.querySelector('input')?.focus();
    return;
  }
  if (action === 'roll' && !rollingDice && game.phase === 'ready') {
    const current = game;
    const rolls = throwDice(activePlayer(current).dice);
    playSound();
    rollingDice = rolls;
    render();
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 640;
    setTimeout(() => {
      rollingDice = null;
      save(advance(current, rolls));
      focusControl();
    }, duration);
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
