// Publisher box: serves the newest build (a self-playing demo), the overlay
// pages and the session timeline. Holds no credentials. POST /ingest takes
// upload-sized traffic from the broadcast box and throws it away, counting
// bytes, so the rehearsal can see whether that upload shows as data out.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const root = new URL(".", import.meta.url).pathname;
const port = Number(process.env.PORT || 8080);
const types = { ".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript" };
let ingestBytes = 0;
let ingestPosts = 0;

createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  const url = new URL(req.url, "http://x");
  if (req.method === "POST" && url.pathname === "/ingest") {
    req.on("data", (c) => { ingestBytes += c.length; });
    req.on("end", () => { ingestPosts += 1; res.end("ok"); });
    return;
  }
  if (url.pathname === "/ingest-stats") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ ingestBytes, ingestPosts }));
  }
  const name = url.pathname === "/" ? "game.html" : url.pathname.slice(1);
  const file = join(root, name.replace(/\.\.+/g, ""));
  if (!existsSync(file)) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
}).listen(port, "0.0.0.0", () => console.log(`publisher on ${port}`));
