import { execFileSync } from "node:child_process";

const LINE_CONFIDENCE = 61;

/** Text from a scan, by tesseract, leaving out lines it was unsure of. */
export function textFromScan(path: string): string {
  const table = execFileSync("tesseract", [path, "stdout", "--psm", "6", "tsv"], { encoding: "utf8" });
  return table.split("\n").map((line) => line.split("\t")).filter((cells) => Number(cells[10]) > LINE_CONFIDENCE).map((cells) => cells[11]).join(" ");
}
