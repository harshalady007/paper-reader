// Renders the app icon (open book on paper) to PNGs. Usage: node tools/make_icons.mjs
import { chromium } from 'playwright';
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#F4F1EA"/>
<g transform="translate(256 262) scale(${(512 - pad * 2) / 512}) translate(-256 -262)" fill="none" stroke="#1A1A1A" stroke-width="18" stroke-linejoin="round" stroke-linecap="round">
<path d="M256 150 C210 118 150 112 96 122 V372 C150 362 210 368 256 400 C302 368 362 362 416 372 V122 C362 112 302 118 256 150 Z" fill="#F4F1EA"/>
<path d="M256 150 V400"/>
<path d="M132 176 C168 170 202 174 226 186 M132 222 C168 216 202 220 226 232 M132 268 C168 262 202 266 226 278 M286 186 C310 174 344 170 380 176 M286 232 C310 220 344 216 380 222 M286 278 C310 266 344 262 380 268" stroke-width="10" opacity=".55"/>
</g></svg>`;
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [['icon-192', 192, 40], ['icon-512', 512, 40], ['maskable-512', 512, 110]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(pad)}`);
  await p.screenshot({ path: `icons/${name}.png` });
}
await b.close();
console.log('icons written');
