# Vitz deck: design notes

## Idea
The screen is one early-2000s Japanese OEL car-stereo panel (the Carrozzeria FH-P99MDR is the reference), reborn for a touchscreen. Nothing is drawn as a web page: every frame is painted into a 320×180 grid of dots and shown at 4×.

## Panel rules
- **Dots:** 320×180, square, with a dark gap between them (`#glass` in `oel.css`). This overlay is the display's own pixel structure, not decoration.
- **Brightness:** each dot snaps to 5 brightness steps with a 4×4 Bayer dither, keeping its hue (`present()` in `oel.js`, `oelQuantize` in `logic.js`). Night mode lowers the whole panel to 62%.
- **Inks** (authored at full brightness): teal `#58ffed` for everything by default, green `#8cff5a` for meters and Japanese help lines, orange `#ff7a3c` for warnings, peaks and the EQ tag. The background is pure black.
- **Type:** Press Start 2P at 8 px for labels; the same face slanted and doubled for logotypes (source name, screen titles); DotGothic16 for track titles and Japanese lines. Numbers are seven-segment digits drawn segment by segment, with unlit segments faintly visible.
- **Vitz lettering:** only ever the owner's logo artwork, never retyped.

## Layout (in dots)
- Home: BGV window 0–100, title band 101–119, info band 123–146, soft keys 150–178.
- Other screens: logotype title top left, an optional Japanese line top right, content, then a key row at the bottom with BACK first.

## Touch
Keys are drawn on the panel and a transparent `<button>` with an aria-label is laid over each one. Pressing inverts the key (black on lit). The EQ uses a drag pad over the bands.

## Motion
Runs at 30 fps. The bass drives one `pulse` value (beat detection in `beatStep`) that bounces the car, lights the afterburners and speeds the tunnel. Switching BGV wipes down with a scan line.

## Performance
Car frames are pre-rendered sprite sheets (`art/`, embedded in `images.js` so the canvas never gets tainted). The jet terrain is a 256² heightmap drawn by voxel columns. Dolphins render at 320×100 in WebGL and fall back to none if WebGL is missing (Diagnostics says so).
