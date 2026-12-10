<p align="center">
  <img src="docs/banner.png" alt="I Was Right Button" width="100%">
</p>

<p align="center">
  <a href="https://github.com/YosiDov/I-was-right-button/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/YosiDov/I-was-right-button?style=flat-square&color=ffd45c&labelColor=1d1a2b&label=release"></a>
  <a href="https://github.com/YosiDov/I-was-right-button/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/YosiDov/I-was-right-button/total?style=flat-square&color=7a4cf0&labelColor=1d1a2b"></a>
  <img alt="Windows, macOS, Linux" src="https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-2ec4b6?style=flat-square&labelColor=1d1a2b">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-ff4b5c?style=flat-square&labelColor=1d1a2b"></a>
</p>

<h3 align="center">You were right. Now prove it.</h3>

<p align="center">
  A cartoon button that sits on your desktop.<br>
  Press it and a gloved hand pops up from behind it holding a phone that plays <b>"I was right"</b>,<br>
  then sinks back down out of sight. The button just sits there looking smug.
</p>

<p align="center">
  <img src="docs/preview.gif" alt="A friend admits you were right in a chat. The button gets pressed, a hand rises from behind it with a phone playing I WAS RIGHT, then sinks back down." width="640">
</p>

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="#how-to-use">How to use</a> ·
  <a href="#use-your-own-video">Use your own video</a> ·
  <a href="#faq">FAQ</a>
</p>

---

## Why?

Because some moments need more than "told you so". Keep the button on your
desktop for the next time someone finally admits it: in a meeting, on a call,
or in the group chat. One click and the proof rises from behind the button.

<p align="center"><img src="docs/how-it-works.png" alt="1: press it. 2: a hand pops up from behind the button holding a phone. 3: the phone plays I WAS RIGHT." width="840"></p>

## Download

Free, no account, no ads. Pick your computer:

| Your computer | Download | |
|---|---|---|
| **Windows 10 / 11** | [**Installer** (.exe)](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-Setup.exe) | Recommended. Adds Start Menu and Desktop shortcuts and an uninstaller. No admin rights needed. |
| | [Portable (.zip)](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-Windows-Portable.zip) | Nothing to install: unzip and double-click. |
| **Mac with Apple Silicon** (M1, M2, M3, M4…) | [**macOS** (.zip)](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-macOS-AppleSilicon.zip) | Not sure which Mac you have? Apple menu → **About This Mac**: "Chip Apple M…" means Apple Silicon. |
| **Mac with Intel** | [macOS Intel (.zip)](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-macOS-Intel.zip) | "Processor Intel…" in About This Mac. |
| **Linux** (any distro) | [**AppImage**](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-Linux.AppImage) | One file, runs anywhere. |
| **Debian, Ubuntu, Mint, Pop!_OS** | [.deb](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-Linux.deb) | Installs into your app menu. |
| **Linux** (plain folder) | [.tar.gz](https://github.com/YosiDov/I-was-right-button/releases/latest/download/I-Was-Right-Button-Linux.tar.gz) | Unpack and run. |

All files are also on the [Releases page](https://github.com/YosiDov/I-was-right-button/releases).

> **Tip:** for the full effect, add the original "I was right" clip after you
> install. It takes ten seconds: see [Use your own video](#use-your-own-video).

### Installing on Windows

1. Run **I-Was-Right-Button-Setup.exe**.
2. Windows may show a blue **"Windows protected your PC"** box, because the
   app isn't signed with a paid certificate. Click **More info**, then
   **Run anyway**.
3. The button appears in the bottom-right corner of your screen.

To remove it: **Settings → Apps → Installed apps → I Was Right Button → Uninstall**.
With the portable zip, just delete the folder.

### Installing on macOS

1. Unzip the download and drag **I Was Right Button** into your
   **Applications** folder.
2. Open it. The app isn't notarized by Apple (that needs a paid developer
   account), so the first time macOS stops it:
   - If it says Apple **"could not verify"** the app: open **System Settings →
     Privacy & Security**, scroll down and click **Open Anyway**.
   - If it says the app **"is damaged"**: open **Terminal** and run
     ```bash
     xattr -cr "/Applications/I Was Right Button.app"
     ```
     then open the app again. (This just removes the "downloaded from the
     internet" flag.)
3. The button appears in the bottom-right corner. It has no Dock icon: look
   for its icon in the **menu bar** at the top of the screen.

### Installing on Linux

**AppImage:**
```bash
chmod +x I-Was-Right-Button-Linux.AppImage
./I-Was-Right-Button-Linux.AppImage
```
If it complains about FUSE, install it (`sudo apt install libfuse2t64` on
Ubuntu 24.04+, `libfuse2` on older versions) or run it with
`--appimage-extract-and-run`.

**Debian / Ubuntu:**
```bash
sudo apt install ./I-Was-Right-Button-Linux.deb
```
Then start **I Was Right Button** from your app menu, or run `i-was-right-button`.

**tar.gz:** unpack it and run `./i-was-right-button` inside the folder.

The see-through window needs a desktop with compositing, which GNOME, KDE,
Cinnamon and most others have turned on already.

## How to use

| Do this | What happens |
|---|---|
| **Click the button** | A hand pops up from behind it holding a phone and plays the video. |
| **Click the phone** | Stops the video early. |
| **Drag the button** | Moves it anywhere on your screen. It remembers where you put it. |
| **Right-click the button** | The menu: get the original clip, choose a different video, size (small / medium / large), always on top, start at login, desktop shortcut, move back to the corner, quit. |
| **Tray / menu bar icon** | Click it to bring the button back; right-click for the same menu. |

Its eyes follow your mouse, it blinks, and it looks very pleased with itself
afterwards. Clicks on the empty space around the button go straight through
to whatever is underneath, so it never gets in your way.

## Use your own video

The app comes with a short "I WAS RIGHT." jingle video. **For the full
effect, I recommend the original "I was right" clip** from Nickelodeon's
official TikTok:

**▶ [The "I was right" clip on TikTok](https://www.tiktok.com/@nickelodeon/video/7453511690265644334)**
(also in the app: right-click the button → **Get the original "I was right" clip…**)

1. Save the video to your computer (TikTok's **Share** menu has a
   download/save option when it's available).
2. **Drag the video file onto the button**, or right-click the button →
   **Choose a different video…** and pick it.

That's it: the button plays it from now on. Any other video works too: MP4,
WebM, MOV and M4V.

The phone turns to fit: tall phone for vertical videos, sideways phone for
wide ones.

<p align="center"><img src="docs/phones.png" alt="A tall phone for a vertical video and a sideways phone for a wide video" width="720"></p>

The app keeps its own copy of the video, so it keeps working after you move or
delete the original. To go back, right-click → **Use the built-in "I was right" video**.

## FAQ

<details>
<summary><b>Is it free? Is it safe?</b></summary>

Yes and yes. It's open source under the MIT license, and every line of it is
in this repository. It has no ads, no accounts and no tracking, and it never
connects to the internet.
</details>

<details>
<summary><b>Why do Windows and macOS warn me about it?</b></summary>

They warn about any app that isn't signed with a paid certificate from
Microsoft or Apple. Follow the steps in
[Installing on Windows](#installing-on-windows) or
[Installing on macOS](#installing-on-macos) to open it.
</details>

<details>
<summary><b>The button disappeared!</b></summary>

Click the app's icon in the tray (Windows, Linux) or the menu bar (macOS), or
right-click it and choose **Move back to the corner**.
</details>

<details>
<summary><b>Can it start when my computer starts?</b></summary>

On Windows and macOS: right-click the button → **Start with Windows** /
**Open at login**. On Linux, add it to your desktop's startup applications.
</details>

<details>
<summary><b>It's too big / too small.</b></summary>

Right-click → **Size** → Small, Medium or Large. It also shrinks
automatically to fit small screens.
</details>

<details>
<summary><b>Why is the download about 100 MB?</b></summary>

It's built with Electron, which brings its own copy of the Chromium engine so
that the animation and video look the same on every computer.
</details>

<details>
<summary><b>On Linux the area around the button is black.</b></summary>

Your desktop has compositing turned off. Turn it on in your window manager's
settings (for example XFCE: Window Manager Tweaks → Compositor).
</details>

## For developers

<details>
<summary><b>Run it from the source code, build the apps, project layout</b></summary>

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/YosiDov/I-was-right-button.git
cd I-was-right-button
npm install
npm start
```

To make the downloadable apps (they land in `dist/`):

```bash
npm run build:win     # Windows installer + portable zip (the installer needs NSIS / makensis)
npm run build:mac     # macOS zips, Apple Silicon and Intel (signed when built on a Mac)
npm run build:linux   # AppImage, .deb and .tar.gz
npm run build         # all of them
```

Want a different video built in? Pass `--clip`:

```bash
node scripts/build.js win --clip ~/Videos/my-video.mp4
```

Pushing a tag like `v1.0.1` makes GitHub Actions build all three platforms
and attach the files to a release.

**What's in the repository**

```
main.js            the desktop side: see-through window, tray, menu, settings
preload.js         the small, safe bridge between the window and main.js
src/               the button itself: index.html, style.css, app.js (the animation)
assets/            app icons and the Luckiest Guy font
media/clip.mp4     the built-in video
scripts/
  build.js         builds the apps for Windows, macOS and Linux
  installer.nsi    the Windows installer
  demo-clip/       makes media/clip.mp4 (the animation and the jingle)
  showcase/        makes the pictures in this README
  make-icons.js    makes the app icons
docs/              the pictures in this README
```

</details>

## Credits

- Made by [YosiDov](https://github.com/YosiDov).
- Font: [Luckiest Guy](https://fonts.google.com/specimen/Luckiest+Guy) by
  Astigmatic, Apache License 2.0.
- Built with [Electron](https://www.electronjs.org).
- The built-in video and jingle are original and MIT licensed like the rest
  of the project.

This is a fan-made joke app. It isn't affiliated with or endorsed by
Nickelodeon. The recommended clip belongs to its owners and isn't included in
this app.

---

<p align="center">
  <b>If it made you laugh, give it a ⭐ and send it to the friend who's never wrong.</b>
</p>
