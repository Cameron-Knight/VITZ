/* Dolphin snow globe: an empty white box that fills with toy dolphins and glitter when the car moves. */
(function (root) {
  'use strict';
  const L = root.VitzLogic;

  const PAL = {
    // matched to the dark teal display: same backlight, the box a few shades lighter so it reads as a recess
    day: { facade: '#0f3d3e', back: '#1f5d5e', floor: '#164d4e', ceil: '#1a5455', left: '#175051', right: '#1b5657', lip: '#246667', edge: 'rgba(127,240,224,0.16)', shade: '0,0,0', seam: '#7ff0e0' },
    night: { facade: '#082829', back: '#134142', floor: '#0e3637', ceil: '#103b3c', left: '#0f3839', right: '#113d3e', lip: '#184949', edge: 'rgba(94,216,201,0.13)', shade: '0,0,0', seam: '#5ed8c9' }
  };
  // aqua, teal and white plastic toys so they sit with the teal display
  const TOYS = [
    { c: '#a4f4e8', d: '#4fc2b2' }, { c: '#f4fffd', d: '#a9d8d2' }, { c: '#72d9d3', d: '#2f9c98' },
    { c: '#c2f6ee', d: '#72c9bd' }, { c: '#5ccac6', d: '#25817f' }, { c: '#dafcf7', d: '#86d1c8' }
  ];

  let cv, ctx, W, H, box, k = 1.8, night = false, running = false, raf = 0;
  let stir = 0, ax = 0, af = 0, motionAt = 0, cam = { x: 0, y: 0 };
  let toys = [], glitter = [], last = 0, frameSkip = false, gl3d = null, scale = 1;
  let sx = 0, sf = 0; // smoothed motion actually used by the physics
  let fcv = null, fctx = null; // front layer, above the 3D dolphins: the sign and near glitter

  /* ---------- the plastic WELCOME TO Vitz sign standing at the front of the box ---------- */
  const SIGN = { u: 0.5, z: 0.08, depth: 0.07, width: 0.44 };
  let sign = { a: 0, va: 0, h: 0, vh: 0 }, signArt = {};
  const signLogo = new Image();
  signLogo.src = 'vitz_logo_day.png'; // only its shape is used; colors come from the plastic below
  if (root.document && document.fonts && document.fonts.ready) document.fonts.ready.then(() => { signArt = {}; });

  function layer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function buildSign(dark) {
    if (!signLogo.complete || !signLogo.naturalWidth) return null;
    const w = 720, lw = w * 0.84, lh = Math.round(lw * signLogo.naturalHeight / signLogo.naturalWidth), th = 52, h = th + 10 + lh + 10;
    const mask = layer(w, h), m = mask.getContext('2d');
    m.fillStyle = '#000'; m.textAlign = 'center'; m.textBaseline = 'top';
    m.font = '44px PS2P, monospace'; m.fillText('WELCOME TO', w / 2, 4);
    m.drawImage(signLogo, (w - lw) / 2, th + 10, lw, lh);
    const shaped = (paint) => { const c = layer(w, h), x = c.getContext('2d'); paint(x); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0); return c; };
    // glossy black plastic letters, like the black WELCOME TO Vitz on the original box
    const col = dark ? { top: '#2a2d2e', mid: '#070808', side: '#000000', sideDark: '#000000' }
                     : { top: '#3a3e40', mid: '#0b0c0d', side: '#020202', sideDark: '#000000' };
    const face = shaped((x) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col.top); g.addColorStop(0.6, col.mid); g.addColorStop(1, col.mid); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    const fx = face.getContext('2d');
    fx.globalCompositeOperation = 'source-atop';
    // bevel: the mask minus a shifted copy leaves a rim; light on the top-left edges, shade on the bottom-right
    const rim = (dx, dy, color) => { const r = layer(w, h), x = r.getContext('2d'); x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, dx, dy); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, w, h); return r; };
    fx.drawImage(rim(5, 6, 'rgba(255,255,255,0.55)'), 0, 0);
    fx.drawImage(rim(-6, -7, 'rgba(0,0,0,0.6)'), 0, 0);
    // one diagonal gloss streak, the way light catches molded plastic
    const sg = fx.createLinearGradient(0, 0, w, h * 1.4);
    sg.addColorStop(0.26, 'rgba(255,255,255,0)'); sg.addColorStop(0.33, 'rgba(255,255,255,0.32)'); sg.addColorStop(0.4, 'rgba(255,255,255,0)');
    fx.fillStyle = sg; fx.fillRect(0, 0, w, h);
    const side = shaped((x) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col.side); g.addColorStop(1, col.sideDark); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    return { face, side, w, h };
  }
  function signGeom(P, aspect) {
    const base = P(SIGN.u, 1, SIGN.z), backBase = P(SIGN.u, 1, SIGN.z + SIGN.depth);
    // as wide as SIGN.width allows, but never taller than 70% of the box, so WELCOME TO stays inside
    const wf = Math.min((box.x1 - box.x0) * SIGN.width, (box.y1 - box.y0) * 0.7 / (aspect || 0.55)) * base.s;
    return { base, backBase, wf };
  }
  function drawSignShadow(P) {
    const art = signArt[night ? 'n' : 'd'];
    const g = signGeom(P, art ? art.h / art.w : 0), lift = Math.min(1, sign.h * 4);
    ctx.save(); ctx.globalAlpha = 0.4 * (1 - lift * 0.6);
    const rx = g.wf * 0.56 * (1 - lift * 0.15), ry = rx * 0.07;
    ctx.translate(g.base.x, g.base.y - 2); ctx.scale(1, ry / rx);
    const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    sh.addColorStop(0, 'rgba(0,0,0,1)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawSign(P) {
    const key = night ? 'n' : 'd';
    const art = signArt[key] || (signArt[key] = buildSign(night));
    if (!art) return;
    const g = signGeom(P, art.h / art.w), hf = g.wf * art.h / art.w, lift = sign.h * hf;
    // extrude: stack the side color from the back face forward, then the glossy face on top
    const N = 16;
    for (let i = N; i >= 0; i--) {
      const t = i / N;
      const x = g.base.x + (g.backBase.x - g.base.x) * t, y = g.base.y + (g.backBase.y - g.base.y) * t - lift;
      const k = (g.base.s + (g.backBase.s - g.base.s) * t) / g.base.s, w = g.wf * k, h = hf * k;
      fctx.save(); fctx.translate(x, y); fctx.rotate(sign.a);
      fctx.drawImage(i === 0 ? art.face : art.side, -w / 2, -h, w, h);
      fctx.restore();
    }
  }

  const rnd = (a, b) => a + Math.random() * (b - a);

  function reset() {
    toys = TOYS.map((t, i) => ({
      u: 0.14 + i * 0.145, v: 1.05, z: [0.2, 0.7, 0.45, 0.85, 0.3, 0.6][i], vu: 0, vv: 0, vz: 0,
      hu: 0.14 + i * 0.145, hv: [0.38, 0.55, 0.3, 0.5, 0.62, 0.42][i], hz: [0.2, 0.7, 0.45, 0.85, 0.3, 0.6][i],
      a: 0, va: 0, size: rnd(250, 300) * scale, flip: i % 2 ? 1 : -1, face: i % 2 ? 1 : -1, col: t, phase: rnd(0, 6.28),
      // each toy reacts a little differently, so they spread out instead of moving as one clump
      mass: [0.7, 1.25, 0.9, 1.4, 0.8, 1.1][i]
    }));
    toys.forEach((t) => { t.m = L.boxMargins(t.size, box); t.hu = Math.min(1 - t.m.u, Math.max(t.m.u, t.hu)); t.u = t.hu; });
    glitter = [];
    for (let i = 0; i < 140; i++) glitter.push({ u: rnd(0.02, 0.98), v: rnd(0.96, 1), z: rnd(0, 1), vu: 0, vv: 0, vz: 0, r: rnd(1.2, 3.2), tw: rnd(0, 6.28), hue: rnd(165, 195) });
  }

  /* ---------- physics ---------- */
  function step(dt) {
    // fresh motion fades out if the source stops sending
    if (Date.now() - motionAt > 600) { ax *= 0.9; af *= 0.9; }
    sx = L.smoothMotion(sx, ax, dt); sf = L.smoothMotion(sf, af, dt);
    const ax_ = sx, af_ = sf;
    stir = L.stirStep(stir, ax_, af_, dt);
    sign = L.rockStep(sign, ax_, af_, dt);
    const s = Math.min(1, stir);
    // the camera leans with the turn so the box feels deep
    cam.x += ((-ax_ * 9) - cam.x) * Math.min(1, dt * 2.5);
    cam.y += ((af_ * 5) - cam.y) * Math.min(1, dt * 2.5);

    const swirl = Math.sign(ax_ || 1) * s;
    // how hard the car is moving right now, 0..1; strong moves overpower the toys' pull back to their spots
    const jolt = Math.min(1, Math.hypot(ax_, af_) / 5);
    function move(p, buoy, drag, inertia) {
      const du = p.u - 0.5, dv = p.v - 0.5, mass = p.mass || 1;
      // inertia: things in the globe lag behind the car; plus a slow swirl like a shaken snow globe.
      // Braking (forward accel < 0) throws them toward the back wall, accelerating pulls them to the front glass.
      p.vu += (-ax_ * inertia * mass + (-dv) * swirl * 0.6) * dt;
      p.vz += (-af_ * inertia * mass * 2.6) * dt;
      p.vv += (du * swirl * 0.6) * dt;
      // stirred: float toward the middle; calm: sink to the floor
      const hv = p.hv !== undefined ? p.hv : 0.45;
      p.vv += (s > 0.05 ? (hv - p.v) * buoy * s : 0) * dt + (1 - s) * 0.35 * dt;
      if (p.hu !== undefined && s > 0.05) { const home = s * (1 - 0.8 * jolt); p.vu += (p.hu - p.u) * 1.6 * home * dt; p.vz += (p.hz - p.z) * 1.0 * home * dt; }
      const f = Math.pow(drag, dt);
      p.vu *= f; p.vv *= f; p.vz *= f;
      p.u += p.vu * dt; p.v += p.vv * dt; p.z += p.vz * dt;
      // walls: toys stop with their body (not just their center) inside the box, and bounce a little
      const mu = p.m ? p.m.u : 0.02, mv = p.m ? p.m.v : 0.02;
      if (p.u < mu) { p.u = mu; p.vu = Math.abs(p.vu) * 0.45; }
      if (p.u > 1 - mu) { p.u = 1 - mu; p.vu = -Math.abs(p.vu) * 0.45; }
      // toys stay behind the sign; glitter can drift in front of it
      const zMin = p.m ? SIGN.z + SIGN.depth + 0.06 : 0.02;
      if (p.z < zMin) { p.z = zMin; p.vz = Math.abs(p.vz) * 0.45; }
      if (p.z > 0.96) { p.z = 0.96; p.vz = -Math.abs(p.vz) * 0.45; }
      if (p.v < mv) { p.v = mv; p.vv = Math.abs(p.vv) * 0.4; }
      const floor = p.m ? 1 - mv : 1.0;
      if (p.v > floor) { p.v = floor; p.vv = 0; }
    }
    toys.forEach((t) => {
      move(t, 2.2, 0.35, 0.06);
      // toys stay mostly level: nose tips toward where they're drifting, then rights itself
      const want = Math.max(-0.45, Math.min(0.45, -t.vv * 1.2 * t.flip));
      t.va += ((want - t.a) * 4) * dt;
      t.va *= Math.pow(0.15, dt);
      t.a += t.va * dt;
      if (Math.abs(t.vu) > 0.05) t.face = t.vu > 0 ? 1 : -1;
      t.flip += (t.face - t.flip) * Math.min(1, dt * 3);
      t.phase += dt * (0.8 + s);
    });
    // toys bump apart instead of passing through each other
    const aspect = (box.y1 - box.y0) / (box.x1 - box.x0);
    for (let i = 0; i < toys.length; i++) for (let j = i + 1; j < toys.length; j++) {
      const a = toys[i], b = toys[j];
      const du = b.u - a.u, dv = (b.v - a.v) * aspect, dz = (b.z - a.z) * 0.9;
      const d = Math.hypot(du, dv, dz) || 0.001, r = (a.m.u + b.m.u) * 0.75;
      if (d < r) {
        const push = (r - d) * 3 * dt / d;
        a.vu -= du * push; b.vu += du * push; a.vv -= dv * push; b.vv += dv * push; a.vz -= dz * push; b.vz += dz * push;
      }
    }
    glitter.forEach((g) => { move(g, 3.5, 0.5, 0.16); g.tw += dt * 6; });
  }

  /* ---------- drawing ---------- */
  function poly(pts, fill) {
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function drawBox(p) {
    const vp = { x: (box.x0 + box.x1) / 2 + cam.x, y: box.y0 + (box.y1 - box.y0) * 0.3 + cam.y };
    const P = (u, v, z) => L.project(u, v, z, box, vp, k);
    const f00 = P(0, 0, 0), f10 = P(1, 0, 0), f11 = P(1, 1, 0), f01 = P(0, 1, 0);
    const b00 = P(0, 0, 1), b10 = P(1, 0, 1), b11 = P(1, 1, 1), b01 = P(0, 1, 1);
    ctx.fillStyle = p.facade; ctx.fillRect(0, 0, W, H);
    poly([f00, f10, b10, b00], p.ceil);
    poly([f01, f11, b11, b01], p.floor);
    poly([f00, b00, b01, f01], p.left);
    poly([f10, b10, b11, f11], p.right);
    poly([b00, b10, b11, b01], p.back);
    // soft corner shading so the white box reads as a real room
    [[b00, b10], [b10, b11], [b11, b01], [b01, b00]].forEach(([a, b]) => {
      ctx.strokeStyle = p.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    [[f00, b00], [f10, b10], [f11, b11], [f01, b01]].forEach(([a, b]) => {
      ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    const g = ctx.createLinearGradient(0, b01.y - 40, 0, b01.y + 8);
    g.addColorStop(0, 'rgba(' + p.shade + ',0)'); g.addColorStop(1, 'rgba(' + p.shade + ',0.10)');
    ctx.fillStyle = g; ctx.fillRect(b01.x, b01.y - 40, b11.x - b01.x, 48);
    return P;
  }
  function drawLip(p) {
    // the box's front edge: a thick white frame, like the billboard's
    const t = 22;
    ctx.fillStyle = p.lip;
    ctx.fillRect(box.x0 - t, box.y0 - t, box.x1 - box.x0 + 2 * t, t);
    ctx.fillRect(box.x0 - t, box.y1, box.x1 - box.x0 + 2 * t, t);
    ctx.fillRect(box.x0 - t, box.y0, t, box.y1 - box.y0);
    ctx.fillRect(box.x1, box.y0, t, box.y1 - box.y0);
    const sh = ctx.createLinearGradient(0, box.y0, 0, box.y0 + 26);
    sh.addColorStop(0, 'rgba(' + p.shade + ',0.16)'); sh.addColorStop(1, 'rgba(' + p.shade + ',0)');
    ctx.fillStyle = sh; ctx.fillRect(box.x0, box.y0, box.x1 - box.x0, 26);
    ctx.strokeStyle = p.edge; ctx.lineWidth = 2;
    ctx.strokeRect(box.x0 - t, box.y0 - t, box.x1 - box.x0 + 2 * t, box.y1 - box.y0 + 2 * t);
  }
  function dolphinPath() {
    ctx.beginPath();
    ctx.moveTo(0.52, 0.03);
    ctx.quadraticCurveTo(0.44, -0.01, 0.38, -0.02);
    ctx.bezierCurveTo(0.34, -0.11, 0.26, -0.15, 0.14, -0.15);
    ctx.bezierCurveTo(-0.04, -0.16, -0.22, -0.11, -0.38, -0.03);
    ctx.lineTo(-0.47, 0.0);
    ctx.quadraticCurveTo(-0.52, -0.08, -0.6, -0.14);
    ctx.quadraticCurveTo(-0.55, -0.02, -0.56, 0.02);
    ctx.quadraticCurveTo(-0.58, 0.1, -0.62, 0.14);
    ctx.quadraticCurveTo(-0.53, 0.09, -0.46, 0.03);
    ctx.bezierCurveTo(-0.3, 0.09, -0.06, 0.14, 0.14, 0.11);
    ctx.bezierCurveTo(0.3, 0.09, 0.42, 0.07, 0.52, 0.03);
    ctx.closePath();
  }
  function drawToy(t, P, alpha) {
    const p = P(t.u, t.v, t.z);
    const size = t.size * p.s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(t.a + Math.sin(t.phase) * 0.08);
    ctx.scale(size * t.flip, size);
    // plastic body: lighter on top, darker belly
    const g = ctx.createLinearGradient(0, -0.16, 0, 0.14);
    g.addColorStop(0, t.col.c); g.addColorStop(1, t.col.d);
    ctx.fillStyle = g;
    dolphinPath(); ctx.fill();
    // dorsal fin and flipper
    ctx.beginPath(); ctx.moveTo(-0.01, -0.15); ctx.quadraticCurveTo(-0.06, -0.24, -0.15, -0.3); ctx.quadraticCurveTo(-0.13, -0.2, -0.17, -0.13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = t.col.d;
    ctx.beginPath(); ctx.moveTo(0.12, 0.08); ctx.quadraticCurveTo(0.06, 0.2, -0.02, 0.23); ctx.quadraticCurveTo(0.0, 0.14, -0.02, 0.09); ctx.closePath(); ctx.fill();
    // glossy highlight streak along the back, like molded plastic
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.022; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.3, -0.1); ctx.quadraticCurveTo(0.1, -0.14, -0.14, -0.1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(0.4, -0.03, 0.03, 0.012, -0.3, 0, 6.283); ctx.fill();
    // eye with a tiny shine
    ctx.fillStyle = '#16212b'; ctx.beginPath(); ctx.arc(0.3, -0.045, 0.017, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.305, -0.05, 0.006, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawShadow(t, P, alpha) {
    const size = t.size * P(t.u, t.v, t.z).s;
    // every toy casts a shadow straight down on the floor: the clearest sign it's inside the box.
    // Low toys get a small dark shadow, high ones a wide faint one.
    {
      const f = P(t.u, 1, t.z), h = Math.max(0, Math.min(1, t.v));
      ctx.save(); ctx.globalAlpha = alpha * (0.12 + 0.28 * h);
      // a soft blob: radial gradient squashed onto the floor
      const rx = size * (0.5 - 0.18 * h), ry = rx * 0.16;
      ctx.translate(f.x, f.y); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }
  function drawGlitter(list, P, alpha) {
    list.forEach((g) => {
      const p = P(g.u, g.v, g.z);
      const tw = 0.55 + 0.45 * Math.sin(g.tw);
      ctx.globalAlpha = alpha * tw;
      ctx.fillStyle = g.hue > 188 ? '#ffffff' : 'hsl(' + g.hue + ',75%,' + (night ? 70 : 78) + '%)';
      const r = g.r * p.s * 1.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * 0.6, p.y); ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * 0.6, p.y); ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  function draw() {
    const p = night ? PAL.night : PAL.day;
    const P = drawBox(p);
    ctx.save();
    ctx.beginPath(); ctx.rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); ctx.clip();
    // toys fade in as the globe is stirred and fade away as they settle, leaving the empty white box
    const show = Math.min(1, stir * 1.6);
    const back = glitter.filter((g) => g.z >= 0.5), front = glitter.filter((g) => g.z < 0.5);
    drawGlitter(back, P, Math.min(1, stir * 2));
    const sorted = toys.slice().sort((a, b) => b.z - a.z);
    if (show > 0.01) sorted.forEach((t) => drawShadow(t, P, show));
    drawSignShadow(P);
    if (gl3d) gl3d.draw(sorted, P, box, show, night, p.back);
    else if (show > 0.01) sorted.forEach((t) => drawToy(t, P, show));
    ctx.restore();
    if (fctx) {
      fctx.clearRect(0, 0, W, H);
      fctx.save();
      fctx.beginPath(); fctx.rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); fctx.clip();
      drawSign(P);
      const keep = ctx; ctx = fctx; drawGlitter(front, P, Math.min(1, stir * 2)); ctx = keep;
      fctx.restore();
    }
    drawLip(p);
    // the seam between the two DIN halves, across the full width just above the box
    ctx.fillStyle = p.seam; ctx.fillRect(0, box.y0 - 22 - 18, W, 4);
  }

  function loop(ts) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    frameSkip = !frameSkip;
    if (frameSkip) return; // ~30 fps is plenty and spares the head unit's CPU
    const dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
    step(dt); draw();
  }

  root.VitzScene = {
    start(canvas, rect, canvas3d, canvasFront) {
      cv = canvas; ctx = cv.getContext('2d'); W = cv.width; H = cv.height; box = rect;
      if (canvasFront) { fcv = canvasFront; fctx = fcv.getContext('2d'); }
      scale = (box.y1 - box.y0) / 392; // toys were sized for a 392px-tall box
      if (canvas3d && !gl3d && root.VitzDolphin3D && root.VitzDolphin3D.init(canvas3d)) gl3d = root.VitzDolphin3D;
      if (!toys.length) reset();
      if (!running) { running = true; last = 0; raf = requestAnimationFrame(loop); }
    },
    stop() { running = false; cancelAnimationFrame(raf); if (gl3d) gl3d.clear(); if (fctx) fctx.clearRect(0, 0, W, H); },
    get motionNow() { return { side: sx, fwd: sf }; },
    get is3d() { return !!gl3d; },
    setNight(n) { night = n; },
    /** ax: sideways accel m/s² (right +), af: forward accel m/s² */
    motion(x, f) { ax = x; af = f; motionAt = Date.now(); },
    /** a manual shake, for tapping the box while parked */
    shake() { stir = Math.min(1.5, stir + 0.9); toys.forEach((t) => { t.vv -= rnd(0.6, 1.2); t.vu += rnd(-0.3, 0.3); t.va += rnd(-0.8, 0.8); }); glitter.forEach((g) => { g.vv -= rnd(0.5, 1.6); g.vu += rnd(-0.4, 0.4); }); },
    get stir() { return stir; }
  };
})(this);
