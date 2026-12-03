/* 매거진에서 발표 슬라이드를 "겹쳐" 띄우기 — 페이지를 옮기지 않으니 배경음악이 끊기지 않음
   - 링크(bridge-ai/)를 그냥 누르면 매거진 위에 전체 화면으로 열림 (Ctrl·⌘·가운데 클릭은 원래대로 새 탭)
   - 슬라이드의 '← OPEN SCORE'나 브라우저 뒤로 가기로 닫힘 */
(function () {
  'use strict';
  var HASH = '#bridge-ai';
  var wrap = null, frame = null, lastFocus = null, pushed = false;

  var st = document.createElement('style');
  st.textContent =
    '.osl{position:fixed;inset:0;z-index:1000;background:#000}' +
    '.osl iframe{display:block;width:100%;height:100%;border:0;background:#000}' +
    'html.osl-open,html.osl-open body{overflow:hidden}';
  document.head.appendChild(st);

  function focusFrame() { try { frame.contentWindow.focus(); } catch (e) {} }

  function open(fromHash) {
    if (frame) return;
    lastFocus = document.activeElement;
    wrap = document.createElement('div'); wrap.className = 'osl';
    frame = document.createElement('iframe');
    frame.title = 'BRIDGE-AI 발표 슬라이드';
    frame.allow = 'fullscreen; autoplay; screen-wake-lock';
    frame.setAttribute('allowfullscreen', '');
    frame.src = 'bridge-ai/#1';
    frame.addEventListener('load', focusFrame);
    wrap.appendChild(frame); document.body.appendChild(wrap);
    document.documentElement.classList.add('osl-open');
    pushed = !fromHash;
    if (pushed) history.pushState({ osl: 1 }, '', location.pathname + location.search + HASH);
  }

  function close(fromPop) {
    if (!frame) return;
    wrap.parentNode.removeChild(wrap); wrap = null; frame = null;
    document.documentElement.classList.remove('osl-open');
    if (!fromPop) {
      if (pushed && history.state && history.state.osl) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  window.addEventListener('popstate', function () { if (frame) close(true); });

  // 슬라이드가 열려 있는데 초점이 매거진 쪽에 있으면, 클릭커 키를 슬라이드로 넘겨 줌
  document.addEventListener('keydown', function (e) {
    if (!frame) return;
    try {
      var w = frame.contentWindow;
      e.preventDefault(); e.stopPropagation();
      w.focus();
      w.document.dispatchEvent(new w.KeyboardEvent('keydown', {
        key: e.key, code: e.code, shiftKey: e.shiftKey, repeat: e.repeat, bubbles: true, cancelable: true
      }));
    } catch (err) {}
  }, true);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="bridge-ai/"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); open(false);
  });

  if (location.hash === HASH) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { open(true); });
    else open(true);
  }

  window.OpenScoreSlides = { open: function () { open(false); }, close: function () { close(false); }, isOpen: function () { return !!frame; } };
})();
