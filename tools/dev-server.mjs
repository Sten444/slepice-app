// Mini server pro náhled na počítači: node tools/dev-server.mjs → http://localhost:4402
// Servíruje složku public/, stejně jako to pak dělá Cloudflare.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml" };
const root = fileURLToPath(new URL("../public", import.meta.url));
const port = Number(process.env.PORT) || 4402;

// Zkušební API jen pro náhled: data drží v paměti, po restartu zmizí.
// Ostrá verze je v worker/index.js a ukládá do databáze D1.
const fakeDb = {};
function fakeApi(req, res) {
  const send = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
  };
  if (req.method === "GET") return send({ days: fakeDb });
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const { day, delta } = JSON.parse(raw || "{}");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (delta !== 1 && delta !== -1)) return send({ error: "Špatná data" }, 400);
    const next = (fakeDb[day] || 0) + delta;
    if (next > 0) fakeDb[day] = next; else delete fakeDb[day];
    send({ days: fakeDb });
  });
}

createServer(async (req, res) => {
  if (req.url.startsWith("/api/eggs")) return fakeApi(req, res);
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": (types[extname(file)] || "text/plain") + "; charset=utf-8" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Nenalezeno");
  }
}).listen(port, () => console.log(`Náhled běží na http://localhost:${port}`));
