// Makes the README pictures from the real app, running in Chromium:
//
//   docs/preview.gif         the whole thing in action
//   docs/how-it-works.png    press it -> a hand sneaks up -> it plays
//   docs/phones.png          tall phone for vertical videos, sideways for wide
//   docs/banner.png          README header
//   docs/social-preview.png  1280x640 card for GitHub's "Social preview"
//
// Needs Playwright (with its Chromium) and ffmpeg:
//   NODE_PATH=$(npm root -g) node scripts/showcase/make-showcase.js
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const docs = path.join(root, 'docs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iwr-showcase-'));
const fileUrl = (p) => pathToFileURL(p).href;
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a.map(String)]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const W = 1000;
const H = 760;
const STAGE_X = 440; // the app's 520x760 stage sits on the right
const STAGE = { x: STAGE_X, y: 0, width: 520, height: 760 };
const DOME = { x: STAGE_X + 262, y: 618 }; // middle of the button's dome

/* ------------------------------------------------------------- videos */
// Chromium (unlike Electron) can't play H.264, so make WebM copies. The wide
// one puts the vertical clip on a blurred 16:9 background, like phones do.
function makeVideos() {
  const src = path.join(root, 'media', 'clip.mp4');
  const tall = path.join(tmp, 'tall.webm');
  const wide = path.join(tmp, 'wide.webm');
  const vp9 = ['-c:v', 'libvpx-vp9', '-b:v', '3M', '-deadline', 'good', '-cpu-used', '4', '-c:a', 'libopus'];
  ff('-i', src, ...vp9, tall);
  ff('-i', src, '-filter_complex',
    '[0:v]scale=960:540:force_original_aspect_ratio=increase,crop=960:540,boxblur=24:2,eq=brightness=-0.1[bg];' +
    '[0:v]scale=-2:540[fg];[bg][fg]overlay=(W-w)/2:0', ...vp9, wide);
  return { tall, wide };
}

/* -------------------------------------------------------------- scene */
async function openScene(page, { clip, chat = false }) {
  await page.goto(fileUrl(path.join(root, 'src', 'index.html')));
  await page.addStyleTag({ path: path.join(__dirname, 'scene.css') });
  await page.evaluate(({ stageX, chat }) => {
    document.documentElement.style.setProperty('--stage-x', stageX + 'px');
    const add = (html) => { document.body.insertAdjacentHTML('beforeend', html); return document.body.lastElementChild; };
    [[60, 520, 220], [-60, 40, 160], [330, -70, 260], [880, 30, 120]].forEach(([x, y, s]) =>
      add(`<div class="blob" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px"></div>`));
    if (chat) {
      add(`<div id="chat"><header><i>Q3</i>Q3 Business Review · Chat</header><div class="msgs">
        <div class="msg them"><small>Dana (VP Sales)</small>Q3 numbers are in. Enterprise deals closed 32% above forecast.</div>
        <div class="msg them"><small>Dana (VP Sales)</small>ok... your forecast was right.</div>
        <div class="msg me">one sec</div></div></div>`);
    }
    const cursor = add(`<svg id="cursor" viewBox="0 0 24 24"><path d="M3 2 L3 20 L7.8 15.6 L11.2 23 L14.6 21.5 L11.2 14.3 L17.6 14 Z"
      fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>`);
    const ripple = add('<div id="ripple"></div>');
    document.addEventListener('mousemove', (e) => {
      cursor.style.left = e.clientX + 'px';
      cursor.style.top = e.clientY + 'px';
    }, true);
    document.addEventListener('pointerdown', (e) => {
      ripple.style.left = e.clientX + 'px';
      ripple.style.top = e.clientY + 'px';
      ripple.classList.remove('go');
      void ripple.offsetWidth;
      ripple.classList.add('go');
    }, true);
  }, { stageX: STAGE_X, chat });
  await setClip(page, clip);
}

async function setClip(page, clip) {
  await page.evaluate((url) => window.__iwr.setClip({ url, name: 'clip' }), fileUrl(clip));
  await page.waitForFunction(() => document.fonts.status === 'loaded' && document.getElementById('clip').readyState >= 2);
}

const waitForShow = async (page) => {
  await page.waitForFunction(() => document.getElementById('rig').classList.contains('live'));
  await page.waitForFunction(() => !document.getElementById('rig').classList.contains('live'), null, { timeout: 30000 });
};

// stop time for a still: pause running animations and the video
const freeze = (page) => page.evaluate(() => {
  window.__frozen = document.getAnimations().filter((a) => a.playState === 'running');
  window.__frozen.forEach((a) => a.pause());
  const v = document.getElementById('clip');
  window.__vidWasPlaying = !v.paused;
  v.pause();
});
const thaw = (page) => page.evaluate(() => {
  window.__frozen.forEach((a) => a.play());
  if (window.__vidWasPlaying) document.getElementById('clip').play();
});

/* ---------------------------------------------------------------- GIF */
async function makeGif(browser, clips) {
  const vidDir = path.join(tmp, 'rec');
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: vidDir, size: { width: W, height: H } } });
  const page = await ctx.newPage();
  await openScene(page, { clip: clips.tall, chat: true });
  await page.mouse.move(250, 600);
  await sleep(400);
  const start = Date.now();

  const say = (i) => page.evaluate((i) => document.querySelectorAll('.msg')[i].classList.add('in'), i);
  await sleep(400);
  await say(0);
  await page.mouse.move(300, 590, { steps: 12 });
  await sleep(1500);
  await say(1);
  await sleep(1300);
  await say(2);
  await sleep(300);
  await page.mouse.move(DOME.x, DOME.y, { steps: 28 });
  await sleep(450);
  await page.mouse.down();
  await sleep(150);
  await page.mouse.up();
  await page.mouse.move(DOME.x + 190, DOME.y + 90, { steps: 14 });
  await waitForShow(page);
  await page.mouse.move(DOME.x + 20, DOME.y - 10, { steps: 14 });
  await sleep(900);
  const end = Date.now();
  await ctx.close();

  const video = await page.video().path();
  const out = path.join(docs, 'preview.gif');
  ff('-ss', ((start - t0) / 1000).toFixed(2), '-t', ((end - start) / 1000).toFixed(2), '-i', video,
    '-vf', 'fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];' +
    '[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', out);
  return out;
}

/* ------------------------------------------------------------- stills */
async function makeStills(browser, clips) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await openScene(page, { clip: clips.tall });
  const shot = (name, bare = false) => page.screenshot({
    path: path.join(tmp, name + '.png'), clip: STAGE, omitBackground: bare,
  });
  const bare = (on) => page.evaluate((on) => {
    document.documentElement.classList.toggle('bare', on);
    document.getElementById('cursor').style.display = on ? 'none' : '';
  }, on);

  // 1) hovering over the button
  await page.mouse.move(DOME.x + 46, DOME.y + 34, { steps: 6 });
  await sleep(500);
  await shot('step1');

  // 2) the hand peeks out from behind, 3) the phone plays
  await page.mouse.move(DOME.x + 200, DOME.y - 260, { steps: 6 });
  await page.evaluate(() => document.getElementById('cursor').style.display = 'none');
  await page.evaluate(() => { window.__iwr.show(); });
  // catch it on the way up, when the glove has just cleared the button
  await page.waitForFunction(() => {
    const rig = document.getElementById('rig');
    return rig.classList.contains('live') && new DOMMatrix(getComputedStyle(rig).transform).m42 < 205;
  }, null, { polling: 'raf' });
  await freeze(page);
  await shot('step2');
  await thaw(page);
  await page.waitForFunction(() => document.getElementById('clip').currentTime > 2.35);
  await freeze(page);
  await shot('step3');
  await bare(true);
  await shot('tall-bare', true);
  await bare(false);
  await thaw(page);
  await waitForShow(page);

  // sideways phone for a wide video
  await sleep(1500); // let the button finish settling
  await setClip(page, clips.wide);
  await page.evaluate(() => { window.__iwr.show(); });
  await page.waitForFunction(() => document.getElementById('clip').currentTime > 2.35);
  await freeze(page);
  await bare(true);
  await shot('wide-bare', true);
  await bare(false);
  await thaw(page);
  await waitForShow(page);
  await ctx.close();
}

/* ---------------------------------------------------------- composites */
const FONT = fileUrl(path.join(root, 'assets', 'LuckiestGuy-Regular.ttf'));
const img = (name) => fileUrl(path.join(tmp, name + '.png'));
const NOTE = (c, x, y, s, r) => `<svg class="note" style="left:${x}px;top:${y}px;width:${s}px;transform:rotate(${r}deg)" viewBox="0 0 60 70">
  <path d="M22 8 L52 2 L52 48" fill="none" stroke="#1d1a2b" stroke-width="9" stroke-linejoin="round"/>
  <path d="M22 8 L22 54" stroke="#1d1a2b" stroke-width="9"/>
  <path d="M22 8 L52 2" stroke="${c}" stroke-width="3"/>
  <ellipse cx="14" cy="56" rx="12" ry="9" fill="${c}" stroke="#1d1a2b" stroke-width="5"/>
  <ellipse cx="44" cy="50" rx="12" ry="9" fill="${c}" stroke="#1d1a2b" stroke-width="5"/></svg>`;

const BASE_CSS = `
  @font-face { font-family: Lucky; src: url("${FONT}"); }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: Lucky, sans-serif; color: #fff; overflow: hidden; }
  .outline { paint-order: stroke fill; -webkit-text-stroke: 10px #1d1a2b; text-shadow: 0 7px 0 #1d1a2b; }
  .note { position: absolute; }
  .rays { position: absolute; inset: -50%; background: repeating-conic-gradient(from 0deg at 50% 50%, #7a4cf0 0 9deg, #6a3ee0 9deg 18deg); }
`;

async function render(browser, name, w, h, body, css) {
  const file = path.join(tmp, name + '.html');
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${BASE_CSS}${css}</style><body>${body}</body>`);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await page.goto(fileUrl(file));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  const out = path.join(docs, name + '.png');
  await page.screenshot({ path: out });
  await page.close();
  // keep the PNGs small enough for a README
  ff('-i', out, '-vf', `scale=${w * 1.5}:-1:flags=lanczos`, path.join(tmp, name + '-s.png'));
  fs.copyFileSync(path.join(tmp, name + '-s.png'), out);
  return out;
}

function poster({ w, h, title, tag, url, appRight }) {
  const appH = h - 20;
  const appW = Math.round((appH * 520) / 760);
  return [`
    <div class="rays"></div>
    <div class="glow"></div>
    ${NOTE('#ffd45c', w - appRight - appW - 20, h * 0.14, 64, -12)}
    ${NOTE('#2ec4b6', w - appRight - 60, h * 0.5, 58, 10)}
    ${NOTE('#ff98b0', w - appRight - appW + 40, h * 0.64, 46, -6)}
    <img class="app" src="${img('tall-bare')}" style="height:${appH}px; right:${appRight}px">
    <div class="copy">
      <h1 class="outline" style="font-size:${title}px">I Was <span>Right</span><br>Button</h1>
      <p style="font-size:${tag}px">A cartoon button for your desktop.<br>Press it every time you were right.</p>
      <div class="chips"><b>Windows</b><b>macOS</b><b>Linux</b><b>Free</b></div>
      ${url ? `<div class="url">github.com/YosiDov/I-was-right-button</div>` : ''}
    </div>`, `
    body { width: ${w}px; height: ${h}px; position: relative; background: #2a1460; }
    .rays { inset: auto; width: ${w * 1.6}px; height: ${w * 1.6}px; opacity: .6;
      left: ${w - appRight - appW * 0.5 - w * 0.8}px; top: ${h * 0.42 - w * 0.8}px;
      -webkit-mask: radial-gradient(circle, #000 8%, transparent 42%); }
    .glow { position: absolute; right: 0; top: 0; width: ${w * 0.6}px; height: 100%;
      background: radial-gradient(circle at 60% 45%, rgba(255,200,80,.35), transparent 60%); }
    .app { position: absolute; bottom: 0; filter: drop-shadow(0 10px 30px rgba(0,0,0,.35)); }
    .copy { position: absolute; left: ${Math.round(w * 0.055)}px; top: 50%; transform: translateY(-50%); }
    h1 { line-height: .98; letter-spacing: 1px; }
    h1 span { color: #ffd45c; }
    p { font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; font-weight: 600; margin-top: ${tag}px;
        line-height: 1.35; color: #e9e2ff; }
    .chips { display: flex; gap: 12px; margin-top: ${tag * 1.2}px; }
    .chips b { font: 700 ${tag * 0.8}px "Segoe UI", Arial, sans-serif; padding: .35em .9em; border-radius: 99px;
        background: rgba(255,255,255,.14); border: 2px solid rgba(255,255,255,.3); }
    .chips b:last-child { background: #ffd45c; color: #1d1a2b; border-color: #ffd45c; }
    .url { font: 600 ${tag * 0.8}px "Segoe UI", Arial, sans-serif; margin-top: ${tag * 1.1}px; color: #bfb3ef; }
  `];
}

async function makeComposites(browser) {
  // how it works
  const steps = [['1', 'Press it', 'step1'], ['2', 'A hand pops up', 'step2'], ['3', 'Proof!', 'step3']];
  await render(browser, 'how-it-works', 1260, 760, `
    <div class="row">${steps.map(([n, t, f]) => `
      <figure><img src="${img(f)}"><figcaption class="outline"><i>${n}</i>${t}</figcaption></figure>`).join('')}
    </div>`, `
    body { width: 1260px; height: 760px; background: #1d1a2b; display: grid; place-items: center; }
    .row { display: flex; gap: 30px; }
    figure { width: 380px; }
    figure img { display: block; width: 380px; height: 600px; object-fit: cover; object-position: 50% 100%;
      border-radius: 26px; box-shadow: 0 0 0 5px #3a3355; }
    figcaption { text-align: center; font-size: 40px; margin-top: 26px;
      -webkit-text-stroke-width: 8px; text-shadow: 0 5px 0 #1d1a2b; }
    figcaption i { font-style: normal; color: #ffd45c; margin-right: 12px; }
  `);

  // phones
  await render(browser, 'phones', 1260, 640, `
    <div class="row">
      <figure><img src="${img('tall-bare')}"><figcaption class="outline">Vertical video</figcaption></figure>
      <figure><img src="${img('wide-bare')}"><figcaption class="outline">Wide video</figcaption></figure>
    </div>`, `
    body { width: 1260px; height: 640px; background: #2a1460; display: grid; place-items: center; position: relative; }
    body::before { content: ""; position: absolute; inset: 0;
      background: radial-gradient(circle at 50% 40%, rgba(122,76,240,.7), transparent 65%); }
    .row { display: flex; gap: 70px; position: relative; }
    figure { width: 480px; height: 600px; position: relative; display: flex; justify-content: center; }
    figure img { height: 100%; filter: drop-shadow(0 10px 24px rgba(0,0,0,.35)); }
    figcaption { position: absolute; left: 0; right: 0; bottom: 6px; text-align: center; font-size: 34px;
      -webkit-text-stroke-width: 7px; text-shadow: 0 4px 0 #1d1a2b; }
  `);

  const [b1, c1] = poster({ w: 1280, h: 420, title: 84, tag: 22, url: false, appRight: 170 });
  await render(browser, 'banner', 1280, 420, b1, c1);
  const [b2, c2] = poster({ w: 1280, h: 640, title: 112, tag: 27, url: true, appRight: 110 });
  await render(browser, 'social-preview', 1280, 640, b2, c2);
}

/* --------------------------------------------------------------- main */
(async () => {
  fs.mkdirSync(docs, { recursive: true });
  const clips = makeVideos();
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const only = process.argv[2];
    if (!only || only === 'gif') console.log('made', await makeGif(browser, clips));
    if (!only || only === 'stills') {
      await makeStills(browser, clips);
      await makeComposites(browser);
      console.log('made docs/how-it-works.png, phones.png, banner.png, social-preview.png');
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
