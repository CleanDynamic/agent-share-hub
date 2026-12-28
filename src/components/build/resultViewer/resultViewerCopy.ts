// resultViewerCopy: every word the live result viewer says that the site does not already say elsewhere (VW-04). Sentence case, no em dashes.

export const RESULT_VIEWER_COPY = {
  close: "Close",
  previous: "Previous result",
  next: "Next result",
  panel: "The result",
  context: (step: string | null) => (step ? `Deployed by Step ${step}` : "Result"),
  live: "Live",
  widths: "The width of the app",
  desktop: "Desktop",
  phone: "Phone",
  open: "Open",
  openTab: "Open in a new tab",
  refused: "This site can't be shown here.",
  pictureOf: (name: string) => `A picture of ${name}`,
} as const;
