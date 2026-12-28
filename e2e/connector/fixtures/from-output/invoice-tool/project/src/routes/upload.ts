import { MAX_FILES, MAX_MB } from "../config.ts";
import { SAYS } from "../page/says.ts";
import { take } from "../take.ts";

const TYPES = ["application/pdf", "image/png", "image/jpeg"];

export async function upload(request: Request): Promise<Response> {
  const files = (await request.formData()).getAll("invoice").filter((one): one is File => one instanceof File);
  if (files.length > MAX_FILES) return Response.json({ say: SAYS.tooMany }, { status: 400 });
  if (files.some((file) => !TYPES.includes(file.type))) return Response.json({ say: SAYS.wrongType }, { status: 400 });
  if (files.some((file) => file.size > MAX_MB * 1024 * 1024)) return Response.json({ say: SAYS.tooBig }, { status: 400 });
  for (const file of files) take(file.name, file.type, Buffer.from(await file.arrayBuffer()));
  return Response.json({ taken: files.length });
}
