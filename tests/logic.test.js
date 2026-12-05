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

// ---- motion settings ----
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

// ---- Y2K OEL deck ----
test('spinFrame walks through every frame once per revolution', () => {
  assert.equal(L.spinFrame(0, 48, 12), 0);
  assert.equal(L.spinFrame(6, 48, 12), 24);
  assert.equal(L.spinFrame(12, 48, 12), 0);
});

test('spinFrame never returns a frame outside the sheet', () => {
  assert.ok(L.spinFrame(11.999, 48, 12) <= 47);
});

test('segments lights the right bars of a seven-segment digit (abcdefg)', () => {
  assert.equal(L.segments('8'), 0b1111111);
  assert.equal(L.segments('1'), 0b0110000);
  assert.equal(L.segments('0'), 0b1111110);
  assert.equal(L.segments(' '), 0);
});

test('clock12 shows the time like a car stereo, without a leading zero on the hour', () => {
  assert.deepEqual(L.clock12(0, 5), { text: '12:05', pm: false });
  assert.deepEqual(L.clock12(13, 30), { text: ' 1:30', pm: true });
  assert.deepEqual(L.clock12(23, 59), { text: '11:59', pm: true });
});

test('oelQuantize keeps black dots dark', () => {
  assert.deepEqual(L.oelQuantize(0, 0, 0, 0.5, 4), [0, 0, 0]);
});

test('oelQuantize keeps a fully lit dot fully lit and its color (inks are defined at full brightness)', () => {
  assert.deepEqual(L.oelQuantize(88, 255, 237, 0.5, 4), [88, 255, 237]);
});

test('oelQuantize rounds a half-lit dot to a panel brightness step, keeping its hue', () => {
  const [r, g, b] = L.oelQuantize(44, 128, 119, 0.5, 4); // about half of teal
  assert.ok([64, 128, 191].includes(g), 'g=' + g);
  assert.ok(Math.abs(r / g - 44 / 128) < 0.03 && Math.abs(b / g - 119 / 128) < 0.03);
});

test('oelQuantize uses the dither threshold to pick between the two nearest steps', () => {
  const lo = L.oelQuantize(0, 100, 0, 0.0, 4)[1], hi = L.oelQuantize(0, 100, 0, 0.99, 4)[1];
  assert.ok(lo < hi);
});

test('beatStep fires on a bass hit well above the recent average', () => {
  let s = { avg: 2, cool: 0 };
  s = L.beatStep(s, 9, 1 / 30);
  assert.equal(s.beat, true);
});

test('beatStep stays quiet on steady bass', () => {
  let s = { avg: 0, cool: 0 }, beats = 0;
  for (let i = 0; i < 120; i++) { s = L.beatStep(s, 5, 1 / 30); if (s.beat && i > 30) beats++; }
  assert.equal(beats, 0);
});

test('beatStep waits a moment before firing again', () => {
  let s = L.beatStep({ avg: 1, cool: 0 }, 9, 1 / 30);
  s = L.beatStep(Object.assign({}, s, { avg: 1 }), 9, 1 / 30);
  assert.equal(s.beat, false);
});

test('nextOf cycles through a list and wraps around', () => {
  assert.equal(L.nextOf(['A', 'B', 'C'], 'B'), 'C');
  assert.equal(L.nextOf(['A', 'B', 'C'], 'C'), 'A');
  assert.equal(L.nextOf(['A', 'B', 'C'], 'X'), 'A');
});

test('pageOf returns one page of items and the page count', () => {
  const items = Array.from({ length: 23 }, (_, i) => i);
  assert.deepEqual(L.pageOf(items, 2, 10), { items: [20, 21, 22], pages: 3, page: 2 });
});

test('pageOf clamps a page past the end to the last page', () => {
  assert.equal(L.pageOf([1, 2, 3], 9, 2).page, 1);
});

// ---- now playing: which source to show and what scrolls ----
const TILES = { bt: { pkg: 'com.unit.btmusic' }, aux: { pkg: 'com.unit.aux' }, phone: { pkg: 'com.unit.btphone' } };
const media = (o) => Object.assign({ title: '', artist: '', source: '', playing: false, active: false }, o);

test('nowPlaying: a phone streaming over BT with track info shows BT AUDIO and the song', () => {
  const n = L.nowPlaying(media({ source: 'com.unit.btmusic', title: 'Plastic Love', artist: 'Mariya Takeuchi', playing: true }), TILES, '', []);
  assert.equal(n.kind, 'bt'); assert.equal(n.src, 'BT AUDIO'); assert.equal(n.text, 'Plastic Love  /  Mariya Takeuchi');
});

test('nowPlaying: the system Bluetooth session counts as BT AUDIO even when the tile is another app', () => {
  const n = L.nowPlaying(media({ source: 'com.android.bluetooth', title: 'Ride on Time', playing: true }), TILES, '', []);
  assert.equal(n.src, 'BT AUDIO');
});

test('nowPlaying: music playing with no session falls back to the last source picked, not NO SOURCE', () => {
  const n = L.nowPlaying(media({ active: true }), TILES, '', []);
  assert.equal(n.src, 'BT AUDIO'); assert.equal(n.text, 'BT AUDIO  /  NOW PLAYING');
});

test('nowPlaying: a file player app shows its own name and the file title', () => {
  const apps = [{ label: 'Music', pkg: 'com.unit.music' }];
  const n = L.nowPlaying(media({ source: 'com.unit.music', title: 'track01', playing: true }), TILES, '', apps);
  assert.equal(n.src, 'MUSIC'); assert.equal(n.text, 'track01');
});

test('nowPlaying: AUX picked shows an AUX message, since the jack has no track info', () => {
  const n = L.nowPlaying(media({ source: 'com.unit.btmusic', title: 'old paused song' }), TILES, 'aux', []);
  assert.equal(n.kind, 'aux'); assert.equal(n.src, 'AUX'); assert.match(n.text, /AUX IN CONNECTED/);
});

test('nowPlaying: phone music starting again takes over from AUX', () => {
  const n = L.nowPlaying(media({ source: 'com.unit.btmusic', title: 'Song', playing: true }), TILES, 'aux', []);
  assert.equal(n.kind, 'bt');
});

test('nowPlaying: nothing at all says so and tells you what to do', () => {
  const n = L.nowPlaying(media({}), TILES, '', []);
  assert.equal(n.src, 'NO SOURCE'); assert.match(n.text, /NO TRACK/);
});
