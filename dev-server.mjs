// Mini server pro náhled na počítači: node dev-server.mjs → http://localhost:4402
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const root = process.cwd();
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
