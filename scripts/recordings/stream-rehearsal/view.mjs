// Read-only terminal view served from the terminal box (no credentials).
// Stand-in for the Sandbox watch page, which refused this rehearsal's plain
// (non-agent) terminal: see MEASURES.md. It streams the scripted session's raw
// bytes (/tmp/session.out) to an xterm.js page over server-sent events. There
// is no input path. Like the watch page, the raw text reaches the browser.
//   node view.mjs  (serves on PORT, default 8091; needs ./xterm/ from npm pack)
import { createServer } from "node:http";
import { readFileSync, statSync, openSync, readSync, existsSync } from "node:fs";

const port = Number(process.env.PORT || 8091);
const OUT = process.env.SESSION_OUT || "/tmp/session.out";
const dir = new URL(".", import.meta.url).pathname;
const page = `<!doctype html><html><head><meta charset="utf-8"><title>terminal</title>
<link rel="stylesheet" href="xterm.css"><style>html,body{margin:0;height:100%;background:#0d1117}
#t{padding:6px}</style></head><body><div id="t"></div><script src="xterm.js"></script><script>
const q = new URLSearchParams(location.search); const fs = Number(q.get('fs') || 15);
const term = new Terminal({cols:Number(q.get('cols')||100), rows:Number(q.get('rows')||30), fontSize:fs, fontFamily:'DejaVu Sans Mono, monospace', disableStdin:true,
  theme:{background:'#0d1117'}, convertEol:false, scrollback:200});
term.open(document.getElementById('t')); window.term = term;
const es = new EventSource('stream');
es.onmessage = (m) => { const b = atob(m.data); const u = new Uint8Array(b.length); for (let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); term.write(u); };
</script></body></html>`;

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/stream") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    let pos = 0;
    // a new viewer gets the last 64 KiB, then live bytes
    try { pos = Math.max(0, statSync(OUT).size - 65536); } catch {}
    const timer = setInterval(() => {
      if (!existsSync(OUT)) return;
      const size = statSync(OUT).size;
      if (size < pos) pos = 0;
      if (size > pos) {
        const fd = openSync(OUT, "r");
        const buf = Buffer.alloc(Math.min(size - pos, 65536));
        const n = readSync(fd, buf, 0, buf.length, pos);
        pos += n;
        res.write(`data: ${buf.subarray(0, n).toString("base64")}\n\n`);
      } else res.write(": keepalive\n\n");
    }, 100);
    req.on("close", () => clearInterval(timer));
    return;
  }
  const files = { "/xterm.js": ["xterm/package/lib/xterm.js", "text/javascript"], "/xterm.css": ["xterm/package/css/xterm.css", "text/css"] };
  if (files[url.pathname]) {
    res.setHeader("Content-Type", files[url.pathname][1]);
    return res.end(readFileSync(dir + files[url.pathname][0]));
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(page);
}).listen(port, "0.0.0.0", () => console.log(`view on ${port}`));
