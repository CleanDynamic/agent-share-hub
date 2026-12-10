// SW-09: the one call to `describe-step`. Only made when Describe it is on (`describeItOn`) and a builder presses Fill in from this.
//
// The text has already been through `preparedDescription` (keys taken out). What comes back is checked again (`checkFound`)
// before a window sees it. A failure is one plain line for under the text box, never the function's own wording about secrets.

import { supabase } from "@/integrations/supabase/client";

import { DESCRIBE_IT_COPY, checkFound, type DescribeCall, type DescribeKind, type DescribeOutcome } from "./describeIt";

/** The status and `{ error }` of a function that answered with an error, when it did. */
async function errorOf(error: unknown): Promise<{ status: number | null; message: string | null }> {
  const response = (error as { context?: unknown })?.context as Response | undefined;
  if (!response || typeof response.status !== "number") return { status: null, message: null };
  try {
    const body = (await response.json()) as { error?: unknown };
    return { status: response.status, message: typeof body?.error === "string" && body.error.trim() ? body.error : null };
  } catch {
    return { status: response.status, message: null };
  }
}

export const describeStepCall: DescribeCall = async (kind: DescribeKind, text: string): Promise<DescribeOutcome> => {
  try {
    const { data, error } = await supabase.functions.invoke("describe-step", { method: "POST", body: { kind, text } });
    if (error) {
      const { status, message } = await errorOf(error);
      if (status === 503) return { ok: false, line: DESCRIBE_IT_COPY.notSetUp };
      // The limit's own line is written for the builder ("You have described 20 steps this hour…").
      if (status === 429 && message) return { ok: false, line: message };
      return { ok: false, line: DESCRIBE_IT_COPY.failed };
    }
    const found = checkFound(kind, (data as { answers?: unknown } | null)?.answers);
    return { ok: true, found };
  } catch {
    return { ok: false, line: DESCRIBE_IT_COPY.failed };
  }
};
