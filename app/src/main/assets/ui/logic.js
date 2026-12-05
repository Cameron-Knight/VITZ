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

  /** Per-unit motion settings from Setup: reverse turns or braking, and how strong the effects are. */
  const STRENGTH = { LOW: 0.5, MEDIUM: 1, HIGH: 1.5 };
  function applyMotionPrefs(ax, af, prefs) {
    const k = STRENGTH[prefs.strength] || 1;
    return [ax * k * (prefs.turn === 'REVERSED' ? -1 : 1), af * k * (prefs.brake === 'REVERSED' ? -1 : 1)];
  }

  /** Low-pass filter so one noisy sensor sample doesn't jerk the scene. */
  function smoothMotion(prev, raw, dt) { return prev + (raw - prev) * (1 - Math.exp(-dt * 8)); }

  /* ---------- Y2K OEL deck ---------- */

  /** Which frame of a pre-rendered spin to show at time t. */
  function spinFrame(t, frames, period) {
    const f = Math.floor(((t % period) + period) % period / period * frames);
    return Math.min(frames - 1, f);
  }

  // seven-segment bars as abcdefg, a = top, g = middle
  const SEG = { '0': 0x7e, '1': 0x30, '2': 0x6d, '3': 0x79, '4': 0x33, '5': 0x5b, '6': 0x5f, '7': 0x70, '8': 0x7f, '9': 0x7b, '-': 0x01, ' ': 0 };
  function segments(ch) { return SEG[ch] || 0; }

  /** 12-hour clock like a car stereo: no leading zero, space-padded. */
  function clock12(h, m) {
    const hh = h % 12 || 12;
    return { text: (hh < 10 ? ' ' : '') + hh + ':' + String(m).padStart(2, '0'), pm: h >= 12 };
  }

  /**
   * One OEL dot: snap its brightness to the panel's steps, keeping its hue.
   * t is the ordered-dither threshold for this dot (0..1). Inks are authored at full brightness.
   */
  function oelQuantize(r, g, b, t, levels) {
    const m = Math.max(r, g, b);
    if (m <= 0) return [0, 0, 0];
    const q = Math.min(levels, Math.max(0, Math.floor(m / 255 * levels + t)));
    const k = (q / levels * 255) / m;
    return [Math.round(r * k), Math.round(g * k), Math.round(b * k)];
  }

  /** Bass-hit detector: a beat is bass well above its recent average, at most every 0.25 s. */
  function beatStep(s, bass, dt) {
    const avg = s.avg + (bass - s.avg) * Math.min(1, dt * 2.5);
    const cool = Math.max(0, s.cool - dt);
    const beat = cool === 0 && bass > s.avg * 1.6 + 1.5;
    return { avg, cool: beat ? 0.25 : cool, beat };
  }

  function nextOf(list, cur) { const i = list.indexOf(cur); return list[(i + 1) % list.length]; }

  function pageOf(items, page, per) {
    const pages = Math.max(1, Math.ceil(items.length / per)), p = Math.min(pages - 1, Math.max(0, page));
    return { items: items.slice(p * per, p * per + per), pages, page: p };
  }

  /** What the deck shows as the source and the scrolling line.
      m: media from the bridge (active = Android says music is playing even without a session),
      tiles: the BT/AUX/Phone apps, last: the source the driver last picked ('bt'|'aux'|'phone'|''). */
  const SRC_NAME = { bt: 'BT AUDIO', aux: 'AUX', phone: 'PHONE' };
  function nowPlaying(m, tiles, last, apps) {
    let kind = '', src = '';
    for (const k of ['bt', 'aux', 'phone']) if (m.source && tiles[k] && tiles[k].pkg === m.source) kind = k;
    if (!kind && m.source && /bluetooth|\.bt|btmusic|a2dp|avrcp/i.test(m.source)) kind = 'bt';
    // AUX has no session to read, so it wins whenever it was picked and nothing else is actively playing
    if (last === 'aux' && !m.playing) kind = 'aux';
    if (!kind && m.source) {
      const a = (apps || []).find((x) => x.pkg === m.source);
      kind = 'app'; src = (a ? a.label : m.source.split('.').pop()).toUpperCase().slice(0, 10);
    }
    if (!kind && m.active) kind = last || 'bt';
    if (!kind) return { kind: 'none', src: 'NO SOURCE', text: 'NO TRACK  /  PLAY MUSIC FROM YOUR PHONE OR TAP SRC' };
    src = src || SRC_NAME[kind];
    if (kind === 'aux') return { kind, src, text: 'AUX IN CONNECTED  /  PLAYING FROM THE AUX JACK' };
    if (m.title) return { kind, src, text: m.title + (m.artist ? '  /  ' + m.artist : '') };
    return { kind, src, text: src + '  /  ' + (m.playing || m.active ? 'NOW PLAYING' : 'PAUSED') };
  }

  const api = { nowPlaying, spinFrame, segments, clock12, oelQuantize, beatStep, nextOf, pageOf, applyMotionPrefs, smoothMotion, boxMargins, levelToDb, presetName, fmtTime, guessTiles, isNightAt, webviewVersion, stirStep, project };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VitzLogic = api;
})(this);
