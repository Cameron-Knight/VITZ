/* Pure logic for the Vitz launcher, kept free of the DOM so it can be unit tested in Node. */
(function (root) {
  'use strict';

  /** EQ slider level (1..13) to decibels: level 7 is flat, each step is 2 dB. */
  function levelToDb(level) { return (level - 7) * 2; }

  /** Name of the preset these levels match, or USER if the bands were moved by hand. */
  function presetName(levels, presets) {
    const hit = Object.keys(presets).find((p) => presets[p].length === levels.length && presets[p].every((v, i) => v === levels[i]));
    return hit || 'USER';
  }

  /** Milliseconds to m:ss, never negative. */
  function fmtTime(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  // Specific names first, so "Bluetooth Phone" never lands on BT AUDIO and "蓝牙音乐" never lands on PHONE.
  const GUESS = {
    bt: [/bt ?music|bluetooth ?music|a2dp|蓝牙音乐/i, /^(bluetooth|bt|蓝牙)$/i],
    aux: [/\baux\b|line ?in|av ?in/i],
    phone: [/phone|dial|bt ?call|电话|蓝牙电话/i, /^(bluetooth|bt|蓝牙)$/i]
  };

  /** Fill in tile apps the user hasn't picked yet, from installed app labels. */
  function guessTiles(apps, current) {
    const out = Object.assign({}, current);
    Object.keys(GUESS).forEach((k) => {
      if (out[k]) return;
      for (const re of GUESS[k]) {
        const a = apps.find((x) => re.test(x.label));
        if (a) { out[k] = { pkg: a.pkg, cls: a.cls || '', label: a.label }; break; }
      }
    });
    return out;
  }

  /** Night backlight: AUTO is on from 18:00 to 06:59. */
  function isNightAt(mode, hour) {
    if (mode === 'ON') return true;
    if (mode === 'OFF') return false;
    return hour >= 18 || hour < 7;
  }

  /** Chrome major version of the WebView, 0 if unknown. */
  function webviewVersion(ua) {
    const m = /Chrome\/(\d+)/.exec(ua || '');
    return m ? +m[1] : 0;
  }

  /**
   * Snow globe stir level. ax = sideways accel (m/s², right +), af = forward accel.
   * Moves under NOISE are ignored; harder moves stir more; the globe settles at SETTLE per second.
   */
  const NOISE = 0.6, GAIN = 0.35, SETTLE = 0.12, CAP = 1.5;
  function stirStep(e, ax, af, dt) {
    const m = Math.hypot(ax, af);
    const push = m > NOISE ? (m - NOISE) * GAIN * dt : 0;
    return Math.min(CAP, Math.max(0, e + push - SETTLE * dt));
  }

  /**
   * Box space to screen. u,v in 0..1 across the opening, z 0 (front) .. 1 (back wall).
   * k sets depth: the back wall is 1/(1+k) the size of the front opening.
   */
  function project(u, v, z, box, vp, k) {
    const s = 1 / (1 + k * z);
    const fx = box.x0 + (box.x1 - box.x0) * u, fy = box.y0 + (box.y1 - box.y0) * v;
    return { x: vp.x + (fx - vp.x) * s, y: vp.y + (fy - vp.y) * s, s };
  }

  /**
   * How far (in 0..1 box units) a toy's center must stay from the walls so no part of it pokes through.
   * The dolphin model is 1 long and 0.654 tall; size and box shrink together with depth, so this holds at any z.
   */
  function boxMargins(sizePx, box) {
    const u = (sizePx * 0.5) / (box.x1 - box.x0), v = (sizePx * 0.327) / (box.y1 - box.y0);
    return { u: Math.min(0.45, u), v: Math.min(0.45, v) };
  }

  /**
   * The plastic sign standing at the front of the box: it rocks on its base in turns (a, radians,
   * negative = top tips left) and hops on a hard jolt (h, a fraction of its height). Spring and damping
   * make it wobble a few times and settle.
   */
  const ROCK_K = 60, ROCK_C = 6, ROCK_G = 0.9, ROCK_MAX = 0.14, HOP_AT = 6, HOP_G = 3;
  function rockStep(s, ax, af, dt) {
    let va = s.va + (-ROCK_K * s.a - ROCK_C * s.va - ax * ROCK_G) * dt;
    let a = s.a + va * dt;
    if (Math.abs(a) > ROCK_MAX) { a = Math.sign(a) * ROCK_MAX; va = 0; }
    let vh = s.vh, h = s.h;
    const m = Math.hypot(ax, af);
    if (h === 0 && vh === 0 && m > HOP_AT) vh = 0.15 + (m - HOP_AT) * 0.04;
    if (h > 0 || vh > 0) {
      h += vh * dt; vh -= HOP_G * dt;
      if (h <= 0 && vh < 0) { h = 0; vh = 0; }
    }
    return { a, va, h, vh };
  }

  /** Per-unit motion settings from Setup: reverse turns or braking, and how strong the effects are. */
  const STRENGTH = { LOW: 0.5, MEDIUM: 1, HIGH: 1.5 };
  function applyMotionPrefs(ax, af, prefs) {
    const k = STRENGTH[prefs.strength] || 1;
    return [ax * k * (prefs.turn === 'REVERSED' ? -1 : 1), af * k * (prefs.brake === 'REVERSED' ? -1 : 1)];
  }

  /** Low-pass filter so one noisy sensor sample doesn't jerk the scene. */
  function smoothMotion(prev, raw, dt) { return prev + (raw - prev) * (1 - Math.exp(-dt * 8)); }

  const api = { rockStep, applyMotionPrefs, smoothMotion, boxMargins, levelToDb, presetName, fmtTime, guessTiles, isNightAt, webviewVersion, stirStep, project };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VitzLogic = api;
})(this);
