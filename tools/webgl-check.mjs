import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.setContent('<canvas id=c></canvas>');
console.log(await p.evaluate(() => !!document.getElementById('c').getContext('webgl2')));
await b.close();
