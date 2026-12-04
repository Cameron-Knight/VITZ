/* Vitz OS — green LCD launcher UI */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const L = window.VitzLogic;
  const N = window.Vitz && window.Vitz.isNative ? window.Vitz : null; // null in a desktop browser preview
  const store = {
    get(k, d) { try { const v = localStorage.getItem('vitz.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('vitz.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- fit 1280x720 to any screen ---------- */
  function fit() {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    $('#stage').style.transform = 'scale(' + s + ')';
  }
  addEventListener('resize', fit); addEventListener('load', fit); fit();
  document.addEventListener('touchstart', function () {}, { passive: true }); // lets :active pressed states show on touch

  /* ---------- pixel icons (8x8) ---------- */
  const ICONS = {
    music: ['00011110', '00011110', '00010010', '00010010', '00010010', '01110110', '11110111', '01100110'],
    bt:    ['00011000', '00010100', '01010010', '00110100', '00110100', '01010010', '00010100', '00011000'],
    aux:   ['00011000', '00011000', '00011000', '00111100', '01111110', '01111110', '00111100', '00011000'],
    phone: ['11100000', '11110000', '01100000', '00110000', '00011000', '00001110', '00001111', '00000111'],
    eq:    ['01000010', '01001010', '11101010', '01001110', '01011110', '01001010', '01001010', '01000010'],
    viz:   ['00000001', '00000101', '00100101', '00100101', '10101101', '10111101', '11111111', '11111111'],
    apps:  ['11011011', '11011011', '00000000', '11011011', '11011011', '00000000', '11011011', '11011011'],
    setup: ['00011000', '01011010', '00111100', '11100111', '11100111', '00111100', '01011010', '00011000'],
    prev:  ['10000001', '10000011', '10000111', '10001111', '10001111', '10000111', '10000011', '10000001'],
    next:  ['10000001', '11000001', '11100001', '11110001', '11110001', '11100001', '11000001', '10000001'],
    play:  ['01000000', '01100000', '01110000', '01111000', '01111000', '01110000', '01100000', '01000000'],
    pause: ['01100110', '01100110', '01100110', '01100110', '01100110', '01100110', '01100110', '01100110']
  };
  function icon(name) {
    let r = '';
    ICONS[name].forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">${r}</svg>`;
  }

  /* ---------- state ---------- */
  const st = {
    screen: 'home',
    media: { title: '', artist: '', album: '', duration: 0, position: 0, playing: false, source: '' },
    mediaAt: Date.now(),
    spec: new Array(24).fill(0),
    specAt: 0,
    night: store.get('night', 'AUTO'),
    vizMode: store.get('vizMode', 'BARS'),
    tiles: store.get('tiles', {}),
    returnAfter: store.get('returnAfter', true),
    theme: store.get('theme', 'LCD'),
    motion: store.get('motion', { turn: 'NORMAL', brake: 'NORMAL', strength: 'MEDIUM' }),
    motionLive: { side: 0, fwd: 0, at: 0 },
    apps: [],
    picking: null
  };

  /* ---------- apps ---------- */
  function loadApps() {
    if (N) { try { st.apps = JSON.parse(N.apps()); } catch (e) { st.apps = []; } }
    else st.apps = [
      { label: 'BT Music', pkg: 'com.demo.btmusic', cls: '' }, { label: 'AUX In', pkg: 'com.demo.aux', cls: '' },
      { label: 'Bluetooth Phone', pkg: 'com.demo.btphone', cls: '' }, { label: 'Maps', pkg: 'com.demo.maps', cls: '' },
      { label: 'Music', pkg: 'com.demo.music', cls: '' }, { label: 'Radio', pkg: 'com.demo.radio', cls: '' },
      { label: 'Settings', pkg: 'com.demo.settings', cls: '' }, { label: 'Video', pkg: 'com.demo.video', cls: '' }];
    st.tiles = L.guessTiles(st.apps, st.tiles);
    store.set('tiles', st.tiles);
  }
  function launch(t, ret) {
    if (!t) { toast('PICK AN APP IN SETUP'); show('setup'); return; }
    if (N) N.launch(t.pkg, t.cls || '', ret && st.returnAfter ? 1800 : 0);
    else toast('OPEN ' + t.label.toUpperCase());
  }

  /* ---------- screens ---------- */
  const back = { now: 'home', eq: 'home', viz: 'home', apps: 'home', setup: 'home', diag: 'setup' };
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
    st.screen = id;
    $('#stage').classList.toggle('sub', id !== 'home');
    if (N && N.analyzer) N.analyzer(id === 'now' || id === 'viz');
    if (id === 'apps') renderApps();
    if (id === 'setup') renderSetup();
    if (id === 'diag') renderDiag();
    $('#foot').style.display = id === 'viz' ? 'none' : '';
    updateStatus();
  }
  window.goBack = () => { if (st.picking) { st.picking = null; show('setup'); return; } show(back[st.screen] || 'home'); };
  window.goHome = () => { st.picking = null; show('home'); };

  /* ---------- home tiles ---------- */
  const TILES = [
    { id: 'music', label: 'MUSIC', go: () => show('now') },
    { id: 'bt', label: 'BT AUDIO', go: () => launch(st.tiles.bt, true) },
    { id: 'aux', label: 'AUX', go: () => launch(st.tiles.aux, true) },
    { id: 'phone', label: 'PHONE', go: () => launch(st.tiles.phone, false) },
    { id: 'eq', label: 'EQ', go: () => show('eq') },
    { id: 'viz', label: 'ANALYZER', go: () => show('viz') },
    { id: 'apps', label: 'APPS', go: () => show('apps') },
    { id: 'setup', label: 'SETUP', go: () => show('setup') }
  ];
  $('#tiles').innerHTML = TILES.map((t) => `<button class="tile" data-t="${t.id}">${icon(t.id)}<span>${t.label}</span></button>`).join('');
  $('#tiles').addEventListener('click', (e) => { const b = e.target.closest('.tile'); if (b) TILES.find((t) => t.id === b.dataset.t).go(); });

  /* ---------- tickers ---------- */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tickers = [];
  function ticker(el, speed) {
    const span = el.querySelector('span');
    const t = { el, span, speed, x: 0, text: '' };
    t.set = (txt) => {
      if (txt === t.text) return;
      t.text = txt;
      span.textContent = '';
      const piece = txt + '    ';
      t.reps = Math.max(2, Math.ceil(2600 / Math.max(1, piece.length * 16)));
      span.textContent = piece.repeat(t.reps);
      t.w = 0; // measured lazily once visible, not every frame
    };
    tickers.push(t);
    return t;
  }
  const tStatus = ticker($('#status'), 1.2);
  const tFoot = ticker($('#foot'), 1.6);
  const tTitle = ticker($('#nowTitle'), 2.2);
  const tArtist = ticker($('#nowArtist'), -1.2);

  function clock() {
    const d = new Date(); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
    const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + m + ' ' + ap;
  }
  function trackLine() {
    const m = st.media;
    if (!m.title) return 'NO TRACK INFO - PLAY MUSIC FROM YOUR PHONE OR IPOD';
    return m.title.toUpperCase() + (m.artist ? ' - ' + m.artist.toUpperCase() : '');
  }
  function sourceName() {
    const s = (st.media.source || '').toLowerCase();
    if (!s) return 'NO SOURCE';
    const a = st.apps.find((x) => x.pkg === st.media.source);
    return (a ? a.label : s.split('.').pop()).toUpperCase();
  }
  function updateStatus() {
    const eq = presetName();
    tStatus.set(['VITZ', clock(), sourceName(), 'EQ ' + eq, isNight() ? 'NIGHT' : 'DAY', trackLine()].join('  ◆  '));
    tFoot.set('NOW PLAYING  ▸  ' + trackLine() + '  ◆  ' + (st.media.album ? st.media.album.toUpperCase() + '  ◆  ' : '') + 'WELCOME TO VITZ');
    tTitle.set(st.media.title ? st.media.title.toUpperCase() : 'NO TRACK');
    tArtist.set(st.media.title ? [st.media.artist, st.media.album].filter(Boolean).join('  /  ').toUpperCase() || sourceName() : 'START MUSIC ON YOUR PHONE, IPOD OR AUX');
    $('#nowSource').textContent = sourceName();
  }

  /* ---------- media ---------- */
  window.onMedia = (m) => { st.media = m; st.mediaAt = Date.now(); updateStatus(); renderPlay(); };
  function renderPlay() { $('#playBtn').innerHTML = icon(st.media.playing ? 'pause' : 'play'); }
  document.querySelectorAll('.pbtn').forEach((b) => {
    if (b.dataset.cmd !== 'toggle') b.innerHTML = icon(b.dataset.cmd);
    b.addEventListener('click', () => {
      if (N) N.media(b.dataset.cmd);
      else if (b.dataset.cmd === 'toggle') { st.media.playing = !st.media.playing; st.mediaAt = Date.now(); renderPlay(); }
    });
  });
  renderPlay();
  const fmt = L.fmtTime;

  /* ---------- spectrum grids ---------- */
  function grid(el, cols, rows) {
    el.innerHTML = '';
    const out = [];
    for (let i = 0; i < cols; i++) {
      const c = document.createElement('div'); c.className = 'col';
      const cells = [];
      for (let j = 0; j < rows; j++) { const d = document.createElement('div'); d.className = 'cell'; c.appendChild(d); cells.push(d); }
      el.appendChild(c); out.push(cells);
    }
    return out;
  }
  const nowGrid = grid($('#nowSpec'), 24, 10);
  const vizGrid = grid($('#vizSpec'), 24, 16);
  window.onSpectrum = (a) => { st.spec = a; st.specAt = Date.now(); };
  function paintGrid(g, levels, rows, withPeaks, mirror) {
    const peaks = g.peaks || (g.peaks = new Array(g.length).fill(0));
    g.forEach((cells, i) => {
      let n = Math.round(levels[i] / 10 * rows);
      if (withPeaks) peaks[i] = Math.max(n, peaks[i] - 0.12);
      const pk = Math.ceil(peaks[i]);
      cells.forEach((c, j) => {
        let on;
        if (mirror) { const mid = rows / 2, half = n / 2; on = Math.abs(j + 0.5 - mid) < half; }
        else on = j < n || (withPeaks && j === pk - 1 && pk > n);
        if (c._on !== on) { c._on = on; c.classList.toggle('lit', on); }
      });
    });
  }

  /* ---------- EQ ---------- */
  const LB = ['31', '63', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
  const STEPS = 13; // level 7 = 0 dB, each step 2 dB
  const PRESETS = {
    FLAT: [7, 7, 7, 7, 7, 7, 7, 7, 7, 7], ROCK: [11, 10, 8, 6, 6, 7, 8, 10, 11, 11],
    POP: [6, 7, 9, 10, 10, 9, 8, 7, 7, 6], JAZZ: [9, 8, 7, 8, 6, 6, 7, 8, 9, 9],
    BASS: [13, 12, 11, 9, 7, 7, 7, 7, 7, 6], VOCAL: [5, 6, 7, 9, 11, 11, 10, 8, 7, 6]
  };
  let lv = store.get('eq', PRESETS.ROCK.slice());
  function presetName() { return L.presetName(lv, PRESETS); }
  function applyEq() {
    store.set('eq', lv);
    if (N) N.setEq(JSON.stringify(lv.map(L.levelToDb)));
    renderEq(); updateStatus();
  }
  $('#presets').innerHTML = Object.keys(PRESETS).map((k) => `<button class="chip" data-p="${k}">${k}</button>`).join('');
  $('#presets').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) { lv = PRESETS[b.dataset.p].slice(); applyEq(); } });
  const bandEls = LB.map((l, i) => {
    const b = document.createElement('div'); b.className = 'band';
    const s = document.createElement('div'); s.className = 'stack';
    for (let j = 0; j < STEPS; j++) { const c = document.createElement('div'); c.className = 'cell' + (j === 6 ? ' zero' : ''); c.dataset.b = i; c.dataset.l = j + 1; s.appendChild(c); }
    const lab = document.createElement('label'); lab.textContent = l;
    b.appendChild(s); b.appendChild(lab); $('#eqBands').appendChild(b); return s;
  });
  function renderEq() {
    bandEls.forEach((s, i) => [...s.children].forEach((c, j) => c.classList.toggle('lit', j < lv[i])));
    const p = presetName();
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.p === p));
  }
  let dragging = false;
  function eqAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (el && el.dataset && el.dataset.b !== undefined) {
      const b = +el.dataset.b, l = +el.dataset.l;
      if (lv[b] !== l) { lv[b] = l; applyEq(); }
      const db = L.levelToDb(l); $('#eqRead').textContent = LB[b] + 'HZ ' + (db > 0 ? '+' : '') + db + 'DB';
    }
  }
  const eb = $('#eqBands');
  eb.addEventListener('touchstart', (e) => { dragging = true; eqAt(e.touches[0].clientX, e.touches[0].clientY); e.preventDefault(); }, { passive: false });
  eb.addEventListener('touchmove', (e) => { eqAt(e.touches[0].clientX, e.touches[0].clientY); e.preventDefault(); }, { passive: false });
  eb.addEventListener('mousedown', (e) => { dragging = true; eqAt(e.clientX, e.clientY); });
  addEventListener('mousemove', (e) => { if (dragging) eqAt(e.clientX, e.clientY); });
  addEventListener('mouseup', () => { dragging = false; });
  $('#eqMode').textContent = 'EQ  ' + (N ? N.eqMode() : 'PREVIEW');
  applyEq();

  /* ---------- analyzer screen ---------- */
  const VMODES = ['BARS', 'PEAK', 'MIRROR', 'CLOCK'];
  function setViz(m) {
    st.vizMode = m; store.set('vizMode', m);
    $('#viz').classList.toggle('mirror', m === 'MIRROR');
    $('#viz').classList.toggle('clock', m === 'CLOCK');
  }
  $('#viz').addEventListener('click', () => { setViz(VMODES[(VMODES.indexOf(st.vizMode) + 1) % VMODES.length]); toast('ANALYZER ' + st.vizMode); });
  setViz(st.vizMode);

  /* ---------- apps list ---------- */
  function renderApps() {
    const pick = st.picking;
    $('#appsHead').textContent = pick ? 'PICK APP FOR ' + pick.toUpperCase() : 'ALL APPS';
    $('#appList').innerHTML = st.apps.map((a, i) => `<button class="item" data-i="${i}"><span class="val">${esc(a.label.toUpperCase())}</span></button>`).join('');
  }
  $('#appList').addEventListener('click', (e) => {
    const b = e.target.closest('.item'); if (!b) return;
    const a = st.apps[+b.dataset.i];
    if (st.picking) { st.tiles[st.picking] = { pkg: a.pkg, cls: a.cls, label: a.label }; store.set('tiles', st.tiles); st.picking = null; show('setup'); toast('SAVED'); }
    else launch(a, false);
  });
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- diagnostics ---------- */
  const DIAG_LABELS = {
    eq: 'EQ ENGINE', analyzer: 'ANALYZER', analyzer_frames: 'ANALYZER FRAMES', mic_permission: 'MICROPHONE',
    track_access: 'TRACK INFO LINK', track_access_setting: 'TRACK INFO SETTING', media_source: 'PLAYING APP',
    media_has_title: 'TITLE RECEIVED', screen: 'SCREEN', motion_source: 'MOTION SOURCE', motion_samples: 'MOTION SAMPLES', backup_camera: 'BACKUP CAMERA', dolphins: 'DOLPHINS', credit: 'DOLPHIN MODEL'
  };
  const BAD = /NONE|ERROR|DENIED|CAN'T|^OFF$|^NO$/;
  function renderDiag() {
    let d = { status: {}, events: [] };
    if (N && N.diag) { try { d = JSON.parse(N.diag()); } catch (e) { d.events = [{ t: 0, event: 'diag_parse_failed' }]; } }
    else d = { status: { eq: 'PREVIEW', analyzer: 'PREVIEW', screen: innerWidth + 'x' + innerHeight }, events: [{ t: 1200, event: 'app_started', android: 'preview' }] };
    d.status.dolphins = window.VitzScene && VitzScene.is3d ? '3D (WEBGL)' : '2D';
    d.status.credit = 'CUTE DOLPHIN BY MMSMAR, CC BY 4.0';
    const rows = [['WEBVIEW', 'CHROME ' + (L.webviewVersion(navigator.userAgent) || '?')]]
      .concat(Object.keys(d.status).map((k) => [DIAG_LABELS[k] || k.toUpperCase(), String(d.status[k])]));
    const evs = d.events.slice(-30).reverse().map((e) => {
      const rest = Object.keys(e).filter((k) => k !== 't' && k !== 'event').map((k) => k + '=' + e[k]).join(' ');
      return '<div class="item ev"><span>' + (e.t / 1000).toFixed(1) + 's</span><span class="val">' + esc(e.event + ' ' + rest) + '</span></div>';
    });
    // live motion: turn the wheel or brake and watch these move. Left and braking should go left.
    const ml = st.motionLive, fresh = Date.now() - ml.at < 1500;
    const meter = (v) => { const x = Math.max(-1, Math.min(1, v / 6)); return '<span class="meter"><b></b><i style="left:' + (50 + Math.min(0, x) * 50) + '%;width:' + Math.abs(x) * 50 + '%"></i></span>'; };
    const live = '<div class="item' + (fresh ? '' : ' bad') + '"><span>MOTION NOW</span><span class="val">' + (fresh ? 'TURN ' + ml.side.toFixed(1) + meter(ml.side) + '  GO ' + ml.fwd.toFixed(1) + meter(ml.fwd) : 'NO DATA') + '</span></div>';
    $('#diagList').innerHTML = live + rows.map((r) => '<div class="item' + (BAD.test(r[1]) ? ' bad' : '') + '"><span>' + esc(r[0]) + '</span><span class="val">' + esc(r[1]) + '</span></div>').join('')
      + '<div class="item"><span>RECENT EVENTS</span><span class="val">NEWEST FIRST</span></div>' + evs.join('');
  }

  /* ---------- setup ---------- */
  function renderSetup() {
    const t = (k) => (st.tiles[k] ? st.tiles[k].label.toUpperCase() : 'NOT SET');
    const access = N ? (N.hasMediaAccess() ? 'ON' : 'TAP TO ALLOW') : 'PREVIEW';
    const rows = [
      ['theme', 'THEME', st.theme === 'DOLPHIN' ? 'DOLPHIN' : 'LCD'],
      ['night', 'NIGHT MODE', st.night],
      ['m:turn', 'TURN DIRECTION', st.motion.turn],
      ['m:brake', 'BRAKE DIRECTION', st.motion.brake],
      ['m:strength', 'MOTION STRENGTH', st.motion.strength],
      ['viz', 'ANALYZER STYLE', st.vizMode],
      ['tile:bt', 'BT AUDIO APP', t('bt')],
      ['tile:aux', 'AUX APP', t('aux')],
      ['tile:phone', 'PHONE APP', t('phone')],
      ['ret', 'RETURN AFTER SOURCE SWITCH', st.returnAfter ? 'ON' : 'OFF'],
      ['access', 'TRACK INFO ACCESS', access],
      ['diag', 'DIAGNOSTICS', '▸'],
      ['stock', 'STOCK SETTINGS', '▸'],
      ['about', 'EQ ENGINE', N ? N.eqMode() : 'PREVIEW']
    ];
    $('#setupList').innerHTML = rows.map((r) => `<button class="item" data-k="${r[0]}"><span>${r[1]}</span><span class="val">${esc(r[2])}</span></button>`).join('');
  }
  $('#setupList').addEventListener('click', (e) => {
    const b = e.target.closest('.item'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'theme') { st.theme = st.theme === 'DOLPHIN' ? 'LCD' : 'DOLPHIN'; store.set('theme', st.theme); applyTheme(); }
    else if (k === 'night') { const o = ['AUTO', 'ON', 'OFF']; st.night = o[(o.indexOf(st.night) + 1) % 3]; store.set('night', st.night); applyNight(); }
    else if (k === 'viz') setViz(VMODES[(VMODES.indexOf(st.vizMode) + 1) % VMODES.length]);
    else if (k.startsWith('m:')) {
      const f = k.slice(2), opts = f === 'strength' ? ['LOW', 'MEDIUM', 'HIGH'] : ['NORMAL', 'REVERSED'];
      st.motion[f] = opts[(opts.indexOf(st.motion[f]) + 1) % opts.length]; store.set('motion', st.motion);
    }
    else if (k.startsWith('tile:')) { st.picking = k.slice(5); show('apps'); return; }
    else if (k === 'ret') { st.returnAfter = !st.returnAfter; store.set('returnAfter', st.returnAfter); }
    else if (k === 'access') { if (N) N.openMediaAccess(); }
    else if (k === 'stock') { if (N) N.openSettings(); }
    else if (k === 'diag') { show('diag'); return; }
    renderSetup();
  });

  /* ---------- night mode ---------- */
  function isNight() {
    return L.isNightAt(st.night, new Date().getHours());
  }
  function applyNight() {
    document.body.classList.toggle('night', isNight());
    if (window.VitzScene) VitzScene.setNight(isNight());
    updateStatus();
  }

  /* ---------- themes ---------- */
  const BOX = { x0: 70, y0: 404, x1: 1210, y1: 650 }; // the snow globe's front opening: the lower DIN half
  const dolphin = () => st.theme === 'DOLPHIN';
  function applyTheme() {
    document.body.classList.toggle('dolphin', dolphin());
    if (dolphin()) VitzScene.start($('#scene'), BOX, $('#scene3d'), $('#sceneFront')); else VitzScene.stop();
    if (N && N.motion) N.motion(dolphin());
    remeasure();
  }
  window.onMotion = (side, fwd) => {
    const m = L.applyMotionPrefs(side, fwd, st.motion);
    st.motionLive = { side: m[0], fwd: m[1], at: Date.now() };
    if (dolphin()) VitzScene.motion(m[0], m[1]);
  };
  // tap the empty box to shake the globe by hand, handy when parked
  $('#home').addEventListener('click', (e) => { if (dolphin() && !e.target.closest('.tile') && e.clientY / ($('#stage').getBoundingClientRect().height / 720) > 380) VitzScene.shake(); });
  if (!N) { // browser preview: arrow keys stand in for turning, braking and accelerating
    const keys = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 3], ArrowDown: [0, -4] };
    addEventListener('keydown', (e) => { const m = keys[e.key]; if (m) window.onMotion(m[0], m[1]); });
  }

  /* ---------- toast ---------- */
  let toastT;
  window.toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = 'none'; }, 1600); };

  /* ---------- boot splash ---------- */
  function boot() {
    const b = $('#boot');
    $('#stage').classList.add('booting');
    $('#bootLogo').src = isNight() ? 'vitz_logo_night.png' : 'vitz_logo_day.png';
    if (dolphin()) setTimeout(() => VitzScene.shake(), 300); // the dolphins swirl up, then settle into the empty box
    $('#bootImg').src = isNight() ? 'boot_night.png' : 'boot_day.png';
    const bar = $('#bootBar'); bar.innerHTML = '<i></i>'.repeat(12);
    let n = 0;
    const iv = setInterval(() => {
      n++; [...bar.children].forEach((c, i) => c.classList.toggle('lit', i < n));
      if (n >= 12) { clearInterval(iv); setTimeout(() => { b.classList.add('gone'); $('#stage').classList.remove('booting'); remeasure(); }, dolphin() ? 900 : 250); }
    }, 140);
  }

  /* ---------- progress bar ---------- */
  const seg = $('#nowBar'); seg.innerHTML = '<i></i>'.repeat(48);
  const segs = [...seg.children];

  /* ---------- main loop ---------- */
  let t = 0, lastSec = -1, odd = false;
  const remeasure = () => tickers.forEach((k) => { k.w = 0; });
  addEventListener('resize', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  function frame() {
    t += 0.05;
    if (!reduce) tickers.forEach((k) => {
      if (k.el.offsetParent === null) return;
      if (!k.w) k.w = k.span.scrollWidth / (k.reps || 2);
      const w = k.w;
      if (!w) return;
      k.x -= k.speed;
      if (k.x <= -w) k.x += w;
      if (k.x > 0) k.x -= w;
      k.span.style.transform = 'translateX(' + k.x.toFixed(1) + 'px)';
    });
    // spectrum: live data from the unit, or a calm idle wave when there is none
    let lev = st.spec;
    if (Date.now() - st.specAt > 500) {
      lev = []; const amp = st.media.playing ? 7 : 2;
      for (let i = 0; i < 24; i++) lev.push(1 + Math.abs(Math.sin(t + i * 0.45) * Math.cos(t * 0.37 + i * 0.2)) * amp);
    }
    // grids repaint at ~30 fps; the tickers above stay at full frame rate so text scrolls smoothly
    odd = !odd;
    if (odd && st.screen === 'now') paintGrid(nowGrid, lev, 10, true, false);
    if (odd && st.screen === 'viz') paintGrid(vizGrid, lev, 16, st.vizMode === 'PEAK', st.vizMode === 'MIRROR');
    // progress
    if (st.screen === 'now') {
      const m = st.media; const pos = m.position + (m.playing ? Date.now() - st.mediaAt : 0);
      const p = m.duration > 0 ? Math.min(1, pos / m.duration) : 0;
      const on = Math.round(p * segs.length);
      segs.forEach((s, i) => { const v = i < on; if (s._on !== v) { s._on = v; s.classList.toggle('lit', v); } });
      $('#tPos').textContent = fmt(pos); $('#tDur').textContent = fmt(m.duration);
    }
    const sec = new Date().getSeconds();
    if (sec !== lastSec) {
      lastSec = sec;
      if (sec === 0) { applyNight(); }
      if (st.screen === 'viz') $('#vizClock').textContent = clock();
      if (st.screen === 'diag') renderDiag();
    }
    requestAnimationFrame(frame);
  }

  window.onResumeApp = () => {
    applyNight(); loadApps();
    if (N && N.motion) N.motion(dolphin());
    if (st.screen === 'setup') renderSetup();
    if (N && N.analyzer) N.analyzer(st.screen === 'now' || st.screen === 'viz');
  };
  $('#homeBtn').addEventListener('click', () => window.goBack());

  /* ---------- start ---------- */
  loadApps();
  applyTheme();
  applyNight();
  boot();
  if (!N) { // browser preview: fake a playing track
    window.onMedia({ title: 'Night Drive', artist: 'Vitz Demo Tape', album: 'Side A', duration: 238000, position: 61000, playing: true, source: 'com.demo.btmusic' });
  } else {
    if (N.refresh) N.refresh();
    if (!N.hasMediaAccess()) setTimeout(() => toast('ALLOW TRACK INFO IN SETUP'), 3000);
  }
  updateStatus();
  frame();
})();
