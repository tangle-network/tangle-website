// Measure a public page's design with this computer's Chrome, headless, over the DevTools pipe. Node built-ins only.
import { spawn } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const [outDir, ...urls] = process.argv.slice(2);
// Lane copy of reference/teardown-20261214/measure.mjs: CHROME names the browser (a sandbox has no Mac Chrome); SHOTS=0 skips captures.
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "teardown-"));
const proc = spawn(chrome, ["--headless=new", "--remote-debugging-pipe", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--hide-scrollbars", "--window-size=1440,900", "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
const toC = proc.stdio[3], fromC = proc.stdio[4]; let id = 1, buf = Buffer.alloc(0); const wait = new Map(), subs = new Set();
fromC.on("data", (c) => { buf = Buffer.concat([buf, c]); let k; while ((k = buf.indexOf(0)) >= 0) { const m = JSON.parse(buf.subarray(0, k).toString()); buf = buf.subarray(k + 1); if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); } else for (const s of subs) s(m); } });
const cdp = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = id++; wait.set(i, { res, rej }); toC.write(JSON.stringify(sessionId ? { id: i, method, params, sessionId } : { id: i, method, params }) + "\0"); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const METRICS = `(() => {
 const vis = e => { const r=e.getBoundingClientRect(), s=getComputedStyle(e); return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&parseFloat(s.opacity)>0; };
 const own = e => [...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();
 const els=[...document.querySelectorAll('body *')].filter(e=>own(e).length>1&&vis(e));
 const fam={}, sizes={}, colors={}; let chars=0; const VH=900, W=innerWidth;
 for(const e of els){ const s=getComputedStyle(e), n=own(e).length; chars+=n; const f=s.fontFamily.split(',')[0].replace(/["']/g,'').trim(); fam[f]=(fam[f]||0)+n; const z=Math.round(parseFloat(s.fontSize)); sizes[z]=(sizes[z]||0)+n; colors[s.color]=(colors[s.color]||0)+n; }
 const top=(o,k)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([a,b])=>a+' '+Math.round(100*b/chars)+'%');
 const h1=document.querySelector('h1'), hs=h1&&getComputedStyle(h1);
 const y=e=>e.getBoundingClientRect().top+scrollY;
 const foldWords=els.filter(e=>y(e)<VH).map(own).join(' ').split(/\\s+/).filter(Boolean).length;
 const media=[...document.querySelectorAll('img,video,canvas,svg')].filter(vis).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName.toLowerCase(), area:r.width*r.height, top:r.top+scrollY, bottom:r.bottom+scrollY, w:r.width, h:r.height}});
 const foldMedia=media.filter(m=>m.top<VH&&m.area>150*150).map(m=>Math.min(m.w,W)*(Math.min(m.bottom,VH)-Math.max(m.top,0))).reduce((a,b)=>Math.max(a,b),0);
 const controls=[...document.querySelectorAll('a,button,input,select,textarea')].filter(vis);
 const pBody=[...document.querySelectorAll('p')].filter(vis).map(e=>Math.round(parseFloat(getComputedStyle(e).fontSize))); const mode=a=>{const c={};a.forEach(x=>c[x]=(c[x]||0)+1);return +Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||null};
 return {title:document.title.slice(0,70), screens:+(document.documentElement.scrollHeight/VH).toFixed(1), words:(document.body.innerText||'').trim().split(/\\s+/).length, foldWords, foldControls:controls.filter(e=>y(e)<VH).length, controls:controls.length,
  fonts:top(fam,3), nFonts:Object.keys(fam).length, sizes:top(sizes,6), nSizes:Object.keys(sizes).length, nTextColors:Object.keys(colors).length,
  h1:h1&&{text:h1.innerText.replace(/\\s+/g,' ').slice(0,70), px:Math.round(parseFloat(hs.fontSize)), weight:hs.fontWeight, family:hs.fontFamily.split(',')[0].replace(/["']/g,''), tracking:hs.letterSpacing, width:Math.round(h1.getBoundingClientRect().width)}, bodyPx:mode(pBody),
  bigMedia:media.filter(m=>m.area>300*300).length, video:media.filter(m=>m.tag==='video').length, canvas:media.filter(m=>m.tag==='canvas').length, foldMediaShare:+(foldMedia/(W*VH)).toFixed(2), animations:document.getAnimations?document.getAnimations().length:null};
})()`;
const out = [];
try {
  for (const url of urls) {
    const rec = { url };
    try {
      const { targetId } = await cdp("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
      const page = (m, p) => cdp(m, p, sessionId);
      await page("Page.enable"); await page("Runtime.enable");
      await page("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await page("Network.setUserAgentOverride", { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
      const loaded = new Promise((r) => { const s = (m) => { if (m.method === "Page.loadEventFired" && m.sessionId === sessionId) { subs.delete(s); r(); } }; subs.add(s); setTimeout(r, 20000); });
      await page("Page.navigate", { url }); await loaded; await sleep(2500);
      const ev = async (expression) => (await page("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
      await ev(`(async()=>{const H=()=>document.documentElement.scrollHeight;for(let y=0;y<Math.min(H(),30000);y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,120));}scrollTo(0,0);await new Promise(r=>setTimeout(r,600));})()`);
      Object.assign(rec, await ev(METRICS));
      const name = url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "-").replace(/-$/, "");
      if (process.env.SHOTS === "0") { await cdp("Target.closeTarget", { targetId }); out.push(rec); console.error("done", url); continue; }
      const H = Math.min(await ev("document.documentElement.scrollHeight"), 14000);
      const { data } = await page("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1440, height: H, scale: 0.5 } });
      fs.writeFileSync(path.join(outDir, name + "-full.png"), Buffer.from(data, "base64")); rec.shot = name + "-full.png";
      await cdp("Target.closeTarget", { targetId });
    } catch (e) { rec.error = e.message; }
    if (!out.includes(rec)) { out.push(rec); console.error("done", url, rec.error || ""); }
  }
} finally { fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(out, null, 1)); try { await cdp("Browser.close"); } catch {} try { proc.kill(); } catch {} try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }
process.exit(0);
