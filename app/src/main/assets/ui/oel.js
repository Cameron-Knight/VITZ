/* Vitz deck: a Y2K OEL car-stereo display on a touchscreen.
   Everything is drawn into one 320x180 grid of dots, snapped to the panel's brightness steps,
   then shown 4x with gaps between the dots. Buttons are real DOM elements laid over the drawn keys. */
(function () {
  'use strict';
  const L = window.VitzLogic;
  const N = window.Vitz && window.Vitz.isNative ? window.Vitz : null;
  const $ = (s) => document.querySelector(s);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('vitz.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('vitz.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- panel ---------- */
  const DW = 320, DH = 180, DOT = 4, LEVELS = 5;
  const TEAL = '#58ffed', GREEN = '#8cff5a', ORANGE = '#ff7a3c';
  const view = $('#oel'), vctx = view.getContext('2d');
  const comp = document.createElement('canvas'); comp.width = DW; comp.height = DH;
  const c = comp.getContext('2d');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  let brightness = 1;

  function present() {
    const img = c.getImageData(0, 0, DW, DH), d = img.data;
    for (let y = 0, i = 0; y < DH; y++) {
      const row = (y & 3) << 2;
      for (let x = 0; x < DW; x++, i += 4) {
        let r = d[i] * brightness, g = d[i + 1] * brightness, b = d[i + 2] * brightness;
        const m = r > g ? (r > b ? r : b) : (g > b ? g : b);
        if (m < 3) { d[i] = d[i + 1] = d[i + 2] = 0; continue; }
        const q = Math.min(LEVELS, Math.floor(m / 255 * LEVELS + BAYER[row + (x & 3)]));
        const k = (q / LEVELS * 255) / m;
        d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k;
      }
    }
    vctx.putImageData(img, 0, 0);
  }

  function fit() {
    const s = Math.min(innerWidth / 1280, innerHeight / 720);
    $('#stage').style.transform = 'scale(' + s + ')';
  }
  addEventListener('resize', fit); fit();

  /* ---------- drawing kit ---------- */
  const FONT_S = '8px PS2P', FONT_J = '16px DotG', FONT_J12 = '12px DotG';
  function text(str, x, y, col, font, align) {
    c.font = font || FONT_S; c.fillStyle = col || TEAL; c.textBaseline = 'top'; c.textAlign = align || 'left';
    c.fillText(str, Math.round(x), Math.round(y));
  }
  // slanted chrome-style logotype, like the deck's "CompactDisc" lettering
  function logo(str, x, y, col, size) {
    c.save(); c.translate(Math.round(x), Math.round(y)); c.transform(1, 0, -0.28, 1, 0, 0);
    c.font = (size || 16) + 'px PS2P'; c.textBaseline = 'top'; c.textAlign = 'left'; c.fillStyle = col || TEAL;
    c.fillText(str, 0, 0); c.fillText(str, 1, 0);
    c.restore();
  }
  function box(x, y, w, h, col, fill) {
    if (fill) { c.fillStyle = col; c.fillRect(x, y, w, h); return; }
    c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function chip(str, x, y, col, inverted) {
    c.font = FONT_S; const w = Math.ceil(c.measureText(str).width) + 5;
    if (inverted) { box(x, y, w, 11, col, true); text(str, x + 3, y + 2, '#000'); }
    else { box(x, y, w, 11, col); text(str, x + 3, y + 2, col); }
    return w;
  }
  // seven-segment digits, authored: bars a..g on a slanted cell
  function seg(str, x, y, h, col) {
    const w = Math.round(h * 0.56), t = Math.max(2, Math.round(h / 8)), slant = h * 0.12;
    let cx = x;
    for (const ch of str) {
      if (ch === ':') { c.fillStyle = col; c.fillRect(cx + 1, y + h * 0.28, t, t); c.fillRect(cx, y + h * 0.66, t, t); cx += t + 3; continue; }
      const m = L.segments(ch), hh = h / 2;
      const bars = [[t, 0, w - 2 * t, t, 1], [w - t, t, t, hh - t, 0], [w - t, hh, t, hh - t, 0], [t, h - t, w - 2 * t, t, 1], [0, hh, t, hh - t, 0], [0, t, t, hh - t, 0], [t, hh - t / 2, w - 2 * t, t, 1]];
      bars.forEach((b, i) => {
        const on = m & (1 << (6 - i));
        c.fillStyle = on ? col : 'rgba(88,255,237,0.07)';
        const sk = slant * (1 - (b[1] + b[3] / 2) / h);
        c.fillRect(Math.round(cx + b[0] + sk), Math.round(y + b[1]), b[2], b[3]);
      });
      cx += w + 3;
    }
    return cx - x;
  }
  function poly(pts, col) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = col; c.fill(); }
  function alpha(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

  /* ---------- assets ---------- */
  const img = (src) => { const i = new Image(); i.src = src; return i; };
  const IM = window.VITZ_IMG || {};
  const SPIN = img(IM.spin), BOOTCAR = img(IM.boot), LOGO = img(IM.logo);
  const FW = 160, FH = 64;
  function carFrame(sheet, i, x, y, scale, a) {
    if (!sheet.complete || !sheet.naturalWidth) return;
    c.globalAlpha = a === undefined ? 1 : a;
    c.drawImage(sheet, (i % 8) * FW, Math.floor(i / 8) * FH, FW, FH, x, y, FW * scale, FH * scale);
    c.globalAlpha = 1;
  }

  /* ---------- state ---------- */
  const st = {
    screen: 'boot', media: { title: '', artist: '', album: '', duration: 0, position: 0, playing: false, source: '' }, mediaAt: Date.now(),
    spec: new Array(24).fill(0), specAt: 0, beat: { avg: 0, cool: 0, beat: false }, pulse: 0, level: 0,
    bgv: store.get('bgv', 'VITZ'), tiles: store.get('tiles', {}), returnAfter: store.get('returnAfter', true),
    night: store.get('night', 'AUTO'), apps: [], appPage: 0, picking: null, pressed: null,
    eq: store.get('eq', null), lastSrc: store.get('lastSrc', ''), vol: [0, 15], toast: '', toastAt: 0, wipe: 0
  };
  const BGVS = ['VITZ', 'JETS', 'DOLPHIN', 'TUNNEL', 'VU', 'SPECTRUM'];
  const PRESETS = {
    FLAT: [7, 7, 7, 7, 7, 7, 7, 7, 7, 7], ROCK: [11, 10, 8, 6, 6, 7, 8, 10, 11, 11], POP: [6, 7, 9, 10, 10, 9, 8, 7, 7, 6],
    JAZZ: [9, 8, 7, 8, 6, 6, 7, 8, 9, 9], BASS: [13, 12, 11, 9, 7, 7, 7, 7, 7, 6], VOCAL: [5, 6, 7, 9, 11, 11, 10, 8, 7, 6]
  };
  if (!st.eq) st.eq = PRESETS.ROCK.slice();
  const BAND_LB = ['31', '63', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
  const toast = (m) => { st.toast = m; st.toastAt = Date.now(); };
  const isNight = () => L.isNightAt(st.night, new Date().getHours());

  /* ---------- bridge ---------- */
  window.onMedia = (m) => {
    st.media = m; st.mediaAt = Date.now();
    // a phone or player that starts playing becomes the remembered source, which also ends AUX mode
    const n = L.nowPlaying(m, st.tiles, '', st.apps);
    if (m.playing && (n.kind === 'bt' || n.kind === 'phone') && st.lastSrc !== n.kind) { st.lastSrc = n.kind; store.set('lastSrc', n.kind); }
  };
  window.onSpectrum = (a) => { st.spec = a; st.specAt = Date.now(); };
  window.onMotion = () => {};
  function loadApps() {
    if (N) { try { st.apps = JSON.parse(N.apps()); } catch (e) { st.apps = []; } }
    else st.apps = ['BT Music', 'AUX In', 'Bluetooth Phone', 'Maps', 'Music', 'Radio', 'Settings', 'Video', 'File Manager', 'Browser', 'Gallery', 'Clock', 'Calculator', 'Weather'].map((l, i) => ({ label: l, pkg: 'demo.' + i, cls: '' }));
    st.tiles = L.guessTiles(st.apps, st.tiles); store.set('tiles', st.tiles);
  }
  function launch(t, ret) {
    if (!t) { toast('PICK AN APP IN SETUP'); go('setup'); return; }
    if (N) N.launch(t.pkg, t.cls || '', ret && st.returnAfter ? 1800 : 0); else toast('OPEN ' + t.label.toUpperCase());
  }
  function media(cmd) {
    if (N) N.media(cmd);
    else if (cmd === 'toggle') { st.media.playing = !st.media.playing; st.mediaAt = Date.now(); }
  }
  function applyEq() { store.set('eq', st.eq); if (N) N.setEq(JSON.stringify(st.eq.map(L.levelToDb))); }
  const presetName = () => L.presetName(st.eq, PRESETS);
  const now = () => L.nowPlaying(st.media, st.tiles, st.lastSrc, st.apps);
  const sourceName = () => now().src;
  const isPlaying = () => !!(st.media.playing || st.media.active);

  /* ---------- scenes (background visuals in the top window, 320x100) ---------- */
  const WIN = { x: 0, y: 0, w: 320, h: 100 };
  function sceneVitz(t) {
    // showroom: a spotlight from above onto a glossy floor, the car turning on it, its reflection below
    const hz = 74, cx = 160;
    const beam = c.createLinearGradient(0, 0, 0, hz);
    beam.addColorStop(0, alpha(TEAL, 0.02)); beam.addColorStop(1, alpha(TEAL, 0.16 + st.pulse * 0.08));
    poly([cx - 26, 0, cx + 26, 0, cx + 110, hz, cx - 110, hz], beam);
    const pool = c.createRadialGradient(cx, hz + 6, 4, cx, hz + 6, 120);
    pool.addColorStop(0, alpha(TEAL, 0.42)); pool.addColorStop(0.5, alpha(TEAL, 0.12)); pool.addColorStop(1, alpha(TEAL, 0));
    c.save(); c.translate(cx, hz + 6); c.scale(1, 0.16); c.translate(-cx, -(hz + 6));
    c.fillStyle = pool; c.beginPath(); c.arc(cx, hz + 6, 120, 0, Math.PI * 2); c.fill(); c.restore();
    const f = L.spinFrame(t, 48, 11), bounce = st.pulse * 2;
    c.save(); c.beginPath(); c.rect(0, hz + 4, 320, 30); c.clip(); c.translate(0, 2 * (hz + 4)); c.scale(1, -1);
    carFrame(SPIN, f, 80, hz + 4 - FH, 1, 0.18); c.restore();
    carFrame(SPIN, f, 80, hz + 4 - FH - bounce, 1);
  }

  // terrain for the jet flyover: fractal heightmap, rendered column by column (voxel-space)
  const TS = 256, HM = new Float32Array(TS * TS), SH = new Float32Array(TS * TS);
  (function buildTerrain() {
    const rnd = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      let h = 0, a = 1, f = 1 / 64;
      for (let o = 0; o < 5; o++) {
        const X = x * f, Y = y * f, xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi;
        const m = (v) => v & (Math.round(TS * f) - 1 || 0);
        const n = (i, j) => rnd(m(xi + i), m(yi + j));
        const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
        h += a * (n(0, 0) * (1 - sx) * (1 - sy) + n(1, 0) * sx * (1 - sy) + n(0, 1) * (1 - sx) * sy + n(1, 1) * sx * sy);
        a *= 0.5; f *= 2;
      }
      HM[y * TS + x] = Math.pow(h / 1.9, 2.2) * 120;
    }
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const d = HM[y * TS + ((x + 1) & 255)] - HM[y * TS + ((x - 1) & 255)];
      SH[y * TS + x] = Math.max(0.12, Math.min(1, 0.55 - d * 0.06));
    }
  })();
  const terr = document.createElement('canvas'); terr.width = 320; terr.height = 100; const tctx = terr.getContext('2d');
  const terrImg = tctx.createImageData(320, 100), ybuf = new Int16Array(320);
  function sceneJets(t) {
    const d = terrImg.data; d.fill(0);
    const camx = 128 + Math.sin(t * 0.21) * 40, camy = t * 26, camh = 150 + Math.sin(t * 0.5) * 8, horizon = 26, far = 150;
    const heading = Math.sin(t * 0.21) * 0.35, sn = Math.sin(heading), cs = Math.cos(heading);
    ybuf.fill(100);
    for (let z = 3, dz = 1; z < far; z += dz, dz += 0.04) {
      const plx = -cs * z - sn * z, ply = sn * z - cs * z, prx = cs * z - sn * z, pry = -sn * z - cs * z;
      const dx = (prx - plx) / 320, dy = (pry - ply) / 320;
      let px = plx + camx, py = ply - camy; const fog = 1 - z / far;
      for (let i = 0; i < 320; i++, px += dx, py += dy) {
        const idx = ((py & 255) * TS) + (px & 255), h = HM[idx] || 0;
        const ys = Math.max(0, ((camh - h) / z * 34 + horizon) | 0);
        if (ys < ybuf[i]) {
          const v = SH[idx] * fog;
          for (let y = ys; y < ybuf[i]; y++) { const o = (y * 320 + i) * 4; d[o] = 88 * v; d[o + 1] = 255 * v; d[o + 2] = 237 * v; d[o + 3] = 255; }
          ybuf[i] = ys;
        }
      }
    }
    tctx.putImageData(terrImg, 0, 0);
    // speed streaks in the sky
    c.fillStyle = alpha(TEAL, 0.45);
    for (let k = 0; k < 14; k++) { const y = 3 + ((k * 37) % 22), len = 20 + (k * 13) % 50, x = 320 - ((t * (120 + k * 9) + k * 61) % 380); c.fillRect(x, y, len, 1); }
    const roll = Math.sin(t * 0.21) * -0.18;
    c.save(); c.translate(160, 50); c.rotate(roll); c.drawImage(terr, -170, -55, 340, 110); c.restore();
    // three jets in formation, seen from behind, banking with the turn
    const jets = [[160, 40, 1], [138, 46, 0.78], [182, 46, 0.78]];
    jets.forEach(([x, y, s], k) => {
      c.save(); c.translate(x + Math.sin(t * 1.3 + k) * 2, y + Math.sin(t * 1.7 + k * 2) * 1.5); c.rotate(roll * 1.6); c.scale(s, s);
      poly([-14, 2, -2, -1, 2, -1, 14, 2, 2, 3, -2, 3], TEAL);          // wings
      poly([-5, -1, 0, -5, 5, -1, 0, 1], TEAL);                         // fuselage and canopy
      poly([-6, -2, -4, -8, -2, -2], alpha(TEAL, 0.7)); poly([6, -2, 4, -8, 2, -2], alpha(TEAL, 0.7)); // twin tails
      c.fillStyle = '#000'; c.fillRect(-1, -4, 2, 2);
      const burn = 0.5 + st.pulse * 0.5 + (Math.sin(t * 40 + k) > 0 ? 0.2 : 0);
      c.fillStyle = alpha(ORANGE, Math.min(1, burn)); c.fillRect(-2, 2, 4, 2 + Math.round(st.pulse * 3));
      c.restore();
    });
  }

  // dolphins underwater: light from above, dark wreckage, 3D dolphins (WebGL) gliding through the beams
  const dgl = (function () {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 100;
    let gl; try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: false }) || cv.getContext('experimental-webgl'); } catch (e) {}
    const m = window.VITZ_DOLPHIN; if (!gl || !m) return null;
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec3 aP;attribute vec3 aN;attribute float aO;attribute float aE;uniform mat3 uR;uniform vec3 uC;uniform float uS;varying vec3 vN;varying float vO;varying float vE;void main(){vec3 q=uR*aP;vN=uR*aN;vO=aO;vE=aE;vec2 s=uC.xy+vec2(q.x,-q.y)*uS;vec2 cl=s/vec2(320.0,100.0)*2.0-1.0;gl_Position=vec4(cl.x,-cl.y,uC.z-q.z*0.05,1.0);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform float uF;varying vec3 vN;varying float vO;varying float vE;void main(){vec3 n=normalize(vN);if(n.z<0.0)n=-n;float l=max(dot(n,normalize(vec3(-0.2,0.9,0.4))),0.0);float sp=pow(max(dot(n,normalize(vec3(-0.1,0.95,1.2))),0.0),30.0);float v=(0.25+0.85*l)*(0.75+0.25*vO)+sp*0.6;if(vE>0.5)v=0.05;v*=uF;gl_FragColor=vec4(vec3(0.345,1.0,0.93)*v,1.0);}'));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null; gl.useProgram(p);
    const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, dec(m.verts, Float32Array), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, dec(m.indices, Uint16Array), gl.STATIC_DRAW);
    [['aP', 3, 0], ['aN', 3, 12], ['aO', 1, 24], ['aE', 1, 28]].forEach(([n, s, o]) => { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 32, o); });
    const U = {}; ['uR', 'uC', 'uS', 'uF'].forEach((n) => { U[n] = gl.getUniformLocation(p, n); });
    gl.enable(gl.DEPTH_TEST);
    const rot = (yaw, pitch, roll) => {
      const a = Math.cos(yaw), b = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      const Rz = [cp, sp, 0, -sp, cp, 0, 0, 0, 1], Ry = [a, 0, -b, 0, 1, 0, b, 0, a], Rx = [1, 0, 0, 0, cr, sr, 0, -sr, cr];
      const mul = (x, y) => { const o = []; for (let col = 0; col < 3; col++) for (let r = 0; r < 3; r++) o[col * 3 + r] = x[r] * y[col * 3] + x[3 + r] * y[col * 3 + 1] + x[6 + r] * y[col * 3 + 2]; return o; };
      return mul(Rz, mul(Ry, Rx));
    };
    return {
      cv,
      draw(list) {
        gl.viewport(0, 0, 320, 100); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        list.forEach((d) => {
          gl.uniformMatrix3fv(U.uR, false, rot(d.yaw, d.pitch, d.roll)); gl.uniform3f(U.uC, d.x, d.y, 0.2 + d.z * 0.7);
          gl.uniform1f(U.uS, d.size); gl.uniform1f(U.uF, d.fade); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        });
      }
    };
  })();
  const WRECK = [
    [0, 100, 0, 18, 14, 10, 22, 100], [26, 100, 30, 30, 36, 28, 40, 100], [8, 34, 60, 46, 60, 52, 8, 42],
    [320, 100, 320, 12, 300, 6, 292, 100], [280, 100, 276, 40, 270, 38, 262, 100], [312, 30, 250, 52, 250, 58, 312, 38]
  ];
  function sceneDolphin(t) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, alpha(TEAL, 0.55)); g.addColorStop(0.35, alpha(TEAL, 0.16)); g.addColorStop(1, alpha(TEAL, 0.03));
    c.fillStyle = g; c.fillRect(0, 0, 320, 100);
    for (let x = 0; x < 320; x += 2) { const y = 3 + Math.sin(x * 0.09 + t * 2) * 1.5 + Math.sin(x * 0.23 - t * 3); c.fillStyle = alpha(TEAL, 0.9); c.fillRect(x, y, 2, 1); }
    for (let k = 0; k < 5; k++) {
      const x = 40 + k * 62 + Math.sin(t * 0.4 + k) * 10, w = 10 + (k % 3) * 6;
      poly([x, 0, x + w, 0, x + w * 2.6 + 30, 100, x + 30, 100], alpha(TEAL, 0.12 + 0.05 * Math.sin(t * 0.9 + k * 2)));
    }
    // three dolphins on slow loops at different depths; one sometimes sweeps past close and huge
    const list = [];
    for (let k = 0; k < 3; k++) {
      // staggered loops so a dolphin is always crossing; nose follows the swim curve
      const per = 12, ph = ((t + k * per / 3) % per) / per, dir = k === 1 ? 1 : -1;
      const z = [0.6, 0.3, 0.85][k], size = [62, 88, 44][k];
      const x = dir > 0 ? -60 + ph * 440 : 380 - ph * 440, y = [48, 58, 34][k] + Math.sin(t * 1.1 + k) * 9;
      const climb = -Math.cos(t * 1.1 + k) * 0.12; // follows the swim curve: nose up while rising
      // the model is posed mid-leap (tail curled down), so tip the nose down a little to swim level
      const pitch = -0.25 + climb + Math.sin(t * 3 + k) * 0.04;
      list.push({ x, y, z, size, yaw: dir > 0 ? 0 : Math.PI, pitch: dir > 0 ? pitch : -pitch, roll: Math.sin(t * 0.7 + k) * 0.25, fade: 1 - z * 0.5 });
    }
    list.sort((a, b) => b.z - a.z);
    if (dgl) { dgl.draw(list); c.drawImage(dgl.cv, 0, 0); }
    WRECK.forEach((p, i) => { const px = Math.sin(t * 0.3) * (i < 3 ? 3 : -3); c.save(); c.translate(px, 0); poly(p, '#000'); c.restore(); });
    c.fillStyle = alpha(TEAL, 0.8);
    for (let k = 0; k < 18; k++) { const bx = (k * 53 + Math.sin(t * 2 + k) * 3) % 320, by = 100 - ((t * (8 + (k % 5) * 3) + k * 17) % 100); c.fillRect(bx | 0, by | 0, 1, 1); }
  }
  function sceneTunnel(t) {
    const speed = 1.2 + st.pulse * 2.5; st.tz = (st.tz || 0) + speed / 30;
    const cx = 160 + Math.sin(t * 0.7) * 22, cy = 50 + Math.cos(t * 0.5) * 10, rings = [];
    for (let i = 0; i < 16; i++) {
      const z = i + 1 - (st.tz % 1), r = 220 / z, rot = z * 0.18 + t * 0.35, pts = [];
      for (let k = 0; k < 6; k++) { const a = rot + k * Math.PI / 3; pts.push([cx + Math.cos(a) * r * 1.6, cy + Math.sin(a) * r]); }
      rings.push({ z, pts });
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const a = Math.min(1, 1.6 / rings[i].z) * (0.5 + st.pulse * 0.5);
      c.strokeStyle = alpha(TEAL, a); c.lineWidth = 1; c.beginPath();
      rings[i].pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.stroke();
      if (i > 0) rings[i].pts.forEach((p, k) => { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(rings[i - 1].pts[k][0], rings[i - 1].pts[k][1]); c.stroke(); });
    }
  }
  const vu = [{ a: 0, v: 0 }, { a: 0, v: 0 }];
  function sceneVu(t) {
    const lv = levels(), L0 = (lv[1] + lv[2] + lv[3] + lv[4]) / 40, R0 = (lv[8] + lv[10] + lv[12] + lv[14]) / 40;
    [L0, R0].forEach((lvl, k) => {
      const m = vu[k]; m.v += ((lvl * 1.1) - m.v) * (lvl > m.v ? 0.5 : 0.12); // VU ballistics: quick up, slow fall
      const x0 = 8 + k * 156, w = 148, px = x0 + w / 2, py = 94;
      c.save(); c.translate(px, 0); c.transform(1, 0, k ? 0.08 : -0.08, 1, 0, 0); c.translate(-px, 0);
      box(x0, 6, w, 88, alpha(TEAL, 0.9)); c.fillStyle = alpha(TEAL, 0.1); c.fillRect(x0 + 1, 7, w - 2, 86);
      for (let i = 0; i <= 20; i++) {
        const a = -0.95 + i * 0.095, red = i > 14, r1 = 70, r2 = i % 5 ? 66 : 62;
        c.strokeStyle = red ? ORANGE : TEAL; c.beginPath(); c.moveTo(px + Math.sin(a) * r1, py - Math.cos(a) * r1); c.lineTo(px + Math.sin(a) * r2, py - Math.cos(a) * r2); c.stroke();
      }
      c.strokeStyle = alpha(TEAL, 0.6); c.beginPath(); c.arc(px, py, 70, -Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95 * 0.53); c.stroke();
      c.strokeStyle = ORANGE; c.beginPath(); c.arc(px, py, 70, -Math.PI / 2 + 0.95 * 0.47, -Math.PI / 2 + 0.95); c.stroke();
      text('VU', px, 40, TEAL, FONT_S, 'center'); text(k ? 'R' : 'L', x0 + 6, 82, TEAL);
      const na = -0.95 + Math.min(1.05, m.v) * 1.8;
      c.strokeStyle = TEAL; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.sin(na) * 66, py - Math.cos(na) * 66); c.stroke(); c.lineWidth = 1;
      c.fillStyle = m.v > 0.85 ? ORANGE : alpha(ORANGE, 0.15); c.fillRect(x0 + w - 14, 12, 6, 4);
      c.restore();
    });
  }
  const peaks = new Array(32).fill(0);
  function sceneSpectrum() {
    const lv = levels();
    for (let i = 0; i < 32; i++) {
      const v = lv[Math.floor(i * 24 / 32)] / 10, n = Math.round(v * 22); peaks[i] = Math.max(n, peaks[i] - 0.3);
      for (let j = 0; j < n; j++) { c.fillStyle = j > 17 ? ORANGE : GREEN; c.fillRect(6 + i * 9.6, 94 - j * 4, 8, 3); }
      c.fillStyle = TEAL; c.fillRect(6 + i * 9.6, 94 - Math.ceil(peaks[i]) * 4, 8, 2);
    }
  }
  const SCENES = { VITZ: sceneVitz, JETS: sceneJets, DOLPHIN: sceneDolphin, TUNNEL: sceneTunnel, VU: sceneVu, SPECTRUM: sceneSpectrum };

  function levels() {
    if (Date.now() - st.specAt < 500) return st.spec;
    const t = performance.now() / 1000, out = [], amp = isPlaying() ? 7 : 2;
    for (let i = 0; i < 24; i++) out.push(1 + Math.abs(Math.sin(t * 2 + i * 0.45) * Math.cos(t * 0.7 + i * 0.2)) * amp);
    return out;
  }

  /* ---------- icons, authored on the dot grid ---------- */
  const ICON = {
    prev(x, y, col) { poly([x + 12, y, x + 12, y + 12, x + 4, y + 6], col); poly([x + 20, y, x + 20, y + 12, x + 12, y + 6], col); c.fillStyle = col; c.fillRect(x + 1, y, 2, 12); },
    next(x, y, col) { poly([x, y, x, y + 12, x + 8, y + 6], col); poly([x + 8, y, x + 8, y + 12, x + 16, y + 6], col); c.fillStyle = col; c.fillRect(x + 17, y, 2, 12); },
    play(x, y, col) { poly([x + 4, y, x + 4, y + 12, x + 14, y + 6], col); },
    pause(x, y, col) { c.fillStyle = col; c.fillRect(x + 3, y, 4, 12); c.fillRect(x + 11, y, 4, 12); },
    speaker(x, y, col) { c.fillStyle = col; c.fillRect(x, y + 3, 3, 4); poly([x + 3, y + 3, x + 7, y, x + 7, y + 10, x + 3, y + 7], col); c.fillRect(x + 9, y + 2, 1, 6); c.fillRect(x + 11, y + 1, 1, 8); },
    bt(x, y, col, s) { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -6); c.lineTo(5, 5); c.lineTo(0, 10); c.lineTo(0, -10); c.lineTo(5, -5); c.lineTo(-5, 6); c.stroke(); c.restore(); },
    aux(x, y, col, s) { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.fillRect(-2, -12, 4, 10); c.fillRect(-1, -14, 2, 2); c.fillRect(-4, -2, 8, 3); c.fillRect(-3, 1, 6, 10); c.fillStyle = '#000'; c.fillRect(-3, -6, 6, 1); c.restore(); },
    phone(x, y, col, s) { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.5); c.fillStyle = col; c.fillRect(-10, -4, 6, 8); c.fillRect(4, -4, 6, 8); c.fillRect(-8, -6, 16, 4); c.restore(); }
  };

  /* ---------- keys: drawn on the panel, with a real button laid over each ---------- */
  const keyLayer = $('#keys');
  let keyList = [];
  function setKeys(list) {
    keyList = list;
    keyLayer.innerHTML = '';
    list.forEach((k) => {
      const b = document.createElement('button');
      b.className = 'key'; b.setAttribute('aria-label', k.aria || k.label || k.id);
      b.style.cssText = 'left:' + k.x * DOT + 'px;top:' + k.y * DOT + 'px;width:' + k.w * DOT + 'px;height:' + k.h * DOT + 'px';
      b.addEventListener('pointerdown', () => { st.pressed = k.id; });
      b.addEventListener('pointerup', () => { st.pressed = null; });
      b.addEventListener('pointerleave', () => { if (st.pressed === k.id) st.pressed = null; });
      b.addEventListener('click', () => { if (k.go) k.go(); });
      keyLayer.appendChild(b);
    });
  }
  function drawKey(k) {
    const on = st.pressed === k.id || k.lit;
    if (k.plain) { if (on) { c.fillStyle = alpha(TEAL, 0.25); c.fillRect(k.x, k.y, k.w, k.h); } return; }
    box(k.x, k.y, k.w, k.h, on ? TEAL : alpha(TEAL, 0.85), on);
    const col = on ? '#000' : TEAL, cx = k.x + k.w / 2, cy = k.y + k.h / 2;
    if (k.icon) ICON[k.icon](cx - 10, cy - 6, col);
    else text(k.label, cx, cy - 4, col, FONT_S, 'center');
  }
  const KEY_Y = 150, KEY_H = 28;
  function keyRow(defs) {
    const gap = 3, w = (320 - 4 - gap * (defs.length - 1)) / defs.length;
    return defs.map((d, i) => Object.assign({ x: Math.round(2 + i * (w + gap)), y: KEY_Y, w: Math.round(w), h: KEY_H }, d));
  }

  /* ---------- screens ---------- */
  const BACK = { id: 'back', label: 'BACK', aria: 'Back', go: () => window.goBack() };
  const SCREENS = {};

  SCREENS.home = {
    keys() {
      return keyRow([
        { id: 'src', label: 'SRC', aria: 'Choose source', go: () => go('source') },
        { id: 'prev', icon: 'prev', aria: 'Previous track', go: () => media('prev') },
        { id: 'play', icon: isPlaying() ? 'pause' : 'play', aria: 'Play or pause', go: () => media('toggle') },
        { id: 'next', icon: 'next', aria: 'Next track', go: () => media('next') },
        { id: 'bgv', label: 'BGV', aria: 'Change background visual', go: () => { st.bgv = L.nextOf(BGVS, st.bgv); store.set('bgv', st.bgv); st.wipe = 1; toast('BGV ' + st.bgv); } },
        { id: 'eq', label: 'EQ', aria: 'Equalizer', go: () => go('eq') },
        { id: 'menu', label: 'MENU', aria: 'Menu', go: () => go('menu') }
      ]).concat([{ id: 'win', plain: true, x: 0, y: 0, w: 320, h: 100, aria: 'Change background visual', go: () => { st.bgv = L.nextOf(BGVS, st.bgv); store.set('bgv', st.bgv); st.wipe = 1; } }]);
    },
    draw(t) {
      c.save(); c.beginPath(); c.rect(0, 0, 320, 100); c.clip();
      SCENES[st.bgv](t);
      if (st.wipe > 0) { const y = (1 - st.wipe) * 100; c.fillStyle = '#000'; c.fillRect(0, y, 320, 100 - y); c.fillStyle = TEAL; c.fillRect(0, y, 320, 1); st.wipe = Math.max(0, st.wipe - 0.06); }
      c.restore();
      // source logotype and track/time over the scene, each on a dark backing so it stays readable
      const src = sourceName();
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(0, 0, 142, 24); c.fillRect(224, 0, 96, 22);
      logo(src.length > 8 ? src.slice(0, 8) : src, 6, 4, TEAL, 16);
      const m = st.media, pos = m.position + (m.playing ? Date.now() - st.mediaAt : 0), s = Math.max(0, Math.floor(pos / 1000));
      if (now().kind !== 'aux') { // the AUX jack has no play time to show
        seg(String(Math.min(99, Math.floor(s / 60))).padStart(2, '0'), 230, 3, 14, TEAL); text('min', 254, 10, TEAL);
        seg(String(s % 60).padStart(2, '0'), 282, 3, 14, TEAL); text('s', 306, 10, TEAL);
      }
      if (now().kind === 'none') chip('DEMO', 280, 86, ORANGE, true);
      // title band
      chip('TITLE', 2, 105, TEAL, true);
      box(50, 101, 268, 18, TEAL);
      c.save(); c.beginPath(); c.rect(52, 102, 264, 16); c.clip();
      const title = now().text;
      // always scrolls, like the deck's ticker: short titles loop with a gap the width of the box
      c.font = FONT_J; const tw = Math.max(c.measureText(title).width + 60, 264);
      const off = (t * 30) % tw;
      text(title, 54 - off, 102, TEAL, FONT_J); text(title, 54 - off + tw, 102, TEAL, FONT_J);
      c.restore();
      // lower band: spectrum, tags, clock, volume
      const lv = levels();
      for (let i = 0; i < 16; i++) { const n = Math.round(lv[Math.floor(i * 1.5)] / 10 * 7); for (let j = 0; j < 7; j++) { c.fillStyle = j < n ? GREEN : alpha(GREEN, 0.08); c.fillRect(3 + i * 6, 143 - j * 3.3, 5, 2); } }
      let tx = 102;
      tx += chip('EQ ' + presetName(), tx, 123, ORANGE) + 3; chip(isNight() ? 'NIGHT' : 'DAY', tx, 123, TEAL);
      chip('BGV ' + st.bgv, 102, 136, TEAL);
      const d = new Date(), ck = L.clock12(d.getHours(), d.getMinutes());
      seg(ck.text, 212, 123, 18, TEAL); text(ck.pm ? 'PM' : 'AM', 212, 143, TEAL);
      if (N && N.hasMediaAccess && !N.hasMediaAccess()) text('NO INFO', 236, 143, ORANGE);
      text('VOL', 282, 123, TEAL); ICON.speaker(306, 122, ORANGE); seg(String(Math.min(99, st.vol[0])).padStart(2, '0'), 284, 133, 12, TEAL);
    }
  };

  SCREENS.source = {
    keys() {
      const tile = (id, x, label) => ({ id, x, y: 30, w: 100, h: 110, plain: true, aria: 'Open ' + label, go: () => { if (st.tiles[id]) { st.lastSrc = id; store.set('lastSrc', id); } launch(st.tiles[id], id !== 'phone'); } });
      return [tile('bt', 6, 'Bluetooth audio'), tile('aux', 110, 'AUX'), tile('phone', 214, 'Phone')].concat(keyRow([BACK]));
    },
    draw(t) {
      logo('SOURCE', 6, 6, TEAL, 16); text('ソースを選択します', 316, 8, GREEN, FONT_J12, 'right');
      const cur = sourceName();
      [['bt', 6, 'BT AUDIO', 'ブルートゥース', 'BT AUDIO'], ['aux', 110, 'AUX', '外部入力', 'AUX'], ['phone', 214, 'PHONE', '電話', 'PHONE']].forEach(([id, x, lab, jp, nm]) => {
        const lit = cur === nm, pr = st.pressed === id;
        box(x, 30, 100, 110, pr ? TEAL : alpha(TEAL, lit ? 1 : 0.7), pr);
        if (lit && !pr) { c.fillStyle = alpha(TEAL, 0.12); c.fillRect(x + 1, 31, 98, 108); }
        const col = pr ? '#000' : TEAL, cx = x + 50;
        ICON[id === 'bt' ? 'bt' : id](cx, 68 + Math.sin(t * 2 + x) * 1.5, col, 2);
        logo(lab, cx - lab.length * 5.4, 104, col, 8 * 1.25);
        text(jp, cx, 120, pr ? '#000' : GREEN, FONT_J12, 'center');
        text(st.tiles[id] ? 'READY' : 'NOT SET', cx, 34, pr ? '#000' : (st.tiles[id] ? alpha(TEAL, 0.7) : ORANGE), FONT_S, 'center');
      });
    }
  };

  SCREENS.eq = {
    keys() {
      const chips = Object.keys(PRESETS).map((p, i) => ({ id: 'p' + p, x: 6 + i * 52, y: 22, w: 49, h: 18, plain: true, aria: p + ' preset', go: () => { st.eq = PRESETS[p].slice(); applyEq(); } }));
      return chips.concat(keyRow([BACK, { id: 'flat', label: 'FLAT', aria: 'Reset to flat', go: () => { st.eq = PRESETS.FLAT.slice(); applyEq(); } }]));
    },
    draw() {
      logo('EQUALIZER', 6, 4, TEAL, 12); text(N ? N.eqMode() : 'PREVIEW', 316, 6, alpha(TEAL, 0.8), FONT_S, 'right');
      const pn = presetName();
      Object.keys(PRESETS).forEach((p, i) => { const on = pn === p || st.pressed === 'p' + p; box(6 + i * 52, 22, 49, 18, TEAL, on); text(p, 30 + i * 52, 27, on ? '#000' : TEAL, FONT_S, 'center'); });
      for (let b = 0; b < 10; b++) {
        const x = 10 + b * 31;
        for (let j = 0; j < 13; j++) { const lit = j < st.eq[b]; c.fillStyle = lit ? (j > 9 ? ORANGE : GREEN) : alpha(GREEN, 0.08); c.fillRect(x, 130 - j * 7, 22, 5); }
        c.fillStyle = alpha(TEAL, 0.6); c.fillRect(x - 2, 130 - 6 * 7 + 2, 26, 1);
        text(BAND_LB[b], x + 11, 138, TEAL, FONT_S, 'center');
      }
      text(st.eqRead || 'DRAG A BAND', 316, 46, alpha(TEAL, 0.8), FONT_S, 'right');
    }
  };
  // drag on the bands sets each band's level
  const eqPad = $('#eqpad');
  function eqAt(e) {
    const r = eqPad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = (e.clientY - r.top) / r.height * 100 + 46;
    const b = Math.max(0, Math.min(9, Math.floor((x - 6) / 31))), lv = Math.max(1, Math.min(13, Math.round((134 - y) / 7)));
    if (st.eq[b] !== lv) { st.eq[b] = lv; applyEq(); }
    const db = L.levelToDb(lv); st.eqRead = BAND_LB[b] + 'Hz ' + (db > 0 ? '+' : '') + db + 'dB';
  }
  let eqDrag = false;
  eqPad.addEventListener('pointerdown', (e) => { eqDrag = true; eqPad.setPointerCapture(e.pointerId); eqAt(e); });
  eqPad.addEventListener('pointermove', (e) => { if (eqDrag) eqAt(e); });
  eqPad.addEventListener('pointerup', () => { eqDrag = false; });

  const MENU = [
    ['SOURCE', 'ソース', 'Choose BT audio, AUX or phone', () => go('source')],
    ['EQUALIZER', 'イコライザー', 'Shape the sound', () => go('eq')],
    ['BGV MODE', '背景映像', 'Change the background visual', () => { st.bgv = L.nextOf(BGVS, st.bgv); store.set('bgv', st.bgv); toast('BGV ' + st.bgv); }],
    ['APPS', 'アプリ', 'Open any installed app', () => { st.picking = null; st.appPage = 0; go('apps'); }],
    ['SETUP', '設定', 'Source apps, night mode', () => go('setup')],
    ['DIAGNOSTICS', '診断', 'What works on this unit', () => go('diag')]
  ];
  SCREENS.menu = {
    keys() {
      return MENU.map((m, i) => ({ id: 'm' + i, x: 6 + (i % 2) * 156, y: 22 + Math.floor(i / 2) * 38, w: 152, h: 34, plain: true, aria: m[0], go: m[3] })).concat(keyRow([BACK]));
    },
    draw() {
      logo('FUNCTION', 6, 4, TEAL, 12);
      MENU.forEach((m, i) => {
        const x = 6 + (i % 2) * 156, y = 22 + Math.floor(i / 2) * 38, on = st.pressed === 'm' + i;
        box(x, y, 152, 34, TEAL, on); const col = on ? '#000' : TEAL;
        logo(m[0] === 'BGV MODE' ? 'BGV ' + st.bgv : m[0], x + 8, y + 6, col, 10);
        text(m[1], x + 8, y + 19, on ? '#000' : GREEN, FONT_J12);
      });
      const pi = keyList.findIndex((k) => k.id === st.pressed);
      text(pi >= 0 && pi < MENU.length ? MENU[pi][2].toUpperCase() : '機能を選択します  SELECT A FUNCTION', 6, 138, GREEN, pi >= 0 && pi < MENU.length ? FONT_S : FONT_J12);
    }
  };

  const PER = 10;
  SCREENS.apps = {
    keys() {
      const pg = L.pageOf(st.apps, st.appPage, PER);
      const rows = pg.items.map((a, i) => ({ id: 'a' + i, x: 6 + (i % 2) * 156, y: 20 + Math.floor(i / 2) * 25, w: 152, h: 23, plain: true, aria: a.label, go: () => pickApp(a) }));
      return rows.concat(keyRow([BACK,
        { id: 'up', label: 'PAGE UP', aria: 'Previous page', go: () => { st.appPage = Math.max(0, st.appPage - 1); refreshKeys(); } },
        { id: 'dn', label: 'PAGE DN', aria: 'Next page', go: () => { st.appPage = Math.min(pg.pages - 1, st.appPage + 1); refreshKeys(); } }]));
    },
    draw() {
      const pg = L.pageOf(st.apps, st.appPage, PER);
      logo(st.picking ? 'PICK ' + st.picking.toUpperCase() : 'APPS', 6, 4, TEAL, 12);
      text((pg.page + 1) + '/' + pg.pages, 316, 6, TEAL, FONT_S, 'right');
      pg.items.forEach((a, i) => {
        const x = 6 + (i % 2) * 156, y = 20 + Math.floor(i / 2) * 25, on = st.pressed === 'a' + i;
        box(x, y, 152, 23, alpha(TEAL, on ? 1 : 0.5), on);
        c.save(); c.beginPath(); c.rect(x + 2, y, 148, 23); c.clip(); text(a.label, x + 6, y + 5, on ? '#000' : TEAL, FONT_J12); c.restore();
      });
    }
  };
  function pickApp(a) {
    if (st.picking) { st.tiles[st.picking] = { pkg: a.pkg, cls: a.cls, label: a.label }; store.set('tiles', st.tiles); st.picking = null; toast('SAVED'); go('setup'); }
    else launch(a, false);
  }

  function setupRows() {
    const name = (k) => (st.tiles[k] ? st.tiles[k].label.toUpperCase() : 'NOT SET');
    return [
      ['BT AUDIO APP', name('bt'), () => { st.picking = 'bt'; st.appPage = 0; go('apps'); }],
      ['AUX APP', name('aux'), () => { st.picking = 'aux'; st.appPage = 0; go('apps'); }],
      ['PHONE APP', name('phone'), () => { st.picking = 'phone'; st.appPage = 0; go('apps'); }],
      ['NIGHT DIMMING', st.night, () => { st.night = L.nextOf(['AUTO', 'ON', 'OFF'], st.night); store.set('night', st.night); }],
      ['RETURN AFTER SWITCH', st.returnAfter ? 'ON' : 'OFF', () => { st.returnAfter = !st.returnAfter; store.set('returnAfter', st.returnAfter); }],
      ['TRACK INFO ACCESS', N ? (N.hasMediaAccess() ? 'ON' : 'TAP TO ALLOW') : 'PREVIEW', () => { if (N) N.openMediaAccess(); }],
      ['STOCK SETTINGS', 'OPEN', () => { if (N) N.openSettings(); }],
      ['DIAGNOSTICS', 'OPEN', () => go('diag')]
    ];
  }
  SCREENS.setup = {
    keys() { return setupRows().map((r, i) => ({ id: 's' + i, x: 6 + (i % 2) * 156, y: 20 + Math.floor(i / 2) * 32, w: 152, h: 29, plain: true, aria: r[0], go: () => { r[2](); refreshKeys(); } })).concat(keyRow([BACK])); },
    draw() {
      logo('SETUP', 6, 4, TEAL, 12); text('設定', 316, 4, GREEN, FONT_J12, 'right');
      setupRows().forEach((r, i) => {
        const x = 6 + (i % 2) * 156, y = 20 + Math.floor(i / 2) * 32, on = st.pressed === 's' + i, bad = /NOT SET|TAP TO/.test(r[1]);
        box(x, y, 152, 29, alpha(TEAL, on ? 1 : 0.6), on);
        text(r[0], x + 6, y + 5, on ? '#000' : alpha(TEAL, 0.85));
        c.save(); c.beginPath(); c.rect(x + 2, y, 148, 29); c.clip(); text(r[1], x + 6, y + 16, on ? '#000' : (bad ? ORANGE : TEAL)); c.restore();
      });
    }
  };

  SCREENS.diag = {
    keys() { return keyRow([BACK]); },
    draw() {
      logo('DIAGNOSTICS', 6, 4, TEAL, 12);
      let d = { status: {}, events: [] };
      if (N && N.diag) { try { d = JSON.parse(N.diag()); } catch (e) {} } else d.status = { eq: 'PREVIEW', analyzer: 'PREVIEW' };
      d.status.webview = 'CHROME ' + (L.webviewVersion(navigator.userAgent) || '?');
      d.status.dolphins = dgl ? '3D' : 'OFF (NO WEBGL)';
      d.status.credit = 'DOLPHIN: MMSMAR CC BY 4.0';
      const keys = Object.keys(d.status);
      keys.slice(0, 8).forEach((k, i) => {
        const x = 6, y = 20 + i * 10, v = String(d.status[k]).toUpperCase(), bad = /NONE|ERROR|DENIED|CAN'T|^OFF|^NO$/.test(v);
        c.save(); c.beginPath(); c.rect(x, y, 308, 10); c.clip();
        text(k.toUpperCase().replace(/_/g, ' ').slice(0, 10), x, y, alpha(TEAL, 0.7)); text(v, x + 90, y, bad ? ORANGE : TEAL); c.restore();
      });
      d.events.slice(-3).reverse().forEach((e, i) => {
        const line = (e.t / 1000).toFixed(0) + 's ' + e.event.toUpperCase() + ' ' + Object.keys(e).filter((k) => k !== 't' && k !== 'event').map((k) => e[k]).join(' ');
        c.save(); c.beginPath(); c.rect(6, 104 + i * 13, 308, 12); c.clip(); text(line, 6, 105 + i * 13, GREEN); c.restore();
      });
    }
  };

  /* ---------- boot: black, the Vitz arrives, WELCOME TO, the logo resolves ---------- */
  const BOOT_LEN = 5.2;
  const dissolve = Array.from({ length: 400 }, () => Math.random());
  SCREENS.boot = {
    keys() { return [{ id: 'skip', plain: true, x: 0, y: 0, w: 320, h: 180, aria: 'Skip intro', go: endBoot }]; },
    draw(t) {
      const bt = t - st.bootAt;
      if (bt < 0.5) { const y = bt / 0.5 * 180; c.fillStyle = alpha(TEAL, 0.6); c.fillRect(0, y, 320, 1); return; }
      // the car drives in from the right, turning to face you
      const p = Math.min(1, (bt - 0.5) / 1.9), e = 1 - Math.pow(1 - p, 3);
      const frame = Math.min(23, Math.floor(e * 23.99)), sc = 0.55 + e * 0.45;
      const x = 330 - e * 300, y = 92 - FH * sc;
      for (let k = 0; k < 10; k++) { const sy = y + 18 + k * 4, len = (1 - e) * 120; c.fillStyle = alpha(TEAL, 0.35); c.fillRect(x + FW * sc - 10 + k * 3, sy, len, 1); }
      carFrame(BOOTCAR, frame, x, y, sc);
      c.fillStyle = alpha(TEAL, 0.4); c.fillRect(0, 94, 320, 1);
      // WELCOME TO types on, then the Vitz logo resolves dot by dot
      const typed = Math.max(0, Math.min(10, Math.floor((bt - 2.3) * 14)));
      if (typed > 0) text('WELCOME TO', 238, 22, TEAL, FONT_S, 'center') || 0;
      if (typed > 0 && typed < 10) { c.fillStyle = '#000'; c.font = FONT_S; const full = c.measureText('WELCOME TO').width; c.fillRect(238 - full / 2 + full * typed / 10, 22, full, 9); }
      const lp = Math.max(0, Math.min(1, (bt - 2.9) / 0.9));
      if (lp > 0 && LOGO.complete && LOGO.naturalWidth) {
        const lw = 150, lh = lw * LOGO.naturalHeight / LOGO.naturalWidth, lx = 163, ly = 34;
        c.drawImage(LOGO, lx, ly, lw, lh);
        if (lp < 1) { c.fillStyle = '#000'; for (let i = 0; i < 400; i++) if (dissolve[i] > lp) c.fillRect(lx + (i % 25) * 6, ly + Math.floor(i / 25) * 6, 6, 6); }
      }
      if (bt > 3.9) { const s = (bt - 3.9) * 2; c.fillStyle = alpha(TEAL, Math.max(0, 0.5 - s * 0.4)); c.fillRect(0, 100 + ((bt * 90) % 70), 320, 1); }
      if (bt > BOOT_LEN) endBoot();
    }
  };
  function endBoot() { if (st.screen === 'boot') { st.wipe = 1; go('home'); } }

  /* ---------- navigation ---------- */
  const BACK_TO = { source: 'home', eq: 'home', menu: 'home', apps: 'menu', setup: 'menu', diag: 'menu' };
  function refreshKeys() { setKeys(SCREENS[st.screen].keys()); }
  function go(id) {
    st.screen = id; st.pressed = null;
    if (id === 'boot') st.bootAt = performance.now() / 1000;
    $('#eqpad').style.display = id === 'eq' ? 'block' : 'none';
    if (N && N.analyzer) N.analyzer(id === 'home' || id === 'eq');
    refreshKeys();
  }
  window.goBack = () => { if (st.picking && st.screen === 'apps') { st.picking = null; go('setup'); return; } go(BACK_TO[st.screen] || 'home'); };
  window.goHome = () => { st.picking = null; go('home'); };
  window.onResumeApp = () => { loadApps(); if (N && N.analyzer) N.analyzer(st.screen === 'home' || st.screen === 'eq'); };

  /* ---------- main loop ---------- */
  let last = performance.now(), skip = false, lastKeys = '';
  function frame(now) {
    requestAnimationFrame(frame);
    skip = !skip; if (skip) return; // 30 fps keeps the head unit cool
    const t = now / 1000, dt = Math.min(0.1, (now - last) / 1000); last = now;
    const lv = levels(); st.beat = L.beatStep(st.beat, (lv[0] + lv[1] + lv[2]) / 3, dt);
    st.pulse = st.beat.beat ? 1 : st.pulse * 0.85;
    brightness = isNight() ? 0.62 : 1;
    c.fillStyle = '#000'; c.fillRect(0, 0, DW, DH);
    SCREENS[st.screen].draw(t, dt);
    if (st.screen !== 'boot') SCREENS[st.screen].keys && keyList.filter((k) => !k.plain || k.id === 'win').forEach((k) => { if (!k.plain) drawKey(k); });
    if (st.toast && Date.now() - st.toastAt < 1500) { c.font = FONT_S; const w = c.measureText(st.toast).width + 12; box(160 - w / 2, 84, w, 13, TEAL, true); text(st.toast, 160, 87, '#000', FONT_S, 'center'); }
    present();
    // the play key's icon follows the player; rebuild keys only when their labels change
    const sig = st.screen + (isPlaying() ? 1 : 0) + st.appPage + (st.picking || '');
    if (sig !== lastKeys) { lastKeys = sig; refreshKeys(); }
  }

  /* ---------- start ---------- */
  setInterval(() => { if (N && N.volume) { try { st.vol = JSON.parse(N.volume()); } catch (e) {} } }, 1000);
  loadApps(); applyEq();
  if (N && N.motion) N.motion(false);
  if (!N) window.onMedia({ title: 'Night Drive', artist: 'Vitz Demo Tape', album: 'Side A', duration: 238000, position: 61000, playing: true, source: 'demo.0' });
  else if (N.refresh) N.refresh();
  window.__vitz = { st, go, dgl };
  Promise.all([document.fonts ? document.fonts.load(FONT_S) : 0, document.fonts ? document.fonts.load(FONT_J) : 0]).catch(() => {}).then(() => {
    go('boot'); requestAnimationFrame(frame);
  });
})();
