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

// ---- dolphin snow globe ----
test('stirStep ignores tiny sensor noise so a parked car stays calm', () => {
  assert.equal(L.stirStep(0, 0.3, 0.2, 0.1), 0);
});

test('stirStep stirs the globe when the car turns', () => {
  assert.ok(L.stirStep(0, 3, 0, 0.1) > 0);
});

test('stirStep stirs harder for a harder turn', () => {
  assert.ok(L.stirStep(0, 6, 0, 0.1) > L.stirStep(0, 2, 0, 0.1));
});

test('stirStep settles back to calm when the car drives straight', () => {
  let e = 1;
  for (let i = 0; i < 200; i++) e = L.stirStep(e, 0, 0, 0.1);
  assert.equal(e, 0);
});

test('stirStep never goes above its cap however hard the car moves', () => {
  let e = 0;
  for (let i = 0; i < 100; i++) e = L.stirStep(e, 20, 20, 0.1);
  assert.ok(e <= 1.5);
});

const BOX = { x0: 100, y0: 100, x1: 1100, y1: 600 };
const VP = { x: 600, y: 350 };

test('project puts depth 0 on the front opening of the box', () => {
  const p = L.project(0, 0, 0, BOX, VP, 1.2);
  assert.deepEqual([p.x, p.y, p.s], [100, 100, 1]);
});

test('project shrinks the back wall toward the vanishing point', () => {
  const p = L.project(1, 1, 1, BOX, VP, 1.2);
  assert.ok(Math.abs(p.s - 1 / 2.2) < 1e-9);
  assert.ok(p.x < 1100 && p.x > 600);
  assert.ok(p.y < 600 && p.y > 350);
});

test('project keeps the box center on the vanishing point line at every depth', () => {
  const front = L.project(0.5, 0.5, 0, BOX, VP, 1.2), back = L.project(0.5, 0.5, 1, BOX, VP, 1.2);
  assert.equal(back.x, VP.x + (front.x - VP.x) / 2.2);
});

test('boxMargins keeps a dolphin half the box width from poking through the side walls', () => {
  const m = L.boxMargins(500, { x0: 0, y0: 0, x1: 1000, y1: 250 });
  assert.equal(m.u, 0.25);
});

test('boxMargins keeps the dolphin body off the floor and ceiling by its half height', () => {
  const m = L.boxMargins(300, { x0: 0, y0: 0, x1: 1000, y1: 300 });
  assert.ok(Math.abs(m.v - 0.327 * 300 / 300) < 1e-9);
});

test('boxMargins never closes the box completely, even for a huge toy', () => {
  const m = L.boxMargins(5000, { x0: 0, y0: 0, x1: 1000, y1: 250 });
  assert.ok(m.u < 0.5 && m.v < 0.5);
});

// ---- plastic sign and motion settings ----
const rest = () => ({ a: 0, va: 0, h: 0, vh: 0 });
function run(sign, ax, af, secs) { for (let i = 0; i < secs * 30; i++) sign = L.rockStep(sign, ax, af, 1 / 30); return sign; }

test('rockStep leaves the sign still when the car is still', () => {
  assert.deepEqual(run(rest(), 0, 0, 2), rest());
});

test('rockStep tips the sign left (negative) in a right turn, because it lags behind the car', () => {
  assert.ok(run(rest(), 4, 0, 0.3).a < 0);
});

test('rockStep never tips the sign past its cap, even in a violent turn', () => {
  assert.ok(Math.abs(run(rest(), 30, 0, 1).a) <= 0.14 + 1e-9);
});

test('rockStep settles the sign back upright after the turn', () => {
  const s = run(run(rest(), 5, 0, 1), 0, 0, 4);
  assert.ok(Math.abs(s.a) < 0.005);
});

test('rockStep makes the sign hop on a hard jolt and land again', () => {
  const s = L.rockStep(rest(), 0, -9, 1 / 30);
  assert.ok(s.vh > 0);
  const landed = run(s, 0, 0, 3);
  assert.equal(landed.h, 0);
});

test('rockStep ignores ordinary braking for the hop', () => {
  assert.equal(L.rockStep(rest(), 0, -3, 1 / 30).vh, 0);
});

test('applyMotionPrefs reverses turns when the unit is mounted the other way', () => {
  assert.deepEqual(L.applyMotionPrefs(2, 1, { turn: 'REVERSED', brake: 'NORMAL', strength: 'MEDIUM' }), [-2, 1]);
});

test('applyMotionPrefs reverses braking separately from turning', () => {
  assert.deepEqual(L.applyMotionPrefs(2, 1, { turn: 'NORMAL', brake: 'REVERSED', strength: 'MEDIUM' }), [2, -1]);
});

test('applyMotionPrefs scales motion by strength', () => {
  assert.deepEqual(L.applyMotionPrefs(2, 1, { turn: 'NORMAL', brake: 'NORMAL', strength: 'HIGH' }), [3, 1.5]);
  assert.deepEqual(L.applyMotionPrefs(2, 1, { turn: 'NORMAL', brake: 'NORMAL', strength: 'LOW' }), [1, 0.5]);
});

test('smoothMotion follows a steady value and damps a one-sample spike', () => {
  let v = 0;
  for (let i = 0; i < 60; i++) v = L.smoothMotion(v, 3, 1 / 30);
  assert.ok(Math.abs(v - 3) < 0.05);
  assert.ok(L.smoothMotion(0, 10, 1 / 30) < 3);
});
