import { createServer } from "node:http";
import { Readable } from "node:stream";
import { PORT } from "./config.ts";
import { entries, tidy } from "./lib/store.ts";
import { PAGE } from "./page/page.ts";
import { download } from "./routes/download.ts";
import { upload } from "./routes/upload.ts";
import { again } from "./take.ts";

async function answer(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const does = `${request.method} ${pathname}`;
  if (does === "GET /") return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (does === "GET /entries") return Response.json(entries);
  if (does === "GET /download") return download();
  if (does === "POST /upload") return upload(request);
  if (does.startsWith("POST /again/")) return new Response(null, { status: again(pathname.slice(7)) ? 204 : 404 });
  return new Response("Not found", { status: 404 });
}

tidy();
setInterval(tidy, 86_400_000);
createServer(async (req, res) => {
  const body = req.method === "POST" ? (Readable.toWeb(req) as ReadableStream) : undefined;
  const request = new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers as HeadersInit, body, duplex: "half" } as RequestInit);
  const response = await answer(request).catch(() => new Response("Something went wrong", { status: 500 }));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}`));
