// Renders the original stand-in clip (and its little jingle) -> media/clip.mp4
// Needs Playwright (with its Chromium) and ffmpeg on PATH:
//   node scripts/demo-clip/make-demo-clip.js
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const FPS = 30;
const SR = 44100;

/* ------------------------------------------------ sound: thump, thump, THUMP, fanfare */
function synth(durSec) {
  const n = Math.ceil(durSec * SR);
  const out = new Float32Array(n);
  const add = (start, fn, len) => {
    const s0 = Math.floor(start * SR);
    for (let i = 0; i < len * SR && s0 + i < n; i++) out[s0 + i] += fn(i / SR);
  };
  let rnd = 12345;
  const noise = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

  const thump = (t0, gain) => {
    let phase = 0;
    add(t0, (t) => {
      const f = 48 + 140 * Math.exp(-t * 32);
      phase += (2 * Math.PI * f) / SR;
      return gain * (Math.sin(phase) * Math.exp(-t * 8) + 0.35 * noise() * Math.exp(-t * 70));
    }, 0.6);
  };
  thump(0.2, 0.8);
  thump(0.55, 0.85);
  thump(0.9, 1.0);

  // ---- a short victory jingle at 150 bpm (an eighth note = 0.2 s), from 1.0 s
  const NOTE = { C3: 130.81, F2: 87.31, G2: 98.0, C5: 523.25, E5: 659.25, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51 };
  const lead = (t0, f, len) => add(t0, (t) => {
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2) * Math.min(1, Math.max(0, (len - t) / 0.04));
    const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 6 * t) * Math.min(1, t / 0.15);
    let v = 0; // bright square-ish lead
    for (let h = 1; h <= 9; h += 2) v += Math.sin(2 * Math.PI * f * h * vib * t) / h;
    return 0.16 * env * v;
  }, len);
  const bass = (t0, f, len) => add(t0, (t) => {
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 3) * Math.min(1, Math.max(0, (len - t) / 0.03));
    return 0.32 * env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t));
  }, len);
  const chord = (t0, fs, len) => add(t0, (t) => {
    const env = Math.min(1, t / 0.02) * Math.exp(-t * 1.5) * Math.min(1, Math.max(0, (len - t) / 0.05));
    let v = 0;
    for (const f of fs) v += Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t);
    return 0.05 * env * v;
  }, len);
  const hat = (t0) => add(t0, (t) => 0.12 * noise() * Math.exp(-t * 90), 0.08);
  const clap = (t0) => add(t0, (t) => 0.28 * noise() * (Math.exp(-t * 35) + 0.5 * Math.exp(-Math.abs(t - 0.012) * 300)), 0.2);

  const T = 1.0;
  const melody = [ // [start in eighths, note, length in eighths]
    [0, 'C5', 1], [1, 'E5', 1], [2, 'G5', 1], [3, 'C6', 2], [5, 'G5', 1], [6, 'C6', 3],
    [9, 'A5', 1], [10, 'B5', 1], [11, 'C6', 1], [12, 'D6', 1], [13, 'E6', 4],
  ];
  for (const [at, n, len] of melody) lead(T + at * 0.2, NOTE[n], len * 0.2);
  for (const [at, n] of [[0, 'C3'], [2, 'C3'], [5, 'F2'], [7, 'F2'], [9, 'G2'], [11, 'G2'], [13, 'C3']]) bass(T + at * 0.2, NOTE[n], 0.38);
  chord(T, [261.63, 329.63, 392.0], 1.0);
  chord(T + 1.0, [349.23, 440.0, 523.25], 0.8);
  chord(T + 1.8, [392.0, 493.88, 587.33], 0.8);
  chord(T + 2.6, [261.63, 329.63, 392.0, 523.25], 0.9);
  for (let i = 0; i < 17; i++) {
    const t0 = T + i * 0.2;
    if (i % 2 === 0) thump(t0, 0.55); else clap(t0);
    hat(t0 + 0.1);
  }

  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const pcm = Buffer.alloc(44 + n * 2);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + n * 2, 4); pcm.write('WAVE', 8);
  pcm.write('fmt ', 12); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36); pcm.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round((out[i] / peak) * 0.85 * 32767), 44 + i * 2);
  return pcm;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iwr-clip-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  await page.goto('file://' + path.join(__dirname, 'clip.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const dur = await page.evaluate(() => window.DUR);
  const frames = Math.round((dur / 1000) * FPS);
  for (let i = 0; i < frames; i++) {
    await page.evaluate((ms) => window.seek(ms), (i * 1000) / FPS);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(4, '0')}.png`) });
  }
  await browser.close();

  fs.writeFileSync(path.join(tmp, 'audio.wav'), synth(dur / 1000));
  const out = path.join(root, 'media', 'clip.mp4');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.png'),
    '-i', path.join(tmp, 'audio.wav'),
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '20',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', out,
  ], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('wrote', out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB,', frames, 'frames');
})().catch((e) => { console.error(e); process.exit(1); });
