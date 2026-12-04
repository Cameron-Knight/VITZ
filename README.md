# Vitz OS: green LCD launcher

A custom home screen for the ATOTO head unit in the Vitz (MT8163, Android 9, 1280×720, MCU CVD1810-WJ).
The design is a green backlit LCD set in Press Start 2P, with scrolling tickers, a 10-band EQ, a spectrum analyzer and an automatic night backlight.

## What's inside

| Screen | What it does |
| --- | --- |
| Home | Eight big tiles: Music, BT Audio, AUX, Phone, EQ, Analyzer, Apps, Setup |
| Music | Now playing: scrolling title and artist, a live analyzer with peak dots, a progress bar, and previous/play/next |
| EQ | 10 bands (31 Hz to 16 kHz, ±12 dB) plus Flat, Rock, Pop, Jazz, Bass and Vocal presets. It applies to every app that plays through Android |
| Analyzer | A full-screen analyzer; tap to switch between bars, peak, mirror and clock |
| Apps | A list of every installed app |
| Setup | Night mode (auto/on/off), analyzer style, which app opens for BT Audio / AUX / Phone, track info access, stock settings |

**Themes** (Setup → Theme):
- **LCD:** the backlit LCD look, in dark teal.
- **Dolphin:** a double-DIN layout on the same dark teal display. The controls fill the top half. The bottom half is an empty box drawn in 3D perspective, like a forced-perspective billboard. When the car turns, brakes or accelerates, glitter and glossy plastic toy dolphins (real 3D, drawn with WebGL) swirl up inside it like a shaken snow globe. They slosh against the turn, then sink and fade over several seconds, leaving the box empty again. Flat dark WELCOME TO Vitz lettering sits on the box, and the dolphins swim behind it. Tap the box to shake it by hand. Motion comes from the unit's G-sensor if it has one, otherwise from GPS; location permission is only requested in that case. If the WebView can't do WebGL, the dolphins are drawn in 2D instead.

On start, the launcher shows the Vitz LCD boot image with a loading bar.

## Build the APK

**Option A: GitHub (nothing to install).** Push this folder to a GitHub repo. The workflow in `.github/workflows/build.yml` downloads the fonts, builds, and attaches `app-debug.apk` to the run under **Actions → latest run → Artifacts**.

**Option B: Android Studio.** Open the folder. Download `PressStart2P-Regular.ttf` and `DotGothic16-Regular.ttf` from Google Fonts into `app/src/main/assets/ui/fonts/`, then run **Build → Build APK(s)**.

## Download link

Every build on `main` publishes the APK, and this link always points to the newest one:

https://github.com/Cameron-Knight/VITZ/releases/latest/download/vitz-launcher.apk

Open it in the head unit's browser while it's on WiFi (your phone's hotspot works).

## Install on the unit

1. Download `vitz-launcher.apk` from the link above in the unit's browser (or copy it over by USB), then tap it to install. Allow installs from unknown sources if asked.
2. Press Home. When Android asks which home app to use, choose **Vitz** and then **Always**. If it doesn't ask, go to Settings → Apps → Default apps → Home app. Some units have their own "Launcher" setting under General or Factory.
3. Allow the **microphone** permission when asked. The analyzer needs it to read the audio output; it never records anything.
4. Open **Setup → Track info access** and turn on Vitz. Without it, song titles can't be shown.
5. In **Setup**, check the BT Audio, AUX and Phone apps. The launcher guesses them from app names, but you can pick each one yourself.

**To go back to stock:** Settings → Apps → Vitz → Clear defaults, then press Home and pick the original launcher.

## Boot logo

`boot-logos/` holds the 1280×720 day and night images. In Settings → Factory (the password is often 8888, 1234, 3368 or 126), find the logo option, choose a custom logo, and pick the PNG from USB.

## If something doesn't work

Open **Setup → Diagnostics**. It shows live status for the EQ engine, analyzer, microphone permission, track info, the playing app and the WebView version, plus the last 30 events. Anything shown in reverse video is a problem. Send a photo of this screen when reporting a bug.

## Tuning the motion

If the dolphins slosh the wrong way, go to **Setup**:
- **Turn direction** and **Brake direction** reverse either axis.
- **Motion strength** (low, medium, high) scales the effects.

**Diagnostics → Motion now** shows live turn and go/stop meters. Turning left should push the turn meter left, and braking should push go/stop left. If the unit's G-sensor never moves, the launcher notices after 20 seconds and switches to GPS on its own.

## Tests

`node --test tests/*.test.js` covers the UI logic. `gradle testDebugUnitTest` covers the spectrum math and the diagnostics log. Both run on every push, and a release is only published when they pass.

## Backup camera

The reverse camera is shown by the unit itself, on top of whatever is on screen, so it works the same with Vitz as the home screen. The launcher stays out of its way:
- When reverse opens the camera, the launcher pauses all of its drawing (dolphins, analyzer, tickers) and motion sensing, so the camera picture stays smooth.
- It never brings itself to the front while the camera is on. That includes the "return after source switch" option.
- **Setup → Diagnostics → Backup camera** shows `ON` while reversing and `OFF (WORKED)` afterwards.

On some units the camera feed goes straight to the screen without Android. Then Diagnostics stays at `NOT SEEN YET`, which is fine: the camera still shows, the launcher just can't tell.

**If the camera doesn't appear in reverse with Vitz as the home screen:** a few units draw the camera inside their stock launcher. Switch back with Settings → Apps → Vitz → Clear defaults, and report it.

## Known limits

- **AUX:** many of these units route AUX through the hardware audio chip rather than Android. If yours does, the analyzer stays on its idle animation while AUX plays, and the Vitz EQ won't change AUX sound. The unit's own EQ under Settings → Sound still does.
- **BT audio track info:** this depends on the stock Bluetooth music app publishing it. If titles don't appear, the bar shows the source name instead.
- Don't flash firmware to get any of this working. Everything here is an ordinary app that you can uninstall.

## Credits

- Dolphin model: ["Cute Dolphin"](https://sketchfab.com/3d-models/cute-dolphin-f4b7a8a4360247189842fa1c4406c96a) by MMSMAR, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: centered, scaled, and packed into `dolphin_model.js`; recolored in the app.
- Fonts: Press Start 2P and DotGothic16, SIL Open Font License.
