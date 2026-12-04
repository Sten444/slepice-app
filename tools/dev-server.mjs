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

createServer(async (req, res) => {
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
