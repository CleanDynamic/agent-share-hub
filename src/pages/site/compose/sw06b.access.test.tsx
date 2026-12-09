// SW-06b P1: access names in sentence case. The eleven display labels are sentence case where the list is defined; the stored keys
// are not touched. The build page, the review and the composer's list say the same string, and the grid saves what it always did.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tileView } from "@/dev/fixtures/detailsKinds";
import { ACCESS_LABEL, ACCESS_SYSTEMS, type AccessEntry } from "@/lib/build/sessionAccess";
import { sessionDetailLines } from "@/lib/build/sessionFacts";
import { sessionReaderSections } from "@/lib/build/sessionReader";

import type { DetailsHandlers, SessionView } from "./DetailsPanel";
import { SessionDialog } from "./SessionDialog";
import { accessHeld } from "./SessionExtrasFields";
import { openOptional } from "./optionalKit";
import { next, questionTitle, saveProgression } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ACCESS: AccessEntry[] = [
  { system: "code", scope: "write" },
  { system: "prod_logs", scope: "read" },
];

describe("access names in sentence case", () => {
  it("every label starts with a capital; the stored keys stay as they are", () => {
    for (const system of ACCESS_SYSTEMS) expect(ACCESS_LABEL[system]).toMatch(/^[A-Z][^A-Z]*$/);
    expect(ACCESS_LABEL.prod_logs).toBe("Production logs");
    expect(ACCESS_SYSTEMS).toEqual(["code", "tests", "run_app", "prod_logs", "metrics", "deploy", "release", "feature_flags", "issues", "email_users", "database"]);
  });

  it("the build page, the review and the composer's list say the same string", () => {
    const shown = "Code (write) · Production logs (read)";
    expect(sessionReaderSections({ tool: null, extras: { access: ACCESS } }).find((section) => section.key === "access")?.value).toBe(shown);
    expect(accessHeld({ access: ACCESS })).toBe(shown);
    expect(sessionDetailLines({ extras: { access: ACCESS } }, "maker")).toContain(`Access: ${shown}`);
  });

  it("the grid saves the stored keys, unchanged", () => {
    const h = { onSessionMeta: vi.fn(), onSessionExtras: vi.fn(), onSessionGoal: vi.fn(), onToggleSessionPrompt: vi.fn() } as unknown as DetailsHandlers & { onSessionExtras: ReturnType<typeof vi.fn> };
    const view = { ...(tileView("session", "full") as SessionView), editable: { tool: "claude-code", date: "2026-10-08" }, model: "", extras: undefined, goal: undefined, setup: undefined };
    render(<SessionDialog view={view} handlers={h} inBuild={[]} onClose={vi.fn()} start="approvals" />);
    openOptional();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Code: write" }));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Production logs: read" }));
    for (let i = 0; i < 4 && questionTitle() !== "Review"; i++) next();
    saveProgression();
    expect(h.onSessionExtras).toHaveBeenLastCalledWith("s2", { access: ACCESS });
  });
});
