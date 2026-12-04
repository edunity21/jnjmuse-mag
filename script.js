/* OPEN SCORE Vol.01 — 웹매거진 동작 */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 1. 단락 마지막 줄에 한 글자만 남지 않도록 끝 세 글자를 붙여 둔다 */
  $$('p, li, dd, figcaption, .cap').forEach(function (el) {
    if (el.querySelector('p, li, dd')) return;
    var d = getComputedStyle(el).display;
    if (d.indexOf('flex') > -1 || d.indexOf('grid') > -1) return;
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), last = null, n;
    while ((n = w.nextNode())) { if (n.nodeValue.trim()) last = n; }
    if (!last) return;
    var t = last.nodeValue, m = t.match(/\S{1,3}\s*$/);
    if (!m || el.textContent.trim().length < 8) return;
    var cut = t.length - m[0].length, span = document.createElement('span');
    span.className = 'nw'; span.textContent = t.slice(cut);
    last.nodeValue = t.slice(0, cut);
    last.parentNode.insertBefore(span, last.nextSibling);
  });

  /* 2. 장 메뉴: 지금 읽는 장 표시 */
  var nav = $('#nav'), links = $$('#nav a');
  var setActive = function (id) {
    links.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('on', on);
      if (on && nav.scrollWidth > nav.clientWidth) {
        var x = a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2;
        nav.scrollTo({ left: x, behavior: 'smooth' });
      }
    });
  };
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('[data-nav]').forEach(function (s) { spy.observe(s); });
    var coverIo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setActive('cover'); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    coverIo.observe($('#cover'));
  }

  /* 3. (페스티벌 고정 버튼은 2026-12-04 삭제 — 그 자리에 배경음악 SOUND SHELTER) */

  /* 3-1. 왼쪽 위 OPEN SCORE 로고: 누르면 맨 첫 화면(표지)으로 — 머리글이 sticky라 #top 앵커로는 움직이지 않음 */
  var logo = $('.header .logo');
  if (logo) logo.addEventListener('click', function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });

  /* 4. 2부 시연 스크롤텔링 */
  var stepImg = $('#stepImg'), stepCap = $('#stepCap'), dots = $$('#stepDots i'), steps = $$('.step');
  var cur = -1;
  var showStep = function (i) {
    if (i === cur) return; cur = i;
    var s = steps[i];
    steps.forEach(function (x, k) { x.classList.toggle('on', k === i); });
    dots.forEach(function (x, k) { x.classList.toggle('on', k === i); });
    stepImg.classList.add('fade');
    setTimeout(function () {
      stepImg.src = s.getAttribute('data-img');
      stepImg.alt = s.getAttribute('data-cap') + ' 화면 시안';
      stepCap.textContent = s.getAttribute('data-cap');
      stepImg.classList.remove('fade');
    }, 160);
  };
  steps.forEach(function (s) { var im = new Image(); im.src = s.getAttribute('data-img'); });
  if ('IntersectionObserver' in window && steps.length) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) showStep(steps.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (s) { so.observe(s); });
  }
  if (steps.length) { steps[0].classList.add('on'); dots[0] && dots[0].classList.add('on'); cur = 0; }

  /* 5. 누르면 재생되는 영상 — 영상이 시작되면 배경 음악은 잠시 멈춘다 */
  var hushBGM = function () {
    try { if (window.OpenScoreBGM && window.OpenScoreBGM.pause) window.OpenScoreBGM.pause(); } catch (e) {}
  };
  var embed = function (b, id, label) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true; f.title = label || '영상';
    b.innerHTML = ''; b.appendChild(f); b.style.cursor = 'default';
    b.classList.add('playing'); hushBGM();
  };
  $$('.yt:not([data-act-player])').forEach(function (b) {
    b.addEventListener('click', function () {
      embed(b, b.getAttribute('data-yt'), b.getAttribute('aria-label'));
    }, { once: true });
  });

  /* 5-1. 고화질 썸네일이 아직 없는 영상은 기본 썸네일로 바꾼다 */
  var thumbFix = function (img) {
    var swap = function () {
      if (!/maxres/.test(img.src)) return;
      img.src = img.src.replace(/maxres[^/]*\.jpg/, 'hqdefault.jpg');
    };
    var check = function () { if (img.naturalWidth && img.naturalWidth <= 120) swap(); };
    img.addEventListener('load', check); img.addEventListener('error', swap);
    if (img.complete) check();
  };
  $$('.yt img').forEach(thumbFix);

  /* 5-2. 뮤지컬리너스 6막 전편 — 막을 고르면 같은 화면에서 바뀐다 */
  var actsBox = $('#acts');
  if (actsBox) {
    var aPlayer = $('[data-act-player]', actsBox), aList = $$('.act', actsBox);
    var aInfo = $('.act-info', actsBox), aPrev = $('#actPrev'), aNext = $('#actNext');
    var aCur = 0;
    var glue = function (el, t) {   // 마지막 두 낱말을 붙여 한 글자 줄을 막는다
      var k = t.lastIndexOf(' ');
      el.textContent = k > 0 ? t.slice(0, k) + ' ' + t.slice(k + 1) : t;
    };
    var cover = function (d) {
      aPlayer.classList.remove('playing'); aPlayer.style.cursor = '';
      var src = d.thumb || ('https://i.ytimg.com/vi/' + d.yt + '/maxresdefault.jpg');   // 유튜브 썸네일이 아직 없는 막은 직접 만든 장면 사진
      aPlayer.innerHTML = '<img src="' + src + '" alt="뮤지컬리너스 ' + d.no + '막 「' + d.title + '」 영상 장면" decoding="async"><span class="play" aria-hidden="true"></span><span class="yt-label">눌러서 재생</span>';
      thumbFix($('img', aPlayer));
    };
    var setAct = function (i, keepPlaying) {
      i = Math.max(0, Math.min(aList.length - 1, i));
      var d = aList[i].dataset, wasPlaying = aPlayer.classList.contains('playing');
      aCur = i;
      aList.forEach(function (a, k) { a.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      aPlayer.setAttribute('data-yt', d.yt);
      aPlayer.setAttribute('aria-label', '뮤지컬리너스 ' + d.no + '막 「' + d.title + '」 재생');
      $('#actNo').textContent = d.no; $('#actTime').textContent = d.time;
      $('#actTitle').textContent = '「' + d.title + '」';
      glue($('#actScene'), d.scene); glue($('#actBeat'), d.beat);
      $('#actGenre').textContent = d.genre; $('#actYt').href = 'https://youtu.be/' + d.yt;
      aPrev.disabled = i === 0; aNext.disabled = i === aList.length - 1;
      aInfo.classList.remove('swap'); void aInfo.offsetWidth; aInfo.classList.add('swap');
      if (wasPlaying && keepPlaying) embed(aPlayer, d.yt, aPlayer.getAttribute('aria-label'));
      else cover(d);
    };
    aPlayer.addEventListener('click', function () {
      if (!aPlayer.classList.contains('playing')) embed(aPlayer, aPlayer.getAttribute('data-yt'), aPlayer.getAttribute('aria-label'));
    });
    aList.forEach(function (a, k) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (k === aCur) { if (!aPlayer.classList.contains('playing')) aPlayer.click(); return; }
        setAct(k, true);
        if (window.innerWidth <= 760) aPlayer.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    aPrev.addEventListener('click', function () { setAct(aCur - 1, true); });
    aNext.addEventListener('click', function () { setAct(aCur + 1, true); });
    aPrev.disabled = true;
  }

  /* 6. 작품 장면 바꿔 보기 */
  $$('.gal').forEach(function (g) {
    var main = $('.gal-main', g), bs = $$('.gal-thumbs button', g);
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        main.src = b.getAttribute('data-src');
        bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      });
    });
  });

  /* 7. 총보 크게 보기 */
  var dlg = $('#zoomDlg'), zImg = $('#zoomImg'), zTog = $('#zoomToggle');
  $$('[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () {
      var src = b.getAttribute('data-zoom');
      if (!dlg || typeof dlg.showModal !== 'function') { window.open(src, '_blank'); return; }
      zImg.src = src; zImg.classList.remove('big'); zTog.textContent = '더 크게';
      dlg.showModal();
    });
  });
  if (dlg) {
    zTog.addEventListener('click', function () {
      var big = zImg.classList.toggle('big'); zTog.textContent = big ? '화면에 맞춤' : '더 크게';
    });
    $('#zoomClose').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* 8. 파트별 역할 */
  var partText = $('#partText');
  $$('.part-chips button').forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      all.forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      partText.textContent = b.getAttribute('data-part');
    });
  });

  /* 9. 페스티벌 나흘의 무대 */
  var DAYS = [
    { venue: 'GS칼텍스 예울마루 대극장 · 11. 10.(화)', title: '표준 오케스트라', teams: 12, students: 685 },
    { venue: 'GS칼텍스 예울마루 대극장 · 11. 11.(수)', title: '윈드 오케스트라', teams: 12, students: 396 },
    { venue: 'GS칼텍스 예울마루 대극장 · 11. 12.(목)', title: '표준·윈드·국악 오케스트라', teams: 12, students: 591 },
    { venue: 'GS칼텍스 예울마루 소극장 · 11. 13.(금)', title: '복합장르 — 합창·밴드·앙상블', teams: 12, students: 155 }
  ];
  var bars = $('#dayBars'), max = 685;
  DAYS.forEach(function (d, i) {
    var row = document.createElement('div');
    row.innerHTML = '<span>' + ['11.10 표준', '11.11 윈드', '11.12 표준·윈드·국악', '11.13 복합장르'][i] + '</span><i style="width:' + (d.students / max * 100) + '%"></i><em>' + d.students + '</em>';
    bars.appendChild(row);
  });
  var showDay = function (i) {
    var d = DAYS[i];
    $('#dayVenue').textContent = d.venue; $('#dayTitle').textContent = d.title;
    $('#dayTeams').textContent = d.teams; $('#dayStudents').textContent = d.students.toLocaleString('ko-KR');
    $$('#dayBars div').forEach(function (r, k) { r.classList.toggle('on', k === i); });
    $$('.day-tabs button').forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
  };
  $$('.day-tabs button').forEach(function (b) {
    b.addEventListener('click', function () { showDay(+b.getAttribute('data-day')); });
  });
  showDay(0);

  /* 10. 시작 체크리스트 (이 기기에만 저장) */
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var boxes = $$('#checklist input'), cnt = $('#checkCount');
  var count = function () { cnt.textContent = boxes.filter(function (b) { return b.checked; }).length + ' / ' + boxes.length; };
  boxes.forEach(function (b) {
    b.checked = store.get('openscore-' + b.getAttribute('data-k')) === '1';
    b.addEventListener('change', function () { store.set('openscore-' + b.getAttribute('data-k'), b.checked ? '1' : '0'); count(); });
  });
  count();

  /* 11. 공유하기 */
  var sb = $('#shareBtn');
  if (sb) sb.addEventListener('click', function () {
    var data = { title: 'OPEN SCORE Vol.01 — 교사가 짓는 음악 수업', text: '뮤지컬리너스에서 실시간 악보까지 · 전남중등음악사랑연구회', url: location.href.split('#')[0] };
    var done = function (msg) { var o = sb.textContent; sb.textContent = msg; setTimeout(function () { sb.textContent = o; }, 1800); };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { done('주소를 복사했습니다'); }, function () { done(data.url); });
    else done(data.url);
  });
  /* 12. 서·논술형 문항 탭 */
  var qtabs = $$('.qtabs [role="tab"]');
  var showQ = function (b) {
    qtabs.forEach(function (x) {
      var on = x === b;
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      x.tabIndex = on ? 0 : -1;
      var p = document.getElementById(x.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
  };
  qtabs.forEach(function (b, i) {
    b.addEventListener('click', function () { showQ(b); });
    b.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!k) return;
      var n = qtabs[(i + k + qtabs.length) % qtabs.length]; n.focus(); showQ(n);
    });
  });
  if (qtabs.length) showQ(qtabs[0]);

  /* 13. 문항 세트 표에서 고르면 해당 카드를 펼친다 */
  var openSet = function (id) {
    var d = document.getElementById(id);
    if (d && d.tagName === 'DETAILS') d.open = true;
  };
  $$('a[href^="#set-"]').forEach(function (a) {
    a.addEventListener('click', function () { openSet(a.getAttribute('href').slice(1)); });
  });
  if (/^#set-/.test(location.hash)) openSet(location.hash.slice(1));

  /* 14. 인쇄할 때는 접힌 내용과 다른 문항 탭을 모두 편다 */
  window.addEventListener('beforeprint', function () {
    $$('details').forEach(function (d) { d.setAttribute('data-was', d.open ? '1' : '0'); d.open = true; });
    $$('.qpanel').forEach(function (p) { p.hidden = false; });
  });
  window.addEventListener('afterprint', function () {
    $$('details[data-was]').forEach(function (d) { d.open = d.getAttribute('data-was') === '1'; d.removeAttribute('data-was'); });
    var sel = $('.qtabs [aria-selected="true"]'); if (sel) showQ(sel);
  });
})();
