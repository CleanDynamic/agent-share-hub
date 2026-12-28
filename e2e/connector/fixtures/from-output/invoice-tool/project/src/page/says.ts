import { MAX_MB } from "../config.ts";

/** Every word on the page. */
export const SAYS = {
  title: "Invoice desk",
  drop: "Drop invoices here, or choose files",
  empty: "Nothing yet. Drop an invoice above to start.",
  reading: "Reading…",
  added: "Added",
  duplicate: "Already in the sheet",
  failed: "We couldn't read this one. Try again, or type it in.",
  again: "Try again",
  download: "Download this month",
  tooMany: "Ten at a time, please.",
  tooBig: `That file is over ${MAX_MB} MB.`,
  wrongType: "Only PDF, PNG or JPG.",
};
