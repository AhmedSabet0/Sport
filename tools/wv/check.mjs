// Temporary: how do image search pages look in a phone-sized web view after scrolling to the first image?
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const UA = 'Mozilla/5.0 (Linux; Android 15; SM-A556E Build/AP3A.240905.015; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36';
const SCROLL = `(function(){function go(){var imgs=Array.prototype.slice.call(document.images);for(var i=0;i<imgs.length;i++){var r=imgs[i].getBoundingClientRect();if(r.width>=90&&r.height>=60&&r.top+window.scrollY>80){window.scrollTo(0,r.top+window.scrollY-6);return true;}}return false;}var n=0;var t=setInterval(function(){if(go()||++n>20)clearInterval(t);},250);})();`;
const engines = {
  google: (q) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
  bing: (q) => `https://www.bing.com/images/search?q=${encodeURIComponent(q)}`,
  ddg: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`,
};
const queries = ['Ab Crunch Machine gym machine', 'Pendulum Squat gym machine', 'Rotary Torso Machine gym machine'];
mkdirSync('wv-check', { recursive: true });
const browser = await chromium.launch();
for (const [name, url] of Object.entries(engines)) {
  for (const [i, q] of queries.entries()) {
    const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 345, height: 345 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true, locale: 'en-US' });
    const page = await ctx.newPage();
    try {
      await page.goto(url(q), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `wv-check/${name}-${i}-top.png` });
      await page.evaluate(SCROLL);
      await page.waitForTimeout(3000);
      await page.screenshot({ path: `wv-check/${name}-${i}-scrolled.png` });
      console.log(name, i, 'ok', page.url().slice(0, 100), await page.title());
    } catch (e) {
      console.log(name, i, 'failed', String(e).slice(0, 200));
    }
    await ctx.close();
  }
}
await browser.close();
