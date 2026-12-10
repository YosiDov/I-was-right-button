// Builds the downloadable apps into dist/.
//
//   node scripts/build.js [win] [mac] [linux] [--clip path/to/video.mp4] [--out folder]
//
// With no platform named, builds all three. --clip bundles a different video
// as the built-in one (default: media/clip.mp4). --out puts the files
// somewhere other than dist/.
//
// Output (in dist/):
//   I-Was-Right-Button-Setup.exe              Windows installer (needs makensis)
//   I-Was-Right-Button-Windows-Portable.zip   Windows, no install
//   I-Was-Right-Button-macOS-AppleSilicon.zip macOS on M1/M2/M3/M4 Macs
//   I-Was-Right-Button-macOS-Intel.zip        macOS on Intel Macs
//   I-Was-Right-Button-Linux.AppImage         Linux, any distro
//   I-Was-Right-Button-Linux.deb              Debian / Ubuntu / Mint
//   I-Was-Right-Button-Linux.tar.gz           Linux, plain folder
//
// Works best on Linux or macOS (the Mac zips keep their symlinks there).
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const { packager } = require('@electron/packager');

const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const PRODUCT = pkg.productName;
const APP_ID = 'com.iwasright.button';

/* --------------------------------------------------------------- args */
const args = process.argv.slice(2);
let clip = path.join(root, 'media', 'clip.mp4');
let dist = path.join(root, 'dist');
const wanted = new Set();
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--clip') clip = path.resolve(args[++i]);
  else if (args[i] === '--out') dist = path.resolve(args[++i]);
  else if (['win', 'mac', 'linux'].includes(args[i])) wanted.add(args[i]);
  else if (args[i] === 'all') ['win', 'mac', 'linux'].forEach((p) => wanted.add(p));
  else throw new Error('unknown argument: ' + args[i]);
}
if (!wanted.size) ['win', 'mac', 'linux'].forEach((p) => wanted.add(p));
if (!fs.existsSync(clip)) throw new Error('video not found: ' + clip);
const work = path.join(dist, 'work');

/* ------------------------------------------------------------ helpers */
const has = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd]).status === 0;
const run = (cmd, argv, cwd) => execFileSync(cmd, argv, { cwd, stdio: 'inherit' });
const mb = (f) => (fs.statSync(f).size / 1048576).toFixed(1) + ' MB';
const made = [];

// packager's temp folders are private (0700): open them up so every user on
// the machine can run the app once it's installed or unzipped
function fixPerms(p) {
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    fs.chmodSync(p, 0o755);
    for (const f of fs.readdirSync(p)) fixPerms(path.join(p, f));
  } else {
    fs.chmodSync(p, st.mode & 0o100 ? 0o755 : 0o644);
  }
}

function stripLocales(dir) {
  // the app is English only: drop Chromium's other UI translations (~45 MB)
  const loc = path.join(dir, 'locales');
  if (!fs.existsSync(loc)) return;
  for (const f of fs.readdirSync(loc)) if (f !== 'en-US.pak') fs.rmSync(path.join(loc, f));
}

// zip `folder` so it appears in the zip under its own name
function zipFolder(folder, zipPath) {
  fs.rmSync(zipPath, { force: true });
  if (process.platform === 'win32') {
    run('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path "${folder}" -DestinationPath "${zipPath}"`]);
  } else if (process.platform === 'darwin' && folder.endsWith('.app')) {
    run('ditto', ['-c', '-k', '--keepParent', folder, zipPath]);
  } else {
    run('zip', ['-qry9', zipPath, path.basename(folder)], path.dirname(folder)); // -y keeps symlinks
  }
  made.push(zipPath);
}

function freshDir(d) {
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d, { recursive: true });
  return d;
}

/* ------------------------------------------------------------- common */
fs.mkdirSync(dist, { recursive: true });
freshDir(work);
const clipStage = freshDir(path.join(work, 'clip'));
const clipFile = path.join(clipStage, 'clip' + path.extname(clip).toLowerCase());
fs.copyFileSync(clip, clipFile);

// project files that don't belong in the app (paths as packager gives them: /scripts/...)
const SKIP = [
  /^\/dist($|\/)/, /^\/scripts($|\/)/, /^\/media($|\/)/, /^\/docs($|\/)/,
  /^\/node_modules($|\/)/, /^\/\.git/, /^\/\.github($|\/)/, /\.(zip|gif|md)$/,
  /^\/package-lock\.json$/, // (packager's own defaults don't apply to an ignore function)
];

const common = {
  dir: root,
  name: PRODUCT,
  appVersion: pkg.version,
  appCopyright: 'MIT License',
  overwrite: true,
  asar: true,
  prune: true,
  extraResource: [clipFile], // -> resources/clip.mp4 next to the app
  ignore: (p) => {
    if (!p) return false;
    const full = path.join(root, p);
    return SKIP.some((r) => r.test(p)) || full === dist || full.startsWith(dist + path.sep);
  },
};

/* ------------------------------------------------------------ windows */
async function buildWindows() {
  const out = freshDir(path.join(work, 'win'));
  const [dir] = await packager({
    ...common,
    out,
    platform: 'win32',
    arch: 'x64',
    executableName: PRODUCT,
    icon: path.join(root, 'assets', 'icon.ico'),
    win32metadata: {
      CompanyName: PRODUCT,
      FileDescription: PRODUCT,
      ProductName: PRODUCT,
      InternalName: 'IWasRightButton',
      OriginalFilename: PRODUCT + '.exe',
    },
  });
  stripLocales(dir);
  fixPerms(dir);
  fs.copyFileSync(path.join(root, 'HOW-TO-USE.txt'), path.join(dir, 'HOW-TO-USE.txt'));
  const named = path.join(out, PRODUCT);
  fs.renameSync(dir, named);

  zipFolder(named, path.join(dist, 'I-Was-Right-Button-Windows-Portable.zip'));

  if (has('makensis')) {
    const setup = path.join(dist, 'I-Was-Right-Button-Setup.exe');
    run('makensis', [
      '-V2',
      `-DSRCDIR=${named}`,
      `-DOUTFILE=${setup}`,
      `-DICON=${path.join(root, 'assets', 'icon.ico')}`,
      `-DVERSION=${pkg.version}`,
      path.join(__dirname, 'installer.nsi'),
    ]);
    made.push(setup);
  } else {
    console.warn('! makensis (NSIS) not found: skipping the Windows installer');
  }
}

/* -------------------------------------------------------------- macOS */
async function buildMac() {
  for (const [arch, label] of [['arm64', 'AppleSilicon'], ['x64', 'Intel']]) {
    const out = freshDir(path.join(work, 'mac-' + arch));
    const [dir] = await packager({
      ...common,
      out,
      platform: 'darwin',
      arch,
      icon: path.join(root, 'assets', 'icon.icns'),
      appBundleId: APP_ID,
      appCategoryType: 'public.app-category.entertainment',
      extendInfo: { LSUIElement: true }, // no Dock icon: it's a desktop widget
    });
    const app = path.join(dir, PRODUCT + '.app');
    fixPerms(app);
    // Ad-hoc sign when building on a Mac, so Apple Silicon runs it without fuss.
    if (process.platform === 'darwin') run('codesign', ['--force', '--deep', '--sign', '-', app]);
    zipFolder(app, path.join(dist, `I-Was-Right-Button-macOS-${label}.zip`));
  }
}

/* -------------------------------------------------------------- linux */
async function buildLinux() {
  const out = freshDir(path.join(work, 'linux'));
  const [dir] = await packager({
    ...common,
    out,
    platform: 'linux',
    arch: 'x64',
    executableName: 'i-was-right-button',
    icon: path.join(root, 'assets', 'icon.png'),
  });
  stripLocales(dir);
  fixPerms(dir);

  const builder = require('electron-builder');
  const linuxOut = path.join(work, 'linux-out');
  await builder.build({
    projectDir: root,
    prepackaged: dir,
    linux: ['AppImage', 'deb', 'tar.gz'],
    x64: true,
    publish: 'never',
    config: {
      appId: APP_ID,
      productName: PRODUCT,
      directories: { output: linuxOut },
      linux: {
        executableName: 'i-was-right-button',
        icon: path.join(root, 'assets', 'icon.png'),
        category: 'Game',
        synopsis: 'A cartoon desktop button that plays "I was right"',
        description: pkg.description,
        maintainer: 'YosiDov <yosidov@users.noreply.github.com>',
        artifactName: 'I-Was-Right-Button-Linux.${ext}',
        desktop: { entry: { StartupWMClass: PRODUCT } },
      },
    },
  });
  for (const ext of ['AppImage', 'deb', 'tar.gz']) {
    const f = path.join(linuxOut, `I-Was-Right-Button-Linux.${ext}`);
    const dest = path.join(dist, path.basename(f));
    fs.copyFileSync(f, dest);
    made.push(dest);
  }
}

/* --------------------------------------------------------------- main */
(async () => {
  console.log(`Building ${[...wanted].join(', ')} with video: ${clip}`);
  if (wanted.has('win')) await buildWindows();
  if (wanted.has('mac')) await buildMac();
  if (wanted.has('linux')) await buildLinux();
  fs.rmSync(work, { recursive: true, force: true });
  console.log('\nDone:');
  for (const f of made) console.log('  ' + path.relative(root, f).padEnd(52) + mb(f));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
