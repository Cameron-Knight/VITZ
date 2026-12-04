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

  const api = { levelToDb, presetName, fmtTime, guessTiles, isNightAt, webviewVersion };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VitzLogic = api;
})(this);
