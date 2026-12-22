// UX-09 P10: the titles and descriptions SeoHead gives the OpenBuilds pages. Pure, so each is tested without a page.
//
// The section's own page is `OpenBuilds`, which SeoHead gives the site's suffix once (UX-14). A space and a topic carry their own name or
// heading first.

import { plainWords } from "@/lib/references/references";
import { splitPost } from "@/components/post/postCardModel";
import { SITE_NAME } from "@/lib/site";

export interface PageSeo {
  title: string;
  description: string;
}

/** How much of a topic's text its description carries. */
export const TOPIC_DESCRIPTION_MAX = 150;

export const OPENBUILDS_SEO: PageSeo = {
  title: "OpenBuilds",
  description: "Start a post with anything, reply with anything. Spaces are made and run by the people in them.",
};

/** A space: `<name> · OpenBuilds.ai`, with its own description. */
export function spaceSeo(space: { name: string; description: string } | null): PageSeo {
  return { title: `${space?.name ?? "Space"} · ${SITE_NAME}`, description: space?.description || "A space on OpenBuilds." };
}

/** A topic: `<heading> · OpenBuilds.ai`, with the first 150 characters of its text (the heading when it has none). */
export function topicSeo(topic: { body: string } | null): PageSeo {
  if (!topic) return { title: `Post · ${SITE_NAME}`, description: "A post on OpenBuilds." };
  const { heading, text } = splitPost(topic);
  return { title: `${heading || "Post"} · ${SITE_NAME}`, description: plainWords(text).slice(0, TOPIC_DESCRIPTION_MAX) || heading || "A post on OpenBuilds." };
}
