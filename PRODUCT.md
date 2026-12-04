# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(The UI is HTML/CSS/JS running full-screen in an Android 9 WebView, set as the HOME app on a car head unit. Its look is a custom Y2K car-audio world, not Material, so web is the design platform.)

## Users

One owner-driver: Cameron, in his turquoise Toyota Vitz, which has a clear teal and green interior. He uses the screen while driving and while parked, mostly at a glance, often at night, and through a touchscreen with a finger. Passengers may touch it too.

## Product Purpose

A custom home screen (launcher) for an aftermarket double-DIN head unit, so the car's screen feels made for the Vitz instead of like a generic Android tablet. It plays the role of the stereo's face: music from the phone over Bluetooth or an iPod over AUX, phone calls, and sound shaping. Success is a screen that looks like a period-correct Y2K Japanese car stereo display and is still fast and easy to use while driving.

## Positioning

A Y2K Pioneer/Carrozzeria "OEL display, full-motion 3D graphics" deck, reborn on a touchscreen and built around this one car: the owner's own Vitz model and logo, scenes in the spirit of the FH-P99MDR's background animations (jets over mountains, dolphins underwater, wireframe tunnel, VU meters), driven by the music actually playing.

## Operating Context

- Hardware: generic MT8163 head unit (Android 9, 2 GB RAM, 1280x720, 7 inch), ATOTO-branded bezel, slow CPU and GPU.
- Used in a moving car: glanceable, big touch targets, no small text needed to operate it; night driving is common.
- Audio sources: phone over Bluetooth (main), iPod Classic over AUX, phone calls through the unit's Bluetooth app.
- The unit's own apps handle BT music, AUX, phone and the backup camera; the launcher opens them and gets out of the way.
- The reverse camera must always win: the launcher pauses and never covers it.

## Capabilities and Constraints

Confirmed must-keep functions (owner's choice, 2026-12-04):
- Music controls: play/pause, previous, next, track title and artist from the phone.
- Sources: BT audio, AUX, phone.
- EQ: 10-band equalizer with presets, applied system-wide.

Kept but de-emphasized (needed for the launcher to stay usable, not chosen as menu features): the installed-apps list (a launcher must reach Maps, Settings and the stock apps), Setup (which app each source opens, night mode, motion), and Diagnostics (the only way to see what works on this unit).

Startup: the intro (black screen, the owner's 3D Vitz arriving, "WELCOME TO" plus the Vitz script logo) plays every time the unit powers on and can be skipped with a tap.

Demo/idle: the owner's Vitz spins as the demo animation.

Technical: Kotlin bridge already provides media sessions, global EQ (DynamicsProcessing on session 0, Equalizer fallback), FFT analyzer (Visualizer), motion (G-sensor or GPS), backup-camera detection, diagnostics log. CI builds and publishes the APK only when tests pass. Package installs are blocked in the build workspace; fonts are fetched in CI.

The previous LCD and Dolphin themes are retired (owner's choice); git history keeps them.

## Brand Commitments

- Name on screen: "Vitz". The word "Vitz" is always the owner's script logo artwork (from his uploaded image), never retyped in a font.
- Startup copy: "WELCOME TO" then the Vitz logo.
- The owner's car: turquoise Toyota Vitz (first generation hatchback), with the owner-supplied 3D models (`vitz-realistic.glb`, cutaway) and photos.
- Reference deck: Carrozzeria FH-P99MDR (2000), its OEL "full-motion 3D graphics" display, studied from the owner-supplied video.
- Dark teal is the owner's chosen display color for the whole screen.

## Evidence on Hand

- Owner's Vitz 3D models and 9 photos; Vitz script logo image.
- Dolphin model: "Cute Dolphin" by MMSMAR, CC BY 4.0 (credit required, already in README).
- Reference captures of the FH-P99MDR display: CD playing, 3D VU meters, CD-to-MD dubbing, settings, jets over mountains (1:04 to 1:09), dolphins underwater (1:10 to 1:16), wireframe tunnel, terrain flyover, ON-AIR tuner, sound-field scenes.
- No other assets; do not invent Pioneer branding, logos or trademarks on screen.

## Product Principles

1. The car stays the hero: the owner's own Vitz and logo, never a generic car.
2. Period-true, touch-honest: it should look like a Y2K OEL deck, but every control is a real, comfortable touch target.
3. Driving first: glanceable state, nothing that needs reading to operate, calm motion while moving.
4. Music drives the motion: animations react to what is playing, not to random timers.
5. Never in the way: the backup camera, calls and the unit's own apps always win.
