/* Interface (HTML) du portfolio : fiches, navigation, version simple, joystick.
   Fonctionne sans la 3D : c'est aussi la version accessible. */
(function () {
  'use strict';

  var DATA = window.PORTFOLIO || { owner: {}, sections: [] };
  var SECTIONS = DATA.sections || [];
  var params = new URLSearchParams(location.search);
  var FORCE_3D = params.has('screenshot') || params.has('selftest') || params.has('self-test');
  var $ = function (id) { return document.getElementById(id); };

  var state = { openId: null, openSource: null, nearId: null, targetId: null, mode: '3d', worldReady: false, bells: 0 };
  var world = null;
  var lastFocus = null;
  var loadTimer = null;

  /* ---------- texte : échappement + balises « à personnaliser » ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rich(s) {
    return esc(s).replace(/\[(À personnaliser|Exemple|À compléter|À ajuster|A personnaliser|A completer)\]/g,
      '<span class="ph" title="Texte d\'exemple à remplacer">$1</span>');
  }
  function safeUrl(u) {
    u = String(u || '#').trim();
    return /^(https?:|mailto:|tel:|#|\.{0,2}\/|[\w-]+\.(pdf|html?)$)/i.test(u) ? u : '#';
  }

  /* ---------- rendu des blocs ---------- */
  function renderBlocks(blocks, headingLevel) {
    var h = 'h' + (headingLevel || 3);
    return (blocks || []).map(function (b) {
      switch (b.type) {
        case 'text':
          return '<p class="blk-text">' + rich(b.text) + '</p>';
        case 'note':
          return '<p class="blk-note">' + rich(b.text) + '</p>';
        case 'list':
          return '<div class="blk">' + (b.title ? '<' + h + '>' + rich(b.title) + '</' + h + '>' : '') +
            '<ul class="blk-list">' + (b.items || []).map(function (i) { return '<li>' + rich(i) + '</li>'; }).join('') + '</ul></div>';
        case 'projects':
          return '<div class="projects">' + (b.items || []).map(function (p) {
            return '<article class="project"><' + h + '>' + rich(p.title) + '</' + h + '>' +
              '<p>' + rich(p.text) + '</p>' +
              (p.tags && p.tags.length ? '<ul class="tags" aria-label="Outils">' + p.tags.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
              (p.link ? '<a href="' + esc(safeUrl(p.link)) + '"' + (/^https?:/.test(p.link) ? ' target="_blank" rel="noopener"' : '') + '>' + rich(p.linkLabel || 'Voir le projet') + ' →</a>' : '') +
              '</article>';
          }).join('') + '</div>';
        case 'skills':
          return '<div class="blk">' + (b.groups || []).map(function (g) {
            return '<div class="skills-group"><' + h + '>' + rich(g.title) + '</' + h + '>' + (g.items || []).map(function (s) {
              var lvl = Math.max(0, Math.min(5, Number(s.level) || 0)), dots = '';
              for (var i = 1; i <= 5; i++) dots += '<span' + (i <= lvl ? ' class="on"' : '') + '></span>';
              return '<div class="skill"><span class="skill-name">' + rich(s.name) + '</span>' +
                '<span class="meter" role="img" aria-label="Niveau ' + lvl + ' sur 5">' + dots + '</span></div>';
            }).join('') + '</div>';
          }).join('') + '</div>';
        case 'links':
          return '<ul class="links">' + (b.items || []).map(function (l) {
            var url = safeUrl(l.url);
            return '<li><a href="' + esc(url) + '"' + (/^https?:/.test(url) ? ' target="_blank" rel="noopener"' : '') + '>' +
              '<span class="l-icon" aria-hidden="true">' + esc(l.icon || '🔗') + '</span><span><span class="l-label">' + rich(l.label) +
              '</span><span class="l-value">' + rich(l.value) + '</span></span></a></li>';
          }).join('') + '</ul>';
        default:
          return '';
      }
    }).join('');
  }

  function indexOf(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return i;
    return -1;
  }

  /* ---------- fiche (carte) en mode 3D ---------- */
  function openSection(id, opts) {
    opts = opts || {};
    var i = indexOf(id);
    if (i < 0) return;
    var s = SECTIONS[i];
    var card = $('card');
    if (!state.openId) lastFocus = document.activeElement;
    state.openId = id;
    state.openSource = opts.source || 'ui';
    $('card-icon').textContent = s.icon || '🏠';
    $('card-sub').textContent = s.subtitle || '';
    $('card-title').textContent = s.title;
    $('card-body').innerHTML = renderBlocks(s.blocks, 3);
    $('card-body').scrollTop = 0;
    $('card-banner').hidden = !DATA.showPlaceholderBanner;
    card.style.setProperty('--c', s.wall || '#fff');
    $('card-icon').style.background = s.wall || '';
    card.hidden = false;
    // relance l'animation d'entrée
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    document.body.classList.add('card-open');
    dismissWelcome();
    setNear(state.nearId);
    updateNav();
    if (opts.focus) $('card-title').focus({ preventScroll: true });
    if (world && world.onCardOpen) world.onCardOpen(id);
  }

  function closeCard(opts) {
    opts = opts || {};
    if (!state.openId) return;
    var id = state.openId;
    state.openId = null;
    state.openSource = null;
    $('card').hidden = true;
    document.body.classList.remove('card-open');
    updateNav();
    if (world && world.onCardClose) world.onCardClose(id, !!opts.byUser);
    if (opts.byUser && lastFocus && document.body.contains(lastFocus) && lastFocus !== document.body) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* rien */ }
    }
  }

  function step(dir) {
    var i = indexOf(state.openId);
    if (i < 0) i = 0;
    var next = SECTIONS[(i + dir + SECTIONS.length) % SECTIONS.length];
    if (world && state.worldReady) world.rideTo(next.id, { focus: true });
    openSection(next.id, { source: 'ui', focus: true });
  }

  function setNear(id) {
    state.nearId = id;
    var t = $('near-toast');
    if (id && id !== state.openId && state.mode === '3d') {
      var s = SECTIONS[indexOf(id)];
      t.innerHTML = esc(s.icon || '🏠') + ' ' + esc(s.title) + ' — <kbd>Entrée</kbd> pour ouvrir';
      t.classList.add('show');
    } else {
      t.classList.remove('show');
    }
    updateNav();
  }

  function setTarget(id) { state.targetId = id; updateNav(); }

  function updateNav() {
    var btns = document.querySelectorAll('#house-nav-list button');
    for (var k = 0; k < btns.length; k++) {
      var b = btns[k], id = b.getAttribute('data-id');
      b.classList.toggle('is-near', id === state.nearId);
      b.classList.toggle('is-open', id === state.openId);
      b.classList.toggle('is-target', id === state.targetId && id !== state.openId);
      b.setAttribute('aria-pressed', id === state.openId ? 'true' : 'false');
    }
  }

  /* ---------- accueil ---------- */
  function dismissWelcome() {
    var w = $('welcome');
    if (w && !w.classList.contains('is-hidden')) w.classList.add('is-hidden');
  }

  /* ---------- version simple ---------- */
  function renderSimple() {
    var o = DATA.owner || {};
    $('simple-name').textContent = o.name || 'Portfolio';
    $('simple-role').textContent = o.role || '';
    $('simple-tagline').textContent = o.tagline || '';
    $('simple-banner').hidden = !DATA.showPlaceholderBanner;
    $('simple-nav').innerHTML = SECTIONS.map(function (s) {
      return '<li><a href="#s-' + esc(s.id) + '" style="--c:' + esc(s.wall || '#fff') + '"><span aria-hidden="true">' + esc(s.icon || '') + '</span>' + esc(s.title) + '</a></li>';
    }).join('');
    $('simple-sections').innerHTML = SECTIONS.map(function (s) {
      return '<section class="simple-section panel" id="s-' + esc(s.id) + '" style="--c:' + esc(s.roof || '#ffd23f') + '" aria-labelledby="t-' + esc(s.id) + '">' +
        '<p class="eyebrow">' + esc(s.subtitle || '') + '</p>' +
        '<h2 id="t-' + esc(s.id) + '"><span class="card-icon" style="background:' + esc(s.wall || '') + '" aria-hidden="true">' + esc(s.icon || '') + '</span>' + esc(s.title) + '</h2>' +
        renderBlocks(s.blocks, 3) + '</section>';
    }).join('');
  }

  function showSimple(notice, remember) {
    state.mode = 'simple';
    closeCard();
    document.body.classList.add('mode-simple');
    $('liste').hidden = false;
    $('app').setAttribute('aria-hidden', 'true');
    var n = $('simple-notice');
    if (notice) { n.textContent = notice; n.hidden = false; } else { n.hidden = true; }
    $('btn-3d').hidden = !hasWebGL();
    if (remember) { try { localStorage.setItem('kris-portfolio-mode', 'simple'); } catch (e) { /* rien */ } }
    if (world && world.pause) world.pause(true);
    $('liste').focus({ preventScroll: true });
  }

  function show3D() {
    try { localStorage.removeItem('kris-portfolio-mode'); } catch (e) { /* rien */ }
    state.mode = '3d';
    document.body.classList.remove('mode-simple');
    $('liste').hidden = true;
    $('app').removeAttribute('aria-hidden');
    if (world) {
      if (world.pause) world.pause(false);
    } else {
      $('loading').hidden = false;
      armLoadTimer();
      import('./world.js').catch(fail3D);
    }
    window.scrollTo(0, 0);
    var first = document.querySelector('#house-nav-list button');
    if (first) first.focus({ preventScroll: true });
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function wants3D() {
    if (FORCE_3D) { armLoadTimer(); return true; }
    if (params.has('simple')) { showSimple(null, false); return false; }
    var stored = null;
    try { stored = localStorage.getItem('kris-portfolio-mode'); } catch (e) { /* rien */ }
    if (stored === 'simple') { showSimple(null, false); return false; }
    if (!hasWebGL()) {
      showSimple("Votre navigateur ou votre appareil n'affiche pas la 3D : voici la version simple, avec tout le contenu.", false);
      return false;
    }
    armLoadTimer();
    return true;
  }

  function armLoadTimer() {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () {
      if (!state.worldReady && !FORCE_3D) fail3D(new Error('délai dépassé'));
    }, 20000);
  }

  function fail3D(err) {
    clearTimeout(loadTimer);
    if (window.console) console.warn('3D indisponible :', err);
    $('loading').hidden = true;
    showSimple("Le village 3D n'a pas pu se charger (connexion ou appareil) : voici la version simple, avec tout le contenu.", false);
  }

  function worldReady(api) {
    world = api;
    state.worldReady = true;
    clearTimeout(loadTimer);
    $('loading').hidden = true;
  }

  /* ---------- joystick tactile ---------- */
  var joy = { x: 0, y: 0, active: false };
  function setupJoystick() {
    var pad = $('joystick'), knob = pad.querySelector('.joystick-knob');
    var pid = null;
    function move(e) {
      var r = pad.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - 10;
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy);
      if (d > max) { dx *= max / d; dy *= max / d; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      joy.x = dx / max; joy.y = -dy / max;
    }
    function end() {
      pid = null; joy.x = 0; joy.y = 0; joy.active = false; knob.style.transform = '';
    }
    pad.addEventListener('pointerdown', function (e) {
      pid = e.pointerId; joy.active = true; pad.setPointerCapture(pid); move(e); dismissWelcome(); e.preventDefault();
      if (world && world.cancelRide) world.cancelRide();
    });
    pad.addEventListener('pointermove', function (e) { if (e.pointerId === pid) move(e); });
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  }

  /* ---------- initialisation ---------- */
  function init() {
    var o = DATA.owner || {};
    $('brand-name').textContent = o.name || 'Portfolio';
    $('brand-role').textContent = o.role || '';
    $('welcome-name').textContent = o.name || '';
    $('welcome-role').textContent = o.role || '';
    $('welcome-text').textContent = o.welcome || '';
    document.title = (o.name || 'Portfolio') + ' · ' + (o.role || '') + ' — le village portfolio';

    $('house-nav-list').innerHTML = SECTIONS.map(function (s, i) {
      return '<li><button type="button" data-id="' + esc(s.id) + '" style="--c:' + esc(s.wall || '#fff') + '" aria-pressed="false" ' +
        'aria-label="' + esc(s.title) + ' (touche ' + (i + 1) + ')">' +
        '<kbd aria-hidden="true">' + (i + 1) + '</kbd><span aria-hidden="true">' + esc(s.icon || '') + '</span>' +
        '<span class="lbl">' + esc(s.title) + '</span></button></li>';
    }).join('');
    $('house-nav-list').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-id]');
      if (!b) return;
      var id = b.getAttribute('data-id');
      // Clavier (detail 0) : on ouvre tout de suite la fiche et le vélo y roule. Souris : le vélo roule et la fiche s'ouvre à l'arrivée.
      var viaKeyboard = e.detail === 0;
      if (world && state.worldReady) {
        world.rideTo(id, { focus: viaKeyboard });
        if (viaKeyboard) openSection(id, { source: 'ui', focus: true });
      } else {
        openSection(id, { source: 'ui', focus: viaKeyboard });
      }
      dismissWelcome();
    });

    $('btn-start').addEventListener('click', function () {
      dismissWelcome();
      var first = document.querySelector('#house-nav-list button');
      if (first && document.activeElement === $('btn-start')) $('btn-start').blur();
    });
    $('btn-welcome-simple').addEventListener('click', function () { showSimple(null, true); });
    $('btn-simple').addEventListener('click', function () { showSimple(null, true); });
    $('skip-simple').addEventListener('click', function (e) { e.preventDefault(); showSimple(null, false); });
    $('btn-3d').addEventListener('click', show3D);
    $('card-close').addEventListener('click', function () { closeCard({ byUser: true }); });
    $('card-continue').addEventListener('click', function () { closeCard({ byUser: true }); if (document.activeElement) document.activeElement.blur(); });
    $('card-prev').addEventListener('click', function () { step(-1); });
    $('card-next').addEventListener('click', function () { step(1); });

    var helpBtn = $('btn-help');
    function toggleHelp(force) {
      var open = typeof force === 'boolean' ? force : $('help').hidden;
      $('help').hidden = !open;
      helpBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) $('help-close').focus(); else helpBtn.focus({ preventScroll: true });
    }
    helpBtn.addEventListener('click', function () { toggleHelp(); });
    $('help-close').addEventListener('click', function () { toggleHelp(false); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('help').hidden) { toggleHelp(false); return; }
        if (state.openId) { closeCard({ byUser: true }); return; }
      }
      if ((e.key === '?' || e.code === 'KeyH') && state.mode === '3d' && !e.ctrlKey && !e.metaKey && !e.altKey &&
          !(e.target && e.target.closest && e.target.closest('input,textarea'))) {
        toggleHelp();
      }
    });

    var touch = ('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
    if (touch) document.body.classList.add('touch');
    window.addEventListener('touchstart', function () { document.body.classList.add('touch'); }, { once: true, passive: true });

    renderSimple();
    setupJoystick();
  }

  window.UI = {
    state: state,
    joy: joy,
    sections: SECTIONS,
    owner: DATA.owner || {},
    wants3D: wants3D,
    fail3D: fail3D,
    worldReady: worldReady,
    openSection: openSection,
    closeCard: closeCard,
    setNear: setNear,
    setTarget: setTarget,
    dismissWelcome: dismissWelcome,
    showSimple: showSimple,
    show3D: show3D,
    renderBlocks: renderBlocks,
    bubble: function (x, y, show) {
      var b = $('bubble');
      b.style.left = x + 'px'; b.style.top = y + 'px';
      b.classList.toggle('show', !!show);
    }
  };

  init();
})();
