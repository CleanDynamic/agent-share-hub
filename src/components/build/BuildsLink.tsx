/* CN-03 H16: a harness's or a model's name, already on the page, as a link to Builds filtered by it. Only the underline is added: the
   words keep their element's type and colour. A name with no filter to open stays plain words. */

import type { ReactNode } from "react";
import { Link, useInRouterContext } from "react-router-dom";

import { BUILDS_LINK_COPY, harnessHref, modelHref } from "@/lib/build/buildsLinks";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";

export function BuildsLink({ kind, name, testId, children }: { kind: "harness" | "model"; /** The name as stored (a model's id or its words). */ name: string; testId?: string; /** The words drawn; absent, `name`. */ children?: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  /* A window or a head drawn outside the site's router (a test, a dev page) links by address. */
  const routed = useInRouterContext();
  const to = kind === "harness" ? harnessHref(name) : modelHref(name);
  if (!to) return <>{children ?? name}</>;
  const shown = typeof children === "string" ? children : name;
  const props = {
    title: kind === "harness" ? BUILDS_LINK_COPY.harness(shown) : BUILDS_LINK_COPY.model(shown),
    "data-testid": testId,
    onClick: (event: { stopPropagation: () => void }) => event.stopPropagation(),
    ...handlers,
    style: { color: "inherit", font: "inherit", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: 4, ...ring(state.focusVisible) },
  };
  return routed ? (
    <Link to={to} {...props}>
      {children ?? name}
    </Link>
  ) : (
    <a href={to} {...props}>
      {children ?? name}
    </a>
  );
}
