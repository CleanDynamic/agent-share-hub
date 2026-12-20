/* CN-01 L3: the old content address (`/content/:id`, and `/b/:id` for a post) lands on the build's page, `/b2/<slug>`.
   The address names a build (by slug or id) or the legacy post a build was made from (`builds.source_content_item_id`).
   With no build behind it, the old post page still draws it. */

import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useLocation, useParams } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";

async function slugOf(key: string): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- source_content_item_id is not in the generated types
  const builds = (supabase as any).from("builds");
  for (const column of ["slug", "id", "source_content_item_id"]) {
    const { data } = await builds.select("slug").eq(column, key).limit(1).maybeSingle();
    if (data?.slug) return data.slug as string;
  }
  return null;
}

// A post with no build behind it (an old blog post) keeps its own page.
const ContentDetail = lazy(() => import("@/pages/ContentDetail"));

export default function ContentRedirect() {
  const { id = "" } = useParams<{ id: string }>();
  const { hash } = useLocation();
  const { data: slug, isLoading } = useQuery({ queryKey: ["content_address_slug", id], queryFn: () => slugOf(id), enabled: !!id });

  if (isLoading) {
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-4">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (!slug) {
    return (
      <Suspense fallback={null}>
        <ContentDetail />
      </Suspense>
    );
  }
  return <Navigate to={{ pathname: `/b2/${slug}`, hash }} replace />;
}
