// Mini server pro náhled na počítači: node tools/dev-server.mjs → http://localhost:4402
// - soubory ze složky public/ posílá stejně jako Cloudflare
// - /api/... posílá do OPRAVDOVÉHO Workeru (worker/index.js)
// - místo databáze D1 použije SQLite v paměti (D1 je uvnitř taky SQLite)
//   Data po restartu zmizí, je to jen na zkoušení.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const root = fileURLToPath(new URL("../public", import.meta.url));
const port = Number(process.env.PORT) || 4402;

// ---- Falešná D1: stejné metody jako na Cloudflare (prepare → bind → first/all/run)
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
const DB = {
  prepare(sql) {
    let args = [];
    const stmt = {
      bind: (...a) => ((args = a), stmt),
      first: async () => {
        const row = sqlite.prepare(sql).get(...args);
        return row ? { ...row } : null;
      },
      all: async () => ({ results: sqlite.prepare(sql).all(...args).map((r) => ({ ...r })) }),
      run: async () => ({ meta: { changes: sqlite.prepare(sql).run(...args).changes } }),
    };
    return stmt;
  },
};
// Pro testování z prohlížeče: /dev/sql?q=... spustí SQL (jen tady, ne na Cloudflare)
function devSql(url, res) {
  const out = sqlite.prepare(url.searchParams.get("q")).all();
  res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(out));
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    if (url.pathname === "/dev/sql") return devSql(url, res);
    if (url.pathname.startsWith("/api/")) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(url, {
        method: req.method, headers: req.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const response = await worker.fetch(request, { DB });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(Buffer.from(await response.arrayBuffer()));
    }
  } catch (err) {
    console.error(err);
    return res.writeHead(500).end(String(err));
  }

  let path = decodeURIComponent(url.pathname);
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
