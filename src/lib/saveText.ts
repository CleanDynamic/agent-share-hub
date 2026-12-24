/** One text file to the person's downloads, through an anchor and an object URL. */
export function saveText(text: string, name: string, type: string) {
  const blob = new Blob([text], { type });
  const objectUrl = typeof URL.createObjectURL === "function" ? URL.createObjectURL(blob) : null;
  const anchor = document.createElement("a");
  anchor.href = objectUrl ?? `data:${type};charset=utf-8,${encodeURIComponent(text)}`;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
}

/** Any file to the person's downloads. Nothing where the browser has no object URLs. */
export function saveBlob(blob: Blob, name: string) {
  const objectUrl = typeof URL.createObjectURL === "function" ? URL.createObjectURL(blob) : null;
  if (!objectUrl) return;
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
