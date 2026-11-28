(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e={self:{title:`まずは一口`,icon:`杯`},double:{title:`もう一口`,icon:`重`},next:{title:`次の人と乾杯`,icon:`双`},lead:{title:`首位に乾杯`,icon:`冠`},toast:{title:`全員で乾杯`,icon:`輪`},choose:{title:`乾杯相手を指名`,icon:`指`},guess:{title:`奇数か、偶数か`,icon:`賽`},boost:{title:`次はダイス2個`,icon:`倍`}},t=[`self`,`self`,`double`,`double`,`next`,`next`,`next`,`lead`,`lead`,`toast`,`toast`,`choose`,`choose`,`guess`,`guess`,`boost`,`boost`];function n(e,t){let n=[...e];for(let e=n.length-1;e>0;e--){let r=Math.floor(t()*(e+1));[n[e],n[r]]=[n[r],n[e]]}return n}function r(e){return typeof e==`object`&&!!e}function i(e,t,n){return typeof e==`number`&&Number.isInteger(e)&&t<=e&&e<=n}function a(t){return typeof t==`string`&&Object.hasOwn(e,t)}function o(e){if(!r(e))return!1;let{players:t,track:n,turn:o,rolls:s,phase:c,event:l}=e;if(!Array.isArray(t)||!i(t.length,2,6)||!i(o,0,t.length-1)||!t.every(e=>r(e)&&typeof e.name==`string`&&i(e.piece,1,10)&&i(e.position,0,24)&&i(e.dice,1,2))||!Array.isArray(n)||n.length!==25||n[0]!==null||n[24]!==null||!n.slice(1,-1).every(a)||!Array.isArray(s)||s.length>2||!s.every(e=>i(e,1,6)))return!1;if(c===`ready`)return l===null&&s.length===0;if(c!==`card`&&c!==`finished`||s.length===0)return!1;if(l===null)return c===`finished`;if(!r(l)||!a(l.card)||!i(l.landed,1,23)||l.target!==null&&!i(l.target,0,t.length-1))return!1;let{prediction:u}=l;return u===null||r(u)&&i(u.die,1,6)&&typeof u.correct==`boolean`}function s(e,r=Math.random){let i=n([`next`,`choose`,`self`],r),a=n(t,r),o=n([`lead`,`guess`,`toast`],r);return{players:e.map(e=>({...e,position:0,dice:1})),track:[null,...i,...a,...o,null],turn:0,phase:`ready`,rolls:[],event:null}}function c(e){return e.players[e.turn]}function l(e,t=Math.random){return Array.from({length:e},()=>1+Math.floor(t()*6))}function u(e,t){if(e.phase!==`ready`)return e;let n=c(e),r=Math.min(24,n.position+t.reduce((e,t)=>e+t,0)),i={...n,position:r,dice:1},a=e.players.map((t,n)=>n===e.turn?i:t);if(r===24)return{...e,players:a,phase:`finished`,rolls:t};let o=e.track[r];if(!o)return e;let s={card:o,target:null,prediction:null,landed:r};return{...e,players:a,phase:`card`,rolls:t,event:s}}function d(e,t){return e.phase!==`card`||e.event.card!==`choose`||e.event.target!==null||!e.players[t]||t===e.turn?e:{...e,event:{...e.event,target:t}}}function f(e,t,n){if(e.phase!==`card`||e.event.card!==`guess`||e.event.prediction)return e;let r=n%2===t,i=c(e),a=r?Math.min(24,i.position+2):i.position,o=e.players.map((t,n)=>n===e.turn?{...i,position:a}:t),s={...e.event,prediction:{die:n,correct:r}},l=a===24?`finished`:`card`;return{...e,players:o,event:s,phase:l}}function p(e){if(e.phase!==`card`)return e;let t=e.event.card===`boost`?e.players.map((t,n)=>n===e.turn?{...t,dice:2}:t):e.players;return{...e,players:t,turn:(e.turn+1)%t.length,phase:`ready`,rolls:[],event:null}}function m(e,t=Math.random){return s([...e.players.slice(1),e.players[0]],t)}var h=document.querySelector(`#app`),g=document.querySelector(`#sound`);if(!h||!g)throw Error(`Game controls are missing.`);var _=h,v=new Audio(`./assets/dice_hit.mp3`);v.volume=.65;var y=`sugoroku-night-round-v1`,b=w(),x=!1,S=null,C=b?.players??[{name:``,piece:1},{name:``,piece:2}];function w(){try{let e=sessionStorage.getItem(y);if(!e)return null;let t=JSON.parse(e);return o(t)?t:null}catch{return null}}function T(e){b=e;try{sessionStorage.setItem(y,JSON.stringify(e))}catch{}P()}function E(e){return e.replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]??e)}function D(e,t=``){return`<img class="piece ${t}" src="./assets/piece${e}.webp" alt="" width="64" height="64">`}function O(e){let t=[[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];return`<span class="die" aria-label="${e}">${Array.from({length:9},(n,r)=>`<i class="${t[e].includes(r+1)?`pip`:``}"></i>`).join(``)}</span>`}function k(e,t=``){return`<div class="bowl ${t}" aria-hidden="true"><div class="dice">${e.map(O).join(``)}</div></div>`}function A(){_.innerHTML=`
    <div class="setup">
      <section class="cover">
        <div class="cover-copy">
          <h1>乾杯<br><span>すごろく</span></h1>
          <p>振って、進んで、乾杯。<br>一番乗りで、今夜の卓を制しよう。</p>
        </div>
        <div class="cover-art">${k([5,3])}${D(1,`beer`)}${D(2,`whisky`)}</div>
      </section>
      <form id="setup" class="setup-panel">
        <h2>今夜のメンバー</h2>
        <fieldset class="counts">
          <legend>人数</legend>
          ${[2,3,4,5,6].map(e=>`<button type="button" data-count="${e}" aria-pressed="${C.length===e}">${e}人</button>`).join(``)}
        </fieldset>
        <div class="member-list">
          ${C.map((e,t)=>`<div class="member">
            <button type="button" class="piece-select" data-piece="${t}" aria-label="${t+1}人目のコマを変更">${D(e.piece)}</button>
            <input aria-label="${t+1}人目の名前" data-name="${t}" maxlength="16" value="${E(e.name)}" placeholder="プレイヤー${t+1}" autocomplete="off">
          </div>`).join(``)}
        </div>
        <button type="submit" class="primary">ゲームを始める</button>
        <p class="small">端末を回して遊ぶ、2〜6人用。</p>
      </form>
    </div>`}function j(e){let t=c(e);return`<section class="board-panel" aria-label="盤面">
    <div class="board-head"><h2>盤面</h2><span>ゴールまで <strong>${24-t.position}</strong> マス</span></div>
    <ol class="track">
      ${e.track.map((n,r)=>{let i=e.players.filter(e=>e.position===r);return`<li class="tile ${t.position===r?`current`:``} ${r===24?`goal`:``}" aria-label="${r===0?`スタート`:r===24?`ゴール`:r+`マス目`}">
          <span>${r===0?`始`:r===24?`終`:r}</span>
          <div class="occupants">${i.map(e=>D(e.piece)).join(``)}</div>
        </li>`}).join(``)}
    </ol>
    <ul class="standings">${e.players.map((t,n)=>`<li class="${n===e.turn?`active`:``}">
      ${D(t.piece)}<span>${E(t.name)}</span><strong>${t.position}<small> / 24</small></strong>
      ${t.dice===2?`<small class="bonus">次は2個</small>`:``}
    </li>`).join(``)}</ul>
  </section>`}function M(t){let{card:n,target:r,prediction:i}=t.event,a=c(t),o=t.players[(t.turn+1)%t.players.length],s=[...t.players].sort((e,t)=>t.position-e.position)[0],l=`<button type="button" class="primary" data-action="pass">${E(o.name)}に渡す</button>`,u=``,d=l,f=null;switch(n){case`self`:f=a,u=`一口飲んで、次の人へ。`;break;case`double`:f=a,u=`今回は二口。飲んだら次の人へ。`;break;case`next`:f=o,u=`二人で乾杯して、一口ずつ。`;break;case`lead`:f=s,u=`今の首位が一口。`;break;case`toast`:u=`グラスを上げて、みんなで一口。`;break;case`boost`:f=a,u=`次の手番でダイスを2個振る。`;break;case`choose`:r===null?(u=`一緒に一口飲む相手を選ぶ。`,d=`<div class="choices">${t.players.map((e,n)=>n===t.turn?``:`<button type="button" class="secondary" data-target="${n}">${D(e.piece)}${E(e.name)}</button>`).join(``)}</div>
          <button type="button" class="quiet skip" data-action="pass">パスして交代</button>`):(f=t.players[r],u=`指名した相手と乾杯して、一口ずつ。`);break;case`guess`:i?u=i.correct?`出目は ${i.die}。的中！ 2マス進む。`:`出目は ${i.die}。外れたので卓のみんなで一口。`:(u=`卓で相談して選ぶ。当たれば2マス進む。外れたら全員で一口。`,d=`<div class="choices"><button type="button" class="secondary" data-parity="1">奇数</button><button type="button" class="secondary" data-parity="0">偶数</button></div>`)}return`<div class="event" aria-live="polite">
    <div class="card-reveal" aria-hidden="true"><img src="./assets/card.webp" alt="" width="36" height="54"><span>${e[n].icon}</span></div>
    <div class="roll-summary">${E(a.name)} · ${t.rolls.join(` ＋ `)} で ${t.event.landed} マス目へ</div>
    <h1>${e[n].title}</h1>
    ${f?`<div class="target">${D(f.piece)}<strong>${E(f.name)}</strong></div>`:``}
    <p>${u}</p>
    ${d}
  </div>`}function N(e){let t=c(e),n=S??(t.dice===2?[3,5]:[5]),r;if(e.phase===`finished`){let n=[...e.players].sort((e,t)=>t.position-e.position);r=`<div class="finish">
      ${D(t.piece)}
      <h1>${E(t.name)}の勝ち！</h1><p>勝者に乾杯。全員で最後の一口。</p>
      ${e.event?.prediction?.correct?`<p>出目の予想が的中して、ゴールへ！</p>`:``}
      <ol class="results">${n.map(e=>`<li>${E(e.name)}<strong>${e.position===24?`ゴール`:24-e.position+`マス差`}</strong></li>`).join(``)}</ol>
      <button type="button" class="primary" data-action="rematch">同じメンバーでもう一局</button>
      <button type="button" class="quiet skip" data-action="setup">メンバーを変更</button>
    </div>`}else r=e.phase===`card`?M(e):`<div class="roll">
      <div class="turn">${D(t.piece)}<h1>${E(t.name)}の番</h1></div>
      ${k(n,S?`rolling`:``)}
      <button type="button" class="primary" data-action="roll" ${S?`disabled`:``}>${S?`転がっています…`:`サイコロを振る`}</button>
    </div>`;_.innerHTML=`<div class="table"><section class="action-panel">${r}</section>${j(e)}</div>`}function P(){b?N(b):A()}function F(){_.querySelector(`.action-panel button:not(:disabled)`)?.focus({preventScroll:!0})}function I(){x||(v.currentTime=0,v.play().catch(()=>{}))}_.addEventListener(`submit`,e=>{e.preventDefault(),T(s(C.map((e,t)=>({...e,name:e.name.trim()||`プレイヤー${t+1}`})))),F()}),_.addEventListener(`input`,e=>{e.target instanceof HTMLInputElement&&e.target.dataset.name!==void 0&&(C[Number(e.target.dataset.name)].name=e.target.value)}),_.addEventListener(`click`,e=>{if(!(e.target instanceof Element))return;let t=e.target.closest(`button`);if(!t||t.disabled)return;let{count:n,piece:r,action:i,target:a,parity:o}=t.dataset;if(n){C=Array.from({length:Number(n)},(e,t)=>C[t]??{name:``,piece:0});let e=new Set(C.filter(e=>e.piece!==0).map(e=>e.piece));for(let t of C){if(t.piece)continue;let n=1;for(;e.has(n);)n++;t.piece=n,e.add(t.piece)}P(),_.querySelector(`[data-count="${n}"]`)?.focus()}else if(r!==void 0){let e=Number(r),t=new Set(C.filter((t,n)=>n!==e).map(e=>e.piece)),n=C[e].piece;do n=n%10+1;while(t.has(n));C[e].piece=n,P(),_.querySelector(`[data-piece="${e}"]`)?.focus()}else if(b){if(a!==void 0&&T(d(b,Number(a))),(o===`0`||o===`1`)&&(I(),T(f(b,+(o===`1`),l(1)[0]))),i===`pass`&&T(p(b)),i===`rematch`&&T(m(b)),i===`setup`)C=b.players.map(({name:e,piece:t})=>({name:e,piece:t})),T(null),_.querySelector(`input`)?.focus();else if(i===`roll`&&!S&&b.phase===`ready`){let e=b,t=l(c(e).dice);I(),S=t,P();let n=matchMedia(`(prefers-reduced-motion: reduce)`).matches?0:640;setTimeout(()=>{S=null,T(u(e,t)),F()},n)}else F()}}),g.addEventListener(`click`,()=>{x=!x,g.textContent=x?`効果音 OFF`:`効果音 ON`,g.setAttribute(`aria-pressed`,String(!x))}),P();