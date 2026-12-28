// datasetViewerCopy: every word the dataset viewer says that the site does not already say elsewhere (VW-07). "Sent with Step 4" is
// STEP_GROUP_COPY's and a dataset's use DATASET_USE_LABEL's. Sentence case, no em dashes.

export const DATASET_VIEWER_COPY = {
  close: "Close",
  previous: "Previous dataset",
  next: "Next dataset",
  panel: "The dataset",
  /** The table's name: "Sample rows of Client estates". */
  sample: (name: string) => `Sample rows of ${name}`,
  /** The heading over the row numbers, read and not drawn. */
  row: "Row",
  madeBy: (number: string) => `Made by Step ${number}`,
  step: (number: string) => `Step ${number}`,
  noStep: "Dataset",
  source: "Source",
  terms: "Terms",
  use: "Use",
  download: "Download",
  copy: "Copy",
  copyFailed: "The rows didn't copy.",
} as const;
