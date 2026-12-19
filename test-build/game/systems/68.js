/*NR-MD5-photo-removal*/
/*NR-MD5-photo-removal*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 5 / PHOTO REMOVAL lane
   (master-wave5/photo-removal/module.js, test-only, additive)
   ---------------------------------------------------------------------
   Owner order: remove photo mode / feature from live UI, menus and
   prompts. Reversible kill, DEFAULT REMOVED.

   Base audited: test-build-dev/index.html md5
   a6234845d401768c3b0b9e1548b75dc5 (25,764,187 B, 159,782 lines).
   NOT edited here; nothing published. HQ splices this as its own
   script LAST, after the wave-5 perf script and before the closing
   body tag, so both shipped photo layers already exist to wrap:
     - legacy __NRPhoto (L112352ff): id-less PHOTO pill with
       aria-label 'Open photo mode', id-less panel (Snap / Clip 10s /
       Download / Share / filter / Caption / Close), framing overlay,
       kill key dale.photoEnabled.v1 flag-on (registered L143425).
     - __NRMd2Photo (L139591ff): #nrMd2PhotoBtn pill (same aria-label),
       #nrMd2PhotoPanel (Snap / Download / Share / Clip... / Close,
       buttons tagged data-nr-md2="1"), preview overlay, kill key
       dale.md2PhotoEnabled.v1 flag-on (registered L143458). It wraps
       legacy capture/download/share and hides the legacy pill/Snap.
   Static census of base: no photo menu entry, prompt or keyboard
   shortcut exists outside those two layers (PHOTO/Snap/photo-mode
   text outside L112352-112848 and L139591-140368 = only unrelated
   "PHOTO OUTFIT" comments and a camera "Snap (no lag)" comment).
   This lane still sweeps generic menu/prompt shapes so a future
   entry cannot resurrect the feature silently.

   REMOVAL KEY (new): dale.md5PhotoRemoved.v1, kind flag-removed.
   Absent / '1' / anything except exactly '0'  -> photo REMOVED.
   Exactly '0' + reload                        -> photo restored:
   this module is then fully inert (no CSS, no wraps, no sweep, no
   listener, no observer, no timer; state/census still readable).
   HQ MUST register 'dale.md5PhotoRemoved.v1': 'flag-removed' in the
   contracts registry (beside dale.md2IlyRemoved.v1 /
   dale.md2BtRemoved.v1 at L143462-143463, or in the md5 block
   L143485-143496) when splicing, or the golden key census will flag
   an unregistered key. The two old photo keys stay flag-on: the
   layers remain in the build, this removal layer overrides them.
   This module never writes any localStorage key.

   While removed, four independent bars hold the feature down:
   1. CSS (!important) hides #nrMd2PhotoBtn, #nrMd2PhotoPanel, every
      [aria-label="Open photo mode"] pill (both layers) and every
      [data-nr-md2="1"] panel/preview button — effective from splice
      time, before the layers build their UI on DOMContentLoaded.
   2. DOM sweep (immediate + MutationObserver + 1000 ms poll) finds
      the id-less legacy pill/panel/frame and the Md2 preview by
      label/content shape, closes any already-open panel via the
      original close()/stopClip(), and inline-hides pill, panel,
      preview, menu entries and prompt leaves. Nothing is detached
      or deleted; every inline change is recorded for exact restore.
      Generic Download/Share/Close labels are only hidden inside an
      identified photo panel/preview, never elsewhere in the game.
   3. API wraps refuse feature entry on BOTH layers: open/toggle ->
      false; capture/snap/startClip/clip -> rejected promise;
      download/share -> false (legacy) or {ok:false,...} (Md2),
      matching each layer's own return shape; setEnabled/off refuse
      so the layers cannot re-show themselves. snap/clip do not exist
      on the shipped APIs; refusing aliases are added while removed
      (and deleted again by off()) so callers using those names are
      refused too. close/stopClip/state/selfTest/gallery stay live:
      cleanup and read-only inspection are not the feature.
   4. A capture-phase click intercept swallows clicks on photo
      pills/panel buttons, because the shipped buttons call closure
      functions directly and would bypass the API wraps if a hidden
      button were ever activated programmatically.

   census() counts VISIBLE photo surfaces (pill/panel/preview/menu/
   prompt) and must read visible 0 while removed. Runtime
   __NRMd5PhotoRemoval.off() is the HQ/probe stand-down: it removes
   CSS/listener/observer/timer, restores every wrap and inline style
   exactly, and deletes the added aliases. The owner restore path
   remains key='0' + reload.

   Census cost while removed: 1 style element, 1 interval (1000 ms),
   1 click listener, 1 MutationObserver (where available), 0 rAF,
   0 save keys written, 0 DOM nodes created besides the style,
   0 nodes detached. While restored ('0'): all zero.
   ===================================================================== */
(function () {
  'use strict';

  var VERSION = 'md5-photo-removal-1';
  var KEY = 'dale.md5PhotoRemoved.v1';
  var NOTE = 'photo mode removed by owner (set ' + KEY +
    " to '0' and reload to restore)";

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd5PhotoRemoval) return;

  function hasDoc() {
    return typeof document !== 'undefined' && !!document &&
      !!document.body;
  }

  /* flag-removed semantics: only exactly '0' restores. Storage
     failure keeps the owner default (removed), never resurrects. */
  function removedForValue(v) { return v !== '0'; }
  var removed = true;
  try {
    removed = removedForValue(
      (typeof localStorage !== 'undefined' && localStorage)
        ? localStorage.getItem(KEY) : null);
  } catch (e) { removed = true; }

  var ST = {
    installed: false, sweeps: 0, hiddenNow: 0, refusals: {},
    clicksSwallowed: 0, closedPanels: 0, errors: 0, lastError: null
  };
  function err(where, e) {
    ST.errors++;
    ST.lastError = where + ': ' + ((e && e.message) || e);
  }
  function refuse(name) {
    ST.refusals[name] = (ST.refusals[name] || 0) + 1;
  }

  /* ---- pure classifiers (self-tested) ---- */
  function norm(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  /* Exact photo-entry labels. Download/Share/Close/Caption are NOT
     here: they are generic and only hidden inside a photo panel. */
  function isPhotoLabel(text) {
    var t = norm(text).replace(/^[^\w]+/, '').trim();
    return t === 'PHOTO' || t === 'Photo' || t === 'Photo mode' ||
      t === 'Open photo mode' || t === 'Snap' ||
      t === 'Clip' || t === 'Clip…' || t === 'Clip...' ||
      t === 'Clip 10s' || t === 'Stop clip';
  }
  function isPhotoPrompt(text) {
    var t = norm(text);
    if (!t || t.length > 260) return false;
    return /frame it with the normal camera, then snap/i.test(t) ||
      /snap a photo first/i.test(t) ||
      /clip recorder (opened|is unavailable)/i.test(t) ||
      /long-press (the photo|\(or right-click\) the photo)/i.test(t) ||
      /northern reign photo — long-press to save/i.test(t) ||
      /recording clip… tap stop/i.test(t) ||
      /clip ready below/i.test(t) ||
      /honest limits: shots are the 3d view only/i.test(t);
  }
  /* A container is a photo panel/preview when its own text carries a
     Snap entry plus a panel-only marker. Bounded length keeps whole
     screens/menus from ever matching. */
  function isPhotoPanelText(text) {
    var t = norm(text);
    if (!t || t.length > 900) return false;
    var snap = /(^|\s)Snap(\s|$)/.test(t);
    var marker = /frame it with the normal camera/i.test(t) ||
      /honest limits: shots are the 3d view only/i.test(t) ||
      /clip recorder/i.test(t);
    var preview = /long-press \(or right-click\) the photo/i.test(t) &&
      /save image/i.test(t);
    return (snap && marker) || preview;
  }

  /* ---- DOM helpers ---- */
  function qsa(sel) {
    if (!hasDoc() || !document.querySelectorAll) return [];
    try {
      var list = document.querySelectorAll(sel), out = [];
      for (var i = 0; i < list.length; i++) out.push(list[i]);
      return out;
    } catch (e) { err('qsa', e); return []; }
  }
  function byId(id) {
    if (!hasDoc() || !document.getElementById) return null;
    try { return document.getElementById(id); } catch (e) { return null; }
  }
  function attr(el, name) {
    try {
      return (el && el.getAttribute) ? el.getAttribute(name) : null;
    } catch (e) { return null; }
  }
  function textOf(el) {
    try { return norm(el && el.textContent); } catch (e) { return ''; }
  }
  function isVisible(el) {
    if (!el) return false;
    var node = el;
    while (node && node !== (hasDoc() ? document.body : null)) {
      if (node.style && node.style.display === 'none') return false;
      node = node.parentNode;
    }
    try {
      if (typeof getComputedStyle === 'function') {
        var cs = getComputedStyle(el);
        if (cs && (cs.display === 'none' ||
            cs.visibility === 'hidden' || cs.opacity === '0'))
          return false;
      }
      if (el.getBoundingClientRect) {
        var r = el.getBoundingClientRect();
        if (!r || r.width <= 0 || r.height <= 0) return false;
      }
    } catch (e) { /* fall through: inline checks already passed */ }
    return true;
  }

  /* Recorded inline hides, restored exactly by off(). */
  var hiddenRecs = [];
  function hideEl(el) {
    if (!el || !el.style) return false;
    for (var i = 0; i < hiddenRecs.length; i++) {
      if (hiddenRecs[i].el === el) {
        if (el.style.display !== 'none') applyHide(el);
        return false;
      }
    }
    hiddenRecs.push({
      el: el,
      display: el.style.display || '',
      priority: (el.style.getPropertyPriority
        ? el.style.getPropertyPriority('display') : ''),
      ariaHidden: attr(el, 'aria-hidden')
    });
    applyHide(el);
    return true;
  }
  function applyHide(el) {
    try {
      if (el.style.setProperty)
        el.style.setProperty('display', 'none', 'important');
      else el.style.display = 'none';
    } catch (e) { try { el.style.display = 'none'; } catch (e2) {} }
    try {
      if (el.setAttribute) el.setAttribute('aria-hidden', 'true');
    } catch (e) {}
  }
  function restoreHidden() {
    hiddenRecs.forEach(function (rec) {
      try {
        if (rec.el.style.setProperty) {
          if (rec.display)
            rec.el.style.setProperty('display', rec.display,
              rec.priority || '');
          else if (rec.el.style.removeProperty)
            rec.el.style.removeProperty('display');
          else rec.el.style.display = '';
        } else rec.el.style.display = rec.display;
      } catch (e) {}
      try {
        if (rec.ariaHidden == null) {
          if (rec.el.removeAttribute)
            rec.el.removeAttribute('aria-hidden');
        } else if (rec.el.setAttribute)
          rec.el.setAttribute('aria-hidden', rec.ariaHidden);
      } catch (e) {}
    });
    hiddenRecs = [];
  }

  /* ---- surface discovery ---- */
  function panelRootFor(el) {
    /* Highest ancestor below body whose text still reads as one
       photo panel; stops before swallowing a whole screen. */
    var best = null, node = el;
    while (node && node.parentNode &&
        node.parentNode !== document.body &&
        node !== document.body) {
      node = node.parentNode;
      if (isPhotoPanelText(textOf(node))) best = node;
      else if (best) break;
    }
    if (!best && el && el.parentNode &&
        el.parentNode !== document.body &&
        isPhotoPanelText(textOf(el.parentNode)))
      best = el.parentNode;
    return best;
  }
  function discover() {
    var found = { pill: [], panel: [], menu: [], prompt: [] };
    if (!hasDoc()) return found;
    var seen = [];
    function add(kind, el) {
      if (!el || seen.indexOf(el) > -1) return;
      seen.push(el);
      found[kind].push(el);
    }
    add('panel', byId('nrMd2PhotoPanel'));
    add('pill', byId('nrMd2PhotoBtn'));
    qsa('[aria-label="Open photo mode"]').forEach(function (el) {
      add('pill', el);
    });
    qsa('[data-nr-md2="1"]').forEach(function (el) {
      var rootEl = panelRootFor(el);
      if (rootEl) add('panel', rootEl); else add('menu', el);
    });
    qsa('button, [role="button"], [role="menuitem"], a, li')
      .forEach(function (el) {
        var label = attr(el, 'aria-label') || textOf(el);
        if (!isPhotoLabel(label)) return;
        var rootEl = panelRootFor(el);
        if (rootEl) add('panel', rootEl);
        else if (norm(label) === 'PHOTO' ||
            norm(label) === 'Open photo mode') add('pill', el);
        else add('menu', el);
      });
    /* Prompt leaves outside panels (toasts/status lines). Leaf-only
       and length-bounded so containers are never hidden wholesale. */
    qsa('div, span, p, li').forEach(function (el) {
      if (seen.indexOf(el) > -1) return;
      if (el.childElementCount && el.childElementCount > 0) return;
      var t = textOf(el);
      if (isPhotoPrompt(t) && !panelRootFor(el)) add('prompt', el);
    });
    /* Preview image alt is a photo surface even if its note moved. */
    qsa('img').forEach(function (el) {
      if (/northern reign photo/i.test(attr(el, 'alt') || '')) {
        var rootEl = panelRootFor(el);
        if (rootEl) add('panel', rootEl); else add('prompt', el);
      }
    });
    return found;
  }
  function census() {
    if (!hasDoc())
      return { visible: null, total: null, byKind: null,
        removed: removed };
    var found = discover(), visible = 0, total = 0, byKind = {};
    Object.keys(found).forEach(function (kind) {
      var v = 0;
      found[kind].forEach(function (el) {
        total++;
        if (isVisible(el)) { visible++; v++; }
      });
      byKind[kind] = { total: found[kind].length, visible: v };
    });
    return { visible: visible, total: total, byKind: byKind,
      removed: removed };
  }

  /* ---- API wraps ---- */
  var wrapRecs = []; /* {api, name, orig, added} */
  function rejected(name) {
    refuse(name);
    var p = (typeof Promise !== 'undefined')
      ? Promise.reject(new Error(NOTE)) : null;
    if (p && p.catch) p.catch(function () {}); /* no unhandled noise
      for fire-and-forget callers; awaiters still see rejection */
    return p;
  }
  function wrapOne(api, name, fn, added) {
    for (var i = 0; i < wrapRecs.length; i++)
      if (wrapRecs[i].api === api && wrapRecs[i].name === name &&
          api[name] === wrapRecs[i].wrapped) return;
    wrapRecs.push({ api: api, name: name, orig: api[name],
      wrapped: fn, added: !!added });
    try { api[name] = fn; } catch (e) { err('wrap ' + name, e); }
  }
  function wrapApi(api, isMd2) {
    if (!api || (typeof api !== 'object' && typeof api !== 'function'))
      return false;
    var tag = isMd2 ? 'md2.' : 'legacy.';
    function boolRefuse(name) {
      return function () { refuse(tag + name); return false; };
    }
    function promiseRefuse(name) {
      return function () { return rejected(tag + name); };
    }
    wrapOne(api, 'open', boolRefuse('open'));
    wrapOne(api, 'toggle', boolRefuse('toggle'));
    wrapOne(api, 'capture', promiseRefuse('capture'));
    wrapOne(api, 'startClip', promiseRefuse('startClip'));
    wrapOne(api, 'download', function () {
      refuse(tag + 'download');
      return isMd2 ? { ok: false, method: 'removed', note: NOTE }
        : false;
    });
    wrapOne(api, 'share', function () {
      refuse(tag + 'share');
      var val = isMd2 ? { ok: false, method: 'removed', note: NOTE }
        : false;
      return (typeof Promise !== 'undefined')
        ? Promise.resolve(val) : val;
    });
    if (isMd2) {
      wrapOne(api, 'off', function () {
        refuse(tag + 'off');
        return { ok: false, method: 'removed', note: NOTE };
      });
    } else {
      wrapOne(api, 'setEnabled', boolRefuse('setEnabled'));
    }
    /* Refusing aliases for names the shipped APIs do not carry
       (added=true only when we created the property). */
    wrapOne(api, 'snap', promiseRefuse('snap'),
      typeof api.snap !== 'function' && !wrapRecs.some(function (r) {
        return r.api === api && r.name === 'snap';
      }));
    wrapOne(api, 'clip', promiseRefuse('clip'),
      typeof api.clip !== 'function' && !wrapRecs.some(function (r) {
        return r.api === api && r.name === 'clip';
      }));
    return true;
  }
  function wrapApis() {
    var a = false, b = false;
    try { a = wrapApi(root.__NRPhoto, false); } catch (e) { err('wrapLegacy', e); }
    try { b = wrapApi(root.__NRMd2Photo, true); } catch (e) { err('wrapMd2', e); }
    return { legacy: a, md2: b };
  }
  function restoreWraps() {
    wrapRecs.forEach(function (rec) {
      try {
        if (rec.api[rec.name] !== rec.wrapped) return;
        if (rec.added) delete rec.api[rec.name];
        else rec.api[rec.name] = rec.orig;
      } catch (e) {}
    });
    wrapRecs = [];
  }
  function originalOf(api, name) {
    for (var i = 0; i < wrapRecs.length; i++)
      if (wrapRecs[i].api === api && wrapRecs[i].name === name)
        return wrapRecs[i].orig;
    return api ? api[name] : null;
  }

  /* ---- CSS bar ---- */
  var styleEl = null;
  function installCss() {
    if (!hasDoc() || styleEl) return;
    try {
      styleEl = document.createElement('style');
      styleEl.id = 'nrMd5PhotoRemovalCss';
      styleEl.textContent =
        '#nrMd2PhotoBtn,#nrMd2PhotoPanel,' +
        '[aria-label="Open photo mode"],[data-nr-md2="1"]' +
        '{display:none !important;visibility:hidden !important;' +
        'pointer-events:none !important}';
      (document.head || document.body).appendChild(styleEl);
    } catch (e) { err('css', e); styleEl = null; }
  }
  function removeCss() {
    try {
      if (styleEl && styleEl.parentNode)
        styleEl.parentNode.removeChild(styleEl);
    } catch (e) {}
    styleEl = null;
  }

  /* ---- sweep ---- */
  var observer = null, timer = null, clickHandler = null;
  function sweep() {
    if (!removed || !ST.installed) return census();
    ST.sweeps++;
    if (observer) { try { observer.disconnect(); } catch (e) {} }
    try {
      wrapApis();
      /* Collapse anything already open / recording, via originals. */
      [root.__NRPhoto, root.__NRMd2Photo].forEach(function (api) {
        if (!api) return;
        try {
          var st = (typeof api.state === 'function') ? api.state() : null;
          if (st && st.open && typeof api.close === 'function') {
            api.close();
            ST.closedPanels++;
          }
          if (st && st.recording &&
              typeof api.stopClip === 'function') api.stopClip();
        } catch (e) { err('close-open', e); }
      });
      var found = discover(), newly = 0;
      Object.keys(found).forEach(function (kind) {
        found[kind].forEach(function (el) {
          if (hideEl(el)) newly++;
        });
      });
      ST.hiddenNow = hiddenRecs.length;
      return census();
    } catch (e) {
      err('sweep', e);
      return census();
    } finally {
      if (observer && ST.installed && hasDoc()) {
        try {
          observer.observe(document.body, {
            childList: true, subtree: true
          });
        } catch (e) {}
      }
    }
  }

  function onClickCapture(ev) {
    if (!removed || !ST.installed || !ev) return;
    var node = ev.target, hops = 0;
    while (node && hops < 6) {
      var label = attr(node, 'aria-label') || '';
      if (label === 'Open photo mode' ||
          attr(node, 'data-nr-md2') === '1' ||
          node.id === 'nrMd2PhotoBtn' ||
          node.id === 'nrMd2PhotoPanel' ||
          ((node.tagName === 'BUTTON' ||
            attr(node, 'role') === 'menuitem') &&
            isPhotoLabel(textOf(node)))) {
        ST.clicksSwallowed++;
        refuse('click');
        try { ev.preventDefault(); } catch (e) {}
        try { ev.stopPropagation(); } catch (e) {}
        try { ev.stopImmediatePropagation(); } catch (e) {}
        sweep();
        return;
      }
      node = node.parentNode;
      hops++;
    }
  }

  function install() {
    if (!removed || ST.installed) return;
    ST.installed = true;
    installCss();
    wrapApis();
    if (hasDoc()) {
      clickHandler = onClickCapture;
      try {
        document.addEventListener('click', clickHandler, true);
      } catch (e) { err('click-listener', e); }
      if (typeof MutationObserver !== 'undefined') {
        try {
          observer = new MutationObserver(function (records) {
            for(var i=0;i<records.length;i++){
              var nodes=records[i].addedNodes;
              for(var j=0;j<nodes.length;j++){
                var n=nodes[j];
                if(n.nodeType===1 && (n.matches('#nrMd2PhotoPanel,#nrMd2PhotoBtn,[data-nr-md2]') || /photo mode|snap|clip recorder/i.test(n.textContent.slice(0,180)))){sweep();return;}
              }
            }
          });
        } catch (e) { err('observer', e); observer = null; }
      }
    }
    sweep();
    if (typeof setInterval === 'function') {
      try { timer = setInterval(sweep, 1000); } catch (e) {}
    }
  }
  function off() {
    if (!ST.installed) return state();
    ST.installed = false;
    if (timer != null && typeof clearInterval === 'function') {
      try { clearInterval(timer); } catch (e) {}
    }
    timer = null;
    if (observer) { try { observer.disconnect(); } catch (e) {} }
    observer = null;
    if (clickHandler && hasDoc() && document.removeEventListener) {
      try {
        document.removeEventListener('click', clickHandler, true);
      } catch (e) {}
    }
    clickHandler = null;
    removeCss();
    restoreWraps();
    restoreHidden();
    ST.hiddenNow = 0;
    return state();
  }

  function state() {
    var c = null;
    try { c = census(); } catch (e) { err('state-census', e); }
    return {
      version: VERSION, key: KEY, removed: removed,
      restored: !removed, installed: ST.installed,
      visible: c ? c.visible : null,
      census: c,
      legacyPresent: !!root.__NRPhoto,
      md2Present: !!root.__NRMd2Photo,
      wrapped: wrapRecs.map(function (r) {
        return (r.api === root.__NRMd2Photo ? 'md2.' : 'legacy.') +
          r.name + (r.added ? ' (added alias)' : '');
      }),
      hiddenNow: ST.hiddenNow, sweeps: ST.sweeps,
      refusals: ST.refusals, clicksSwallowed: ST.clicksSwallowed,
      closedPanels: ST.closedPanels,
      errors: ST.errors, lastError: ST.lastError,
      restore: "set " + KEY + " to '0' in localStorage, then reload"
    };
  }

  function selfTest() {
    var checks = [];
    function t(name, cond, detail) {
      checks.push({ name: name, ok: !!cond,
        detail: detail == null ? '' : String(detail) });
    }
    t('key-exact', KEY === 'dale.md5PhotoRemoved.v1', KEY);
    t('default-removed', removedForValue(null) === true &&
      removedForValue(undefined) === true &&
      removedForValue('1') === true &&
      removedForValue('') === true &&
      removedForValue('yes') === true);
    t('only-zero-restores', removedForValue('0') === false &&
      removedForValue(' 0') === true &&
      removedForValue('00') === true);
    t('labels-photo', isPhotoLabel('PHOTO') &&
      isPhotoLabel('📸 Snap') && isPhotoLabel('Clip…') &&
      isPhotoLabel('● Clip 10s') && isPhotoLabel('Open photo mode'));
    t('labels-generic-safe', !isPhotoLabel('Download') &&
      !isPhotoLabel('Share') && !isPhotoLabel('Close') &&
      !isPhotoLabel('RUN') && !isPhotoLabel('ENTER') &&
      !isPhotoLabel('Snapshot of the crew'));
    t('prompts', isPhotoPrompt(
        'Frame it with the normal camera, then Snap.') &&
      isPhotoPrompt('Nothing to download yet — snap a photo first.') &&
      isPhotoPrompt('Clip recorder opened (legacy panel).'));
    t('prompts-safe', !isPhotoPrompt('Meet Sunny at the shops') &&
      !isPhotoPrompt(''));
    t('panel-text', isPhotoPanelText(
        '📸 Snap ● Clip 10s Download Share Close Frame it with ' +
        'the normal camera, then Snap. Honest limits: shots are ' +
        'the 3D view only') &&
      isPhotoPanelText(
        'Long-press (or right-click) the photo and choose ' +
        'Save Image. Nothing has been saved yet. Share Close'));
    t('panel-text-safe', !isPhotoPanelText(
        'Download Share Close Settings') &&
      !isPhotoPanelText('Snap to it, lad — meet at Deeplish'));
    t('api-shape', !!(api.state && api.census && api.sweep &&
      api.off && api.selfTest));
    var pass = checks.filter(function (c) { return c.ok; }).length;
    return { ok: pass === checks.length, pass: pass,
      total: checks.length, checks: checks };
  }

  var api = {
    version: VERSION, key: KEY,
    get removed() { return removed; },
    state: state, census: census, sweep: sweep,
    selfTest: selfTest, off: off,
    _internals: {
      removedForValue: removedForValue, isPhotoLabel: isPhotoLabel,
      isPhotoPrompt: isPhotoPrompt, isPhotoPanelText: isPhotoPanelText,
      originalOf: originalOf
    }
  };
  root.__NRMd5PhotoRemoval = api;
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;

  if (removed) install();
})();

