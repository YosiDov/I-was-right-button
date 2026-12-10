/* I Was Right Button — renderer.
 * Works inside the desktop app (window.desktop is provided by preload.js)
 * and also as a plain web page (then it plays ../media/clip.mp4). */
(() => {
  'use strict';

  const D = window.desktop || null;
  const $ = (id) => document.getElementById(id);

  const rig = $('rig');
  const screenEl = $('screen');
  const video = $('clip');
  const bar = $('bar');
  const flash = $('flash');
  const msg = $('screen-msg');
  const button = $('button');
  const dome = $('dome');
  const hitArea = $('hitArea');
  const fx = $('fx');
  const picker = $('picker');
  const pupils = [...document.querySelectorAll('.pupil')];
  const EYE_CENTERS = [[122, 98], [178, 98]]; // in button-svg units

  let clip = null; // { url, name }
  let busy = false;
  let skip = null; // set while the clip plays: call it to stop early

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ------------------------------------------------------------ sounds */
  let ac = null;
  function audio() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone({ type = 'sine', from, to, dur, vol = 0.25, delay = 0, vibrato = 0 }) {
    const a = audio();
    const t = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vibrato) {
      const l = a.createOscillator();
      const lg = a.createGain();
      l.frequency.value = 18;
      lg.gain.value = vibrato;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise({ dur, from, to, vol = 0.2, q = 1.2 }) {
    const a = audio();
    const t = a.currentTime;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
  const sfx = {
    click: () => tone({ type: 'square', from: 900, to: 300, dur: 0.06, vol: 0.08 }),
    boing: () => tone({ from: 140, to: 520, dur: 0.45, vol: 0.3, vibrato: 40 }),
    whooshUp: () => noise({ dur: 0.45, from: 250, to: 2400, vol: 0.35 }),
    whooshDown: () => noise({ dur: 0.45, from: 2400, to: 250, vol: 0.3 }),
    screenOn: () => {
      tone({ type: 'triangle', from: 880, to: 880, dur: 0.08, vol: 0.12 });
      tone({ type: 'triangle', from: 1320, to: 1320, dur: 0.1, vol: 0.12, delay: 0.08 });
    },
  };

  /* -------------------------------------------------------------- rig
   * The hand, phone and arm live BEHIND the button for the whole show; the
   * sleeve always runs down behind the dome. "Coming to the front" is the hand
   * rising out from behind the button and growing toward you.
   * Untransformed, the rig's pivot (the palm) sits at (260, 320) in the
   * 520x760 window; the top of the dome is at y≈589. */
  const POSES = {
    landscape: {
      hidden: { x: 0, y: 640, s: 0.45, r: 0 },
      peek: { x: 0, y: 314, s: 0.5, r: -3 },
      rise: { x: 0, y: 186, s: 0.66, r: 4 },
      front: { x: 0, y: 158, s: 0.94, r: -2 },
    },
    portrait: {
      hidden: { x: 0, y: 700, s: 0.45, r: 0 },
      peek: { x: 0, y: 410, s: 0.5, r: -3 },
      rise: { x: 0, y: 196, s: 0.66, r: 4 },
      front: { x: 0, y: 158, s: 0.95, r: -2 },
    },
  };
  const tf = (p) => `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg) scale(${p.s})`;
  const with_ = (p, o) => Object.assign({}, p, o);
  const EASE = {
    outBack: 'cubic-bezier(.34,1.56,.64,1)',
    out: 'cubic-bezier(.2,.8,.25,1)',
    in: 'cubic-bezier(.55,0,1,.45)',
  };

  async function animate(el, frames, duration, easing = 'linear') {
    const a = el.animate(frames, { duration, easing, fill: 'forwards' });
    await a.finished;
    try { a.commitStyles(); } catch (_) { /* element may be hidden */ }
    a.cancel();
  }
  const moveRig = (poses, duration, easing) =>
    animate(rig, poses.map((p) => ({ transform: tf(p) })), duration, easing);

  /* ----------------------------------------------------------- button */
  const domeTo = (frames, duration, easing) => animate(dome, frames, duration, easing);
  const DOME_DOWN = 'translateY(15px) scale(1.07, .84)';
  const DOME_UP = 'translateY(0px) scale(1, 1)';

  async function pressDown() {
    button.classList.add('pressed');
    sfx.click();
    await domeTo([{ transform: DOME_UP }, { transform: DOME_DOWN }], 90, 'ease-in');
  }
  async function pressUp(fire) {
    if (fire) { sfx.boing(); burst(); }
    await domeTo(
      [
        { transform: DOME_DOWN },
        { transform: 'translateY(-12px) scale(.93, 1.12)', offset: 0.35 },
        { transform: 'translateY(4px) scale(1.04, .96)', offset: 0.7 },
        { transform: DOME_UP },
      ],
      420,
      'ease-out'
    );
    button.classList.remove('pressed');
  }
  // a happy little wobble (used instead of words to say "OK!")
  function nudge() {
    if (busy) return;
    return domeTo(
      [
        { transform: DOME_UP },
        { transform: 'translateY(-10px) rotate(-6deg)' },
        { transform: 'translateY(0px) rotate(5deg)' },
        { transform: 'translateY(-4px) rotate(-2deg)' },
        { transform: DOME_UP },
      ],
      560,
      'ease-in-out'
    );
  }

  /* --------------------------------------------------------- face/eyes */
  const setFace = (name) => button.classList.toggle('smug', name === 'smug');

  function lookAt(x, y) {
    if (button.classList.contains('pressed')) return;
    const r = button.getBoundingClientRect();
    const k = r.width / 300;
    pupils.forEach((p, i) => {
      const cx = r.left + EYE_CENTERS[i][0] * k;
      const cy = r.top + EYE_CENTERS[i][1] * k;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, dist / 140) * 7;
      p.setAttribute('transform', `translate(${(dx / dist) * m} ${(dy / dist) * m})`);
    });
  }
  (function blinkLoop() {
    setTimeout(async () => {
      if (!button.classList.contains('pressed')) {
        button.classList.add('blink');
        await sleep(110);
        button.classList.remove('blink');
        if (Math.random() < 0.25) {
          await sleep(140);
          button.classList.add('blink');
          await sleep(100);
          button.classList.remove('blink');
        }
      }
      blinkLoop();
    }, 2200 + Math.random() * 4200);
  })();

  /* ---------------------------------------------------------------- fx */
  function burst() {
    const cx = 260, cy = 590;
    for (let i = 0; i < 9; i++) {
      const ang = (-160 + (i * 140) / 8) * (Math.PI / 180);
      const el = document.createElement('div');
      el.className = 'spark';
      el.style.left = cx + Math.cos(ang) * 95 + 'px';
      el.style.top = cy + Math.sin(ang) * 60 + 'px';
      const deg = (ang * 180) / Math.PI + 90;
      fx.appendChild(el);
      el.animate(
        [
          { transform: `rotate(${deg}deg) translateY(0) scaleY(.3)`, opacity: 1 },
          { transform: `rotate(${deg}deg) translateY(-26px) scaleY(1)`, opacity: 1, offset: 0.5 },
          { transform: `rotate(${deg}deg) translateY(-44px) scaleY(.2)`, opacity: 0 },
        ],
        { duration: 380, easing: 'ease-out' }
      ).finished.then(() => el.remove());
    }
  }

  /* -------------------------------------------------------------- clip */
  function setClip(c) {
    clip = c;
    if (c) {
      video.src = c.url;
      video.load();
    } else {
      video.removeAttribute('src');
    }
  }

  function pickInBrowser() {
    return new Promise((resolve) => {
      picker.value = '';
      picker.onchange = () => {
        const f = picker.files && picker.files[0];
        resolve(f ? { url: URL.createObjectURL(f), name: f.name } : null);
      };
      picker.click();
      window.addEventListener('focus', () => setTimeout(() => { if (!picker.files.length) resolve(null); }, 400), { once: true });
    });
  }
  const chooseClip = () => (D ? D.chooseClip() : pickInBrowser());

  // resolves true once the video reaches readyState `need` (3 = can play)
  function waitForVideo(ms, need = 3) {
    if (!video.getAttribute('src')) return Promise.resolve(false);
    if (video.readyState >= need) return Promise.resolve(true);
    const ev = need <= 1 ? 'loadedmetadata' : 'canplay';
    return new Promise((resolve) => {
      const t = setTimeout(() => done(video.readyState >= Math.min(need, 2)), ms);
      const done = (ok) => {
        clearTimeout(t);
        video.removeEventListener(ev, onOk);
        video.removeEventListener('error', onErr);
        resolve(ok);
      };
      const onOk = () => done(true);
      const onErr = () => done(false);
      video.addEventListener(ev, onOk);
      video.addEventListener('error', onErr);
    });
  }

  function showMsg(html) {
    msg.innerHTML = html;
    msg.classList.add('show');
  }

  async function screenOn() {
    sfx.screenOn();
    await animate(flash, [{ opacity: 0 }, { opacity: 0.95 }, { opacity: 0 }], 260, 'ease-out');
    screenEl.classList.add('on');
  }
  async function screenOff() {
    screenEl.classList.remove('on');
    msg.classList.remove('show');
    await animate(flash, [{ opacity: 0 }, { opacity: 0.6 }, { opacity: 0 }], 160, 'ease-out');
  }

  function playClip() {
    return new Promise((resolve) => {
      let finished = false;
      let raf = 0;
      const tick = () => {
        if (video.duration) bar.style.width = (video.currentTime / video.duration) * 100 + '%';
        raf = requestAnimationFrame(tick);
      };
      const finish = () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(raf);
        video.removeEventListener('ended', finish);
        video.removeEventListener('error', onErr);
        video.pause();
        skip = null;
        screenEl.classList.remove('hit', 'clickable');
        resolve();
      };
      const onErr = async () => {
        if (finished) return;
        showMsg("Can't play that file!<br><small>Try an .mp4 or .webm</small>");
        await sleep(2400);
        finish();
      };
      video.addEventListener('ended', finish);
      video.addEventListener('error', onErr);
      skip = finish;
      screenEl.classList.add('hit', 'clickable');
      bar.style.width = '0%';
      try { video.currentTime = 0; } catch (_) {}
      video.muted = false;
      video.volume = 1;
      const p = video.play();
      if (p && p.catch) p.catch(onErr);
      raf = requestAnimationFrame(tick);
    });
  }

  /* --------------------------------------------------------- the show */
  async function show() {
    busy = true;
    button.classList.remove('hover');
    try {
      if (!clip) {
        const c = await chooseClip();
        if (!c) return;
        setClip(c);
      }
      // tall phone for vertical videos, sideways phone for wide ones
      await waitForVideo(1500, 1);
      const portrait = video.videoHeight > video.videoWidth * 1.05;
      rig.classList.toggle('portrait', portrait);
      const P = portrait ? POSES.portrait : POSES.landscape;

      // 1) the phone pokes up from behind the button
      rig.style.transform = tf(P.hidden);
      rig.classList.add('live');
      setFace('smug');
      sfx.whooshUp();
      await moveRig([P.hidden, P.peek], 520, EASE.outBack);

      // 2) a quick "look at this" wiggle
      await moveRig(
        [P.peek, with_(P.peek, { r: 7, y: P.peek.y - 8 }), with_(P.peek, { r: -7, y: P.peek.y - 4 }), P.peek],
        380,
        'ease-in-out'
      );

      // 3) the hand pushes up out of the back of the button...
      sfx.whooshUp();
      await moveRig([P.peek, P.rise], 300, EASE.out);
      // ...and comes forward, toward you
      await moveRig([P.rise, with_(P.front, { s: P.front.s * 1.03, r: P.front.r - 2 }), P.front], 560, EASE.out);

      // 4) screen on, play the clip
      const ready = await waitForVideo(4000);
      await screenOn();
      if (ready) {
        await playClip();
      } else {
        showMsg("Can't play that file!<br><small>Try an .mp4 or .webm</small>");
        await sleep(2400);
      }
      await screenOff();

      // 5) back down behind the button and gone
      await sleep(150);
      sfx.whooshDown();
      await moveRig([P.front, with_(P.front, { s: P.front.s * 1.03, y: P.front.y + 6 }), P.rise], 380, EASE.in);
      await moveRig([P.rise, P.peek], 220, EASE.out);
      await moveRig([P.peek, P.hidden], 360, EASE.in);
      rig.classList.remove('live');

      // the button is VERY pleased with itself
      await domeTo(
        [
          { transform: DOME_UP },
          { transform: 'rotate(-5deg)' },
          { transform: 'rotate(5deg)' },
          { transform: 'rotate(-3deg)' },
          { transform: DOME_UP },
        ],
        520,
        'ease-in-out'
      );
      await sleep(700);
      setFace('idle');
    } finally {
      busy = false;
    }
  }

  /* ------------------------------------------------- pointer handling */
  let down = null; // { x, y, dragging }

  hitArea.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    audio();
    down = { x: e.screenX, y: e.screenY, dragging: false };
    try { hitArea.setPointerCapture(e.pointerId); } catch (_) {}
    if (!busy) pressDown();
  });

  hitArea.addEventListener('pointermove', (e) => {
    if (!down || down.dragging || !D) return;
    if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > 6) {
      down.dragging = true;
      hitArea.classList.add('dragging');
      D.dragStart();
    }
  });

  const release = (e) => {
    if (!down) return;
    const wasDrag = down.dragging;
    down = null;
    hitArea.classList.remove('dragging');
    try { hitArea.releasePointerCapture(e.pointerId); } catch (_) {}
    if (wasDrag) D.dragEnd();
    if (busy) return;
    const fire = !wasDrag && e.type === 'pointerup';
    pressUp(fire).then(() => { if (fire && !busy) show(); });
  };
  hitArea.addEventListener('pointerup', release);
  hitArea.addEventListener('pointercancel', release);

  screenEl.addEventListener('click', () => { if (skip) skip(); });

  hitArea.addEventListener('contextmenu', async (e) => {
    e.preventDefault();
    if (D) { D.showMenu(); return; }
    if (busy) return;
    const c = await pickInBrowser();
    if (c) { setClip(c); nudge(); }
  });

  // hover face + click-through: only the painted button (and the phone while
  // it is playing) catch the mouse; the rest of the window lets clicks fall
  // through to the desktop.
  let overHit = null;
  function updateHover(target) {
    const over = !!(target && target.closest && target.closest('.hit'));
    if (over !== overHit) {
      overHit = over;
      if (D) D.setIgnoreMouse(!over && !down);
    }
    button.classList.toggle('hover', over && !busy && !down && !!target.closest('#button'));
  }
  document.addEventListener('mousemove', (e) => {
    updateHover(e.target);
    if (!D) lookAt(e.clientX, e.clientY);
  });
  document.addEventListener('mouseleave', () => updateHover(null));
  // The desktop shell streams the cursor position even while the window is
  // ignoring the mouse: it moves the eyes, and on Linux (where mouse moves
  // aren't forwarded) it is how we notice the mouse is over the button.
  if (D) {
    D.onCursor((p) => {
      lookAt(p.x, p.y);
      if (!down) updateHover(document.elementFromPoint(p.x, p.y));
    });
  }

  // drag a different video file onto the button to swap it in
  const isVideo = (f) => f && (/^video\//.test(f.type) || /\.(mp4|m4v|webm|mov|mkv|ogv|avi)$/i.test(f.name));
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!busy) button.classList.add('hover');
  });
  window.addEventListener('dragleave', () => button.classList.remove('hover'));
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    button.classList.remove('hover');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (!isVideo(f) || busy) return;
    const c = D ? await D.setClipFile(f) : { url: URL.createObjectURL(f), name: f.name };
    if (c) { setClip(c); nudge(); }
  });

  // commands from the tray / right-click menu
  if (D) {
    D.onCommand((cmd, data) => {
      if (cmd === 'play' && !busy) show();
      if (cmd === 'clip' && data) { setClip(data); nudge(); }
      if (cmd === 'nudge') nudge();
    });
  }

  /* ------------------------------------------------------------- start */
  (async () => {
    if (D) setClip(await D.getClip());
    else setClip({ url: '../media/clip.mp4', name: 'clip.mp4' });
  })();

  // handy for testing: __iwr.show(), __iwr.pose('front', 'portrait')
  window.__iwr = {
    show: () => !busy && show(),
    setClip,
    pose: (name, orient = 'landscape') => {
      rig.classList.toggle('portrait', orient === 'portrait');
      rig.classList.add('live');
      rig.style.transform = tf(POSES[orient][name]);
    },
  };
})();
