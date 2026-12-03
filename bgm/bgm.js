/* OPEN SCORE 배경음악 플레이어 — 재생 목록 순서대로 이어 듣고, 끝나면 처음 곡으로
   음원: 모두 Pixabay 라이선스(출처 표시 의무 없음) — 곡 목록과 만든 이는 페이지의 data-titles 참고
   사용: <script src="bgm/bgm.js" data-src="bgm/a.mp3,bgm/b.mp3" data-titles="곡1|곡2" data-mode="float"></script>
         data-mode="inline" data-mount="#요소"  → 그 요소 안에 버튼·음량 막대만 넣음
   이어 듣기: ① 슬라이드를 매거진 위에 겹쳐 띄우면(iframe) 매거진의 플레이어를 그대로 같이 써서 끊김 없음
             ② 같은 탭에서 페이지를 옮기면 듣던 곡·위치에서 자동으로 이어 재생(브라우저가 막으면 첫 클릭·키 입력 때)
   data-autoplay="1": 접속하자마자 재생 시도 — 브라우저가 소리 자동 재생을 막으면 화면을 처음 누르거나 키를 누를 때 시작
                     (방문자가 직접 멈추면 그 탭에서는 다시 자동으로 켜지 않음) */
(function () {
  'use strict';
  var me = document.currentScript;
  var MODE = me.getAttribute('data-mode') || 'float';
  var MOUNT = me.getAttribute('data-mount');

  // 부모 창(매거진)에 플레이어가 있으면 그것을 함께 씀
  var core = null;
  try {
    if (window.parent !== window && window.parent.OpenScoreBGM && window.parent.OpenScoreBGM.on) core = window.parent.OpenScoreBGM;
  } catch (e) { core = null; }
  if (!core) core = createCore(me.getAttribute('data-src'), me.getAttribute('data-titles'), me.getAttribute('data-autoplay') === '1');
  window.OpenScoreBGM = core;

  /* ───────── 재생 엔진 ───────── */
  function createCore(SRC, TITLE_ATTR, AUTOPLAY) {
    var KEY = 'openscore-bgm';
    var LIST = SRC.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var TITLES = (TITLE_ATTR || '').split('|');
    function base(u) { return u.split('/').pop(); }
    var saved = {}, pos = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    // 이어 듣기는 같은 창(탭) 안에서만 — 새로 방문하면 항상 첫 곡부터
    try { pos = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) {}
    var vol = typeof saved.v === 'number' ? saved.v : 0.35;
    var muted = !!saved.m;
    var idx = Math.max(0, LIST.map(base).indexOf(pos.s));
    var resumeAt = (LIST.map(base).indexOf(pos.s) >= 0 && pos.t) ? pos.t : 0;
    var audio = new Audio();
    audio.src = LIST[idx]; audio.loop = LIST.length === 1; audio.preload = (pos.p || (AUTOPLAY && !pos.u)) ? 'auto' : 'none';
    var ctx = null, gain = null, playing = false, fadeT = null, subs = [], userPaused = !!pos.u;

    function notify() {
      subs.slice().forEach(function (fn) { try { fn(); } catch (e) { off(fn); } });
    }
    function on(fn) { subs.push(fn); }
    function off(fn) { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }
    function save() {
      try {
        localStorage.setItem(KEY, JSON.stringify({ v: vol, m: muted }));
        sessionStorage.setItem(KEY, JSON.stringify({ s: base(LIST[idx]), t: audio.currentTime || resumeAt || 0, p: playing, u: userPaused }));
      } catch (e) {}
    }
    function level() { return muted ? 0 : vol; }
    function setLevel(target, ms) {
      // iOS 사파리는 audio.volume을 바꿀 수 없어 Web Audio 게인으로 조절
      if (gain) {
        var now = ctx.currentTime; gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(target, now + (ms || 0) / 1000);
      } else {
        audio.volume = Math.max(0, Math.min(1, target));
      }
    }
    function ensureGraph() {
      if (ctx) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        var srcNode = ctx.createMediaElementSource(audio);
        gain = ctx.createGain(); gain.gain.value = 0;
        srcNode.connect(gain); gain.connect(ctx.destination);
      } catch (e) { ctx = null; gain = null; }
    }
    function play(auto) {
      ensureGraph();
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!audio.currentTime && resumeAt) { try { audio.currentTime = resumeAt; } catch (e) {} resumeAt = 0; }
      if (!gain) audio.volume = 0;
      var p = audio.play();
      playing = true; notify();
      setLevel(level(), auto ? 1200 : 700);
      function blocked() {
        audio.pause(); playing = false; notify();
        if (auto) armResume();
      }
      if (p && p.catch) p.catch(blocked);
      // 자동 이어 재생은 소리가 실제로 나는지(오디오 엔진이 깨어났는지) 한 번 더 확인
      if (auto && ctx) setTimeout(function () { if (playing && ctx.state !== 'running') blocked(); }, 700);
    }
    function pause() {
      playing = false; notify();
      setLevel(0, 450);
      clearTimeout(fadeT);
      fadeT = setTimeout(function () { if (!playing) { audio.pause(); save(); } }, 480);
    }
    function toggle() { playing ? pause() : play(); }
    // 브라우저가 자동 재생을 막으면, 첫 클릭·터치·키 입력 때 이어서 재생
    var armed = false, GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
    function armResume() {
      if (armed) return; armed = true;
      var go = function (e) {
        // 플레이어 버튼을 직접 누른 경우는 버튼이 알아서 처리
        if (e && e.target && e.target.closest && e.target.closest('.osb')) { disarm(); return; }
        if (e && e.type === 'keydown' && (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey)) return;
        disarm();
        if (!playing && wantResume) play(true);   // 아직 권한이 없으면 다음 입력 때 다시 시도
      };
      var disarm = function () { GESTURES.forEach(function (ev) { window.removeEventListener(ev, go, true); }); armed = false; };
      GESTURES.forEach(function (ev) { window.addEventListener(ev, go, true); });
    }
    var wantResume = !!pos.p || (AUTOPLAY && !userPaused);

    audio.addEventListener('ended', function () {   // 한 곡이 끝나면 다음 곡, 마지막 다음은 첫 곡
      idx = (idx + 1) % LIST.length; resumeAt = 0;
      audio.src = LIST[idx]; save(); notify();
      if (playing) { var p = audio.play(); if (p && p.catch) p.catch(function () { playing = false; notify(); }); }
    });
    audio.addEventListener('pause', function () { if (playing && !audio.ended) { playing = false; notify(); } });
    window.addEventListener('pagehide', save);

    var api = {
      play: function () { wantResume = false; play(); },
      pause: function () { wantResume = false; userPaused = true; pause(); },
      toggle: function () { wantResume = false; userPaused = playing; toggle(); },
      isPlaying: function () { return playing; },
      current: function () { return base(LIST[idx]); },
      title: function () { return TITLES[idx] ? TITLES[idx] + ' (Pixabay)' : ''; },
      getVol: function () { return vol; },
      setVol: function (v) { vol = Math.max(0, Math.min(1, v)); if (vol > 0) muted = false; if (playing) setLevel(level(), 60); save(); notify(); },
      isMuted: function () { return muted || vol === 0; },
      toggleMute: function () { muted = !muted; if (playing) setLevel(level(), 200); save(); notify(); },
      on: on, off: off, audio: audio
    };
    // 같은 탭에서 듣던 음악이 있으면 이어서, 자동 재생 페이지면 접속하자마자
    if (wantResume) {
      var start = function () { play(true); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    }
    return api;
  }

  /* ───────── 화면(버튼·음량 막대) ───────── */
  var css = [
    '.osb{display:flex;align-items:center;gap:6px;font-family:inherit;color:#fff}',
    '.osb button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none}',
    '.osb .osb-play{width:36px;height:36px;border-radius:50%;background:#fff;color:#111}',
    '.osb .osb-play svg{width:16px;height:16px;fill:currentColor}',
    '.osb .osb-mute{width:30px;height:30px;border-radius:6px;opacity:.9}',
    '.osb .osb-mute svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.osb .osb-mute:hover{background:rgba(255,255,255,.14)}',
    '.osb .osb-play:focus-visible,.osb .osb-mute:focus-visible{outline:2px solid #8DC63F;outline-offset:2px}',
    '.osb .osb-lbl{font-family:var(--en,inherit);font-size:12px;font-weight:800;letter-spacing:.1em;line-height:1;white-space:nowrap;padding:0 4px 0 4px}',
    '.osb input[type=range]{-webkit-appearance:none;appearance:none;width:92px;height:4px;border-radius:2px;background:linear-gradient(90deg,#fff var(--p,35%),rgba(255,255,255,.28) var(--p,35%));outline:none;margin:0 6px 0 0;cursor:pointer}',
    '.osb input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;border-radius:50%;background:#fff;border:0;box-shadow:0 0 0 3px rgba(0,0,0,.25)}',
    '.osb input[type=range]::-moz-range-thumb{width:15px;height:15px;border-radius:50%;background:#fff;border:0}',
    '.osb .osb-eq{display:none;gap:2px;align-items:flex-end;height:12px;margin-left:2px}',
    '.osb .osb-eq i{width:2px;background:#8DC63F;animation:osbEq .9s ease-in-out infinite}',
    '.osb .osb-eq i:nth-child(2){animation-delay:.25s}.osb .osb-eq i:nth-child(3){animation-delay:.5s}',
    '.osb.on .osb-eq{display:inline-flex}',
    '@keyframes osbEq{0%,100%{height:3px}50%{height:12px}}',
    '@media (prefers-reduced-motion:reduce){.osb .osb-eq i{animation:none;height:8px}}',
    /* 매거진용: 스크롤해도 오른쪽 아래에 고정 */
    ':root{--osb-w:280px;--osb-h:48px}',
    '.osb-float{position:fixed;right:16px;bottom:16px;z-index:45;box-sizing:border-box;width:var(--osb-w);height:var(--osb-h);background:#111;padding:0 10px 0 6px;border:2px solid #fff;outline:1px solid #111;box-shadow:0 6px 18px rgba(0,0,0,.18);font-family:var(--kr,inherit)}',
    '.osb-float .osb-play{width:32px;height:32px}',
    '.osb-float input[type=range]{flex:1;min-width:40px;width:auto;margin:0}',
    '@media (max-width:520px){:root{--osb-w:180px}.osb-float .osb-lbl{display:none}}',
    '@media print{.osb-float{display:none!important}}',
    'body.osb-pad{padding-bottom:76px}'
  ].join('');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4.2" height="15" rx="1"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1"/></svg>';
  var ICON_VOL = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
  var ICON_MUTE = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';

  var root = document.createElement('div');
  root.className = 'osb' + (MODE === 'float' ? ' osb-float' : '');
  root.setAttribute('role', 'group'); root.setAttribute('aria-label', '배경음악');
  root.innerHTML =
    '<button type="button" class="osb-play" aria-label="배경음악 재생"></button>' +
    (MODE === 'float' ? '<span class="osb-lbl">SOUND SHELTER</span>' : '') +
    '<span class="osb-eq" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<button type="button" class="osb-mute" aria-label="음소거"></button>' +
    '<input type="range" min="0" max="100" step="1" aria-label="배경음악 음량">';
  var bPlay = root.querySelector('.osb-play'), bMute = root.querySelector('.osb-mute'), range = root.querySelector('input');

  function render() {
    var playing = core.isPlaying(), vol = core.getVol(), muted = core.isMuted();
    bPlay.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    bPlay.setAttribute('aria-label', playing ? '배경음악 일시 정지' : '배경음악 재생');
    bPlay.title = playing ? '배경음악 일시 정지' : '배경음악 재생';
    bMute.innerHTML = muted ? ICON_MUTE : ICON_VOL;
    bMute.setAttribute('aria-label', muted ? '소리 켜기' : '음소거');
    if (document.activeElement !== range) range.value = Math.round(vol * 100);
    range.style.setProperty('--p', (muted ? 0 : vol * 100) + '%');
    root.classList.toggle('on', playing);
    var t = core.title(); root.title = t ? '지금 곡: ' + t : '';
  }
  bPlay.addEventListener('click', function (e) { e.stopPropagation(); core.toggle(); });
  bMute.addEventListener('click', function (e) { e.stopPropagation(); core.toggleMute(); });
  range.addEventListener('input', function () { core.setVol(range.value / 100); });
  ['click', 'keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (ev) {
    root.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: ev !== 'keydown' && ev !== 'click' });
  });
  // 슬라이더에 초점이 있을 때 방향키가 슬라이드를 넘기지 않도록 — 초점 벗어나면 원래대로
  range.addEventListener('change', function () { range.blur(); });
  core.on(render);
  // 이 화면이 사라지면(겹쳐 띄운 슬라이드를 닫으면) 구독 해제
  window.addEventListener('pagehide', function () { try { core.off(render); } catch (e) {} });
  render();

  function mount() {
    if (MODE === 'float') { document.body.appendChild(root); document.body.classList.add('osb-pad'); }
    else { (document.querySelector(MOUNT) || document.body).appendChild(root); }
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
