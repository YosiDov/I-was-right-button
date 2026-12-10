// Renders the button from src/index.html into a 600px PNG (assets/_icon600.png).
// The icon files in assets/ were made from it. Needs Playwright:
//   node scripts/make-icons.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const root = path.join(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  await page.goto('file://' + path.join(root, 'src', 'index.html'));
  await page.waitForTimeout(500);
  await page.addStyleTag({ content: `
    #rigWrap, #bubble, #fx, .shadow { display: none !important; }
    #stage { width: 600px; height: 600px; }
    #button { left: 0 !important; top: 0 !important; width: 600px; height: 600px; }
  ` });
  await page.evaluate(() => {
    const svg = document.querySelector('#button svg');
    svg.setAttribute('viewBox', '14 28 272 272');
    svg.setAttribute('width', 600);
    svg.setAttribute('height', 600);
    document.querySelectorAll('.pupil').forEach((el) => el.setAttribute('transform', 'translate(0 0)'));
  });
  const png = await page.locator('#button svg').screenshot({ omitBackground: true });
  fs.writeFileSync(path.join(root, 'assets', '_icon600.png'), png);
  await browser.close();
})();
