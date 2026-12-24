// LP-10: "Download n files", in the browser: the group's files in their folders with the README, as one zip. A file kept as an upload is
// fetched through the signed media path and cleaned as the rest were. Resolves the names of the files that could not be fetched.

import { isReadableAsText } from "@/lib/secrets/scan";
import { saveBlob } from "@/lib/saveText";

import { cleanText, slugOf, withoutState, type GroupCopy } from "./groupCopy";
import { mediaBytes } from "./promptDownload";
import { writeZip, type ZipEntry } from "./zip";

type Load = (mediaId: string) => Promise<Uint8Array | null>;

/** Its bytes, with keys, the builder's home folder and earlier task state taken out where it is text. */
function cleaned(path: string, data: Uint8Array): Uint8Array {
  if (!isReadableAsText({ name: path, type: "", size: 0 })) return data;
  return new TextEncoder().encode(withoutState(path, cleanText(path, new TextDecoder().decode(data))).text);
}

export async function groupZip(copy: Pick<GroupCopy, "files">, load: Load = mediaBytes): Promise<{ zip: Uint8Array; missing: string[] }> {
  const read = await Promise.all(copy.files.map(async ({ path, text, mediaId }): Promise<ZipEntry | string> => {
    if (text !== null) return { path, data: new TextEncoder().encode(text) };
    const data = mediaId ? await load(mediaId).catch(() => null) : null;
    return data ? { path, data: cleaned(path, data) } : path;
  }));
  return { zip: writeZip(read.flatMap((one) => (typeof one === "string" ? [] : [one]))), missing: read.flatMap((one) => (typeof one === "string" ? [one] : [])) };
}

export async function downloadGroup(copy: GroupCopy): Promise<string[]> {
  const { zip, missing } = await groupZip(copy);
  saveBlob(new Blob([zip as unknown as BlobPart], { type: "application/zip" }), `${slugOf(copy.name)}.zip`);
  return missing;
}
