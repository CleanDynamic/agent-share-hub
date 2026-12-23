// CN-12: the weekly email's words. Pure, so a test reads them. Text only: no picture, no tracking, and the way to stop it.

export interface WeeklyBuild {
  slug: string;
  title: string | null;
  comments: number;
  rebuilds: number;
}

export const WEEKLY_SUBJECT = "What changed in the builds you watch";

const counted = (n: number, one: string): string | null => (n > 0 ? `${n} new ${one}${n === 1 ? "" : "s"}` : null);

export function weeklyText(builds: readonly WeeklyBuild[], site: string): string {
  const rows = builds.map((build) => {
    const said = [counted(build.comments, "comment"), counted(build.rebuilds, "rebuild")].filter(Boolean).join(", ");
    // A title is someone's words: one line of it, so it can't add lines of its own to the email.
    const title = (build.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || "Untitled build";
    return `${title}: ${said}\n${site}/b2/${encodeURIComponent(build.slug)}`;
  });
  return [WEEKLY_SUBJECT, "", rows.join("\n\n"), "", `You asked for this email once a week. Turn it off: ${site}/settings/notifications`].join("\n");
}
