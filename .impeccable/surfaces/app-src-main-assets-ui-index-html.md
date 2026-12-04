---
version: 1
slug: "app-src-main-assets-ui-index-html"
primary_target: "app/src/main/assets/ui/index.html"
related_targets: []
---

# Surface: Vitz launcher UI (whole app, 1280x720 head unit)

Scope: every screen of the launcher (boot, home deck, source, EQ, menu, apps, setup, diagnostics). Visitor mode: Operate. Build path: code-led (Operate surface).

Audience and job: the owner driving his Vitz, glancing and tapping with one finger, often at night. Task: see what's playing, control it, switch source, shape sound.

Constraints: MT8163 CPU/GPU, Android 9 WebView, touch targets at least 96 px, backup camera always wins, no Pioneer trademarks on screen, "Vitz" only as the owner's logo art.

## Direction contract

THESIS: The whole screen is one Y2K OEL deck panel, a Carrozzeria FH-P99MDR reborn for touch: every pixel is a lit dot on black glass, every scene is "full-motion 3D graphics" rendered into dots. It refuses the tablet grid of app tiles and the flat dark-mode dashboard.

OWN-WORLD: Black OEL glass; teal emissive dots (main), phosphor green (spectrum, levels, source graphics), orange-red (small status tags, warnings). One dot grid for everything at 320x180. Slanted logotypes for sources, seven-segment digits for time, clock and volume, boxed indicator tags, inverted label chips. Japanese and English help lines.

STORY: The car arrives on a black screen and greets the driver; the deck shows the Vitz spinning while music plays; the driver changes track, source or EQ with big keys along the bottom; background scenes (Vitz, jets over mountains, dolphins underwater, tunnel, VU meters) cycle on BGV and move to the music.

FIRST VIEWPORT: Boot: black, the owner's 3D Vitz drives in as dots, WELCOME TO types on, the Vitz script logo resolves. Home: BGV window across the top 55 percent with the spinning Vitz, slanted source logotype top-left, TRK and seven-segment time top-right; track title box beneath; green spectrum, tags, clock and VOL in the lower band; a row of seven large OEL soft keys at the bottom (SRC, previous, play/pause, next, BGV, EQ, MENU). Primary action: play/pause, center of the key row.

FORM: pinned by the owner. seed: none (pinned). Quoted pin: "start a totally new UI similar to this radio with the dolphins, jet mode, etc - be creative and think y2k pioneer radio", "I want the black screen with the welcome to vitz with the 3d model of the vitz coming onto the screen with the vitz font I specified for the launch screen on first startup", "It is a touch screen LCD screen but I want it to look like a cool old lcd like that unit", "I want the vitz to be spinning as the demo". Signature interaction: BGV key cycles scenes with a scanline wipe; scenes react to the beat. Motion grammar: dot-matrix wipes and scans, no easing curves on chrome.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
