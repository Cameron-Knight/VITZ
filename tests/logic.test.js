// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/src/main/assets/ui/logic.js');

test('EQ level 7 is 0 dB, each step is 2 dB', () => {
  assert.equal(L.levelToDb(7), 0);
  assert.equal(L.levelToDb(13), 12);
  assert.equal(L.levelToDb(1), -12);
});

test('presetName finds a matching preset', () => {
  const presets = { FLAT: [7, 7], ROCK: [11, 10] };
  assert.equal(L.presetName([11, 10], presets), 'ROCK');
});

test('presetName says USER when the bands were moved by hand', () => {
  const presets = { FLAT: [7, 7], ROCK: [11, 10] };
  assert.equal(L.presetName([11, 9], presets), 'USER');
});

test('fmtTime shows minutes and zero-padded seconds', () => {
  assert.equal(L.fmtTime(61000), '1:01');
  assert.equal(L.fmtTime(238000), '3:58');
});

test('fmtTime never shows a negative time', () => {
  assert.equal(L.fmtTime(-5000), '0:00');
});

test('guessTiles picks the Bluetooth music app for BT AUDIO, not the phone app', () => {
  const apps = [{ label: 'Bluetooth Phone', pkg: 'p' }, { label: 'BT Music', pkg: 'm' }];
  assert.equal(L.guessTiles(apps, {}).bt.pkg, 'm');
});

test('guessTiles does not send PHONE to a Chinese Bluetooth music app', () => {
  const apps = [{ label: '蓝牙音乐', pkg: 'm' }, { label: '电话', pkg: 'p' }];
  assert.equal(L.guessTiles(apps, {}).phone.pkg, 'p');
});

test('guessTiles keeps a tile the user already picked', () => {
  const apps = [{ label: 'BT Music', pkg: 'm' }];
  const picked = { bt: { pkg: 'mine', label: 'Mine' } };
  assert.equal(L.guessTiles(apps, picked).bt.pkg, 'mine');
});

test('guessTiles maps a single all-in-one Bluetooth app to both BT AUDIO and PHONE', () => {
  const apps = [{ label: 'Bluetooth', pkg: 'b' }];
  const t = L.guessTiles(apps, {});
  assert.equal(t.bt.pkg, 'b');
  assert.equal(t.phone.pkg, 'b');
});

test('night mode AUTO is on from 18:00 until 06:59', () => {
  assert.equal(L.isNightAt('AUTO', 18), true);
  assert.equal(L.isNightAt('AUTO', 6), true);
  assert.equal(L.isNightAt('AUTO', 7), false);
  assert.equal(L.isNightAt('AUTO', 17), false);
});

test('night mode ON and OFF ignore the clock', () => {
  assert.equal(L.isNightAt('ON', 12), true);
  assert.equal(L.isNightAt('OFF', 23), false);
});

test('webviewVersion reads the Chrome major version from the user agent', () => {
  const ua = 'Mozilla/5.0 (Linux; Android 9; wv) AppleWebKit/537.36 Chrome/69.0.3497.100 Mobile Safari/537.36';
  assert.equal(L.webviewVersion(ua), 69);
});

test('webviewVersion returns 0 when the user agent has no Chrome version', () => {
  assert.equal(L.webviewVersion('Mozilla/5.0'), 0);
});
