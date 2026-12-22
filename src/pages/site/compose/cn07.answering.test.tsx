/* CN-07 (H10): a draft answering a topic says so after the breadcrumb, and posting offers Post and reply, then Post. */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BreadcrumbView } from "@/components/shell/Breadcrumb";
import { CrumbTitleProvider, useCrumbNote, useCrumbNoteSaid } from "@/components/shell/useBreadcrumb";
import type { CrumbNote } from "@/components/shell/breadcrumbTrail";
import { answeringNote } from "@/lib/openbuilds/buildReply";

import { PublishConfirm } from "./PublishConfirm";

const TRAIL = [{ label: "Home", href: "/" }, { label: "Drafts", href: "/drafts" }, { label: "Untitled build" }];
const NOTE = answeringNote({ id: "t1", title: "Keeping layouts consistent" });
const width = (px: number) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: Number(/min-width:\s*(\d+)/.exec(query)?.[1] ?? 0) <= px, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }));

beforeEach(() => width(1440));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the breadcrumb", () => {
  it("reads Drafts · Answering ‘<topic>’, and the topic's name goes back to it", () => {
    render(<MemoryRouter><BreadcrumbView trail={TRAIL} note={NOTE} /></MemoryRouter>);
    expect(screen.getByTestId("breadcrumb").textContent).toBe("Drafts· Answering ‘Keeping layouts consistent’");
    expect(screen.getByRole("link", { name: "Keeping layouts consistent" }).getAttribute("href")).toBe("/openbuilds/topics/t1");
  });

  it("is as it was for a draft that answers nothing", () => {
    render(<MemoryRouter><BreadcrumbView trail={TRAIL} /></MemoryRouter>);
    expect(screen.queryByTestId("crumb-note")).toBeNull();
    expect(screen.getByTestId("breadcrumb").style.gap).toBe("");
  });

  it("loses the note when the page that said it goes", () => {
    const Says = ({ note }: { note: CrumbNote | null }) => (useCrumbNote(note), null);
    const Hears = () => <p data-testid="said">{useCrumbNoteSaid()?.label ?? "nothing"}</p>;
    const page = (on: boolean) => <CrumbTitleProvider>{on ? <Says note={NOTE} /> : null}<Hears /></CrumbTitleProvider>;
    const { rerender } = render(page(true));
    expect(screen.getByTestId("said").textContent).toBe("Keeping layouts consistent");
    rerender(page(false));
    expect(screen.getByTestId("said").textContent).toBe("nothing");
  });
});

describe.each([["a computer", 1440], ["a phone", 390]])("the posting window on %s", (_name, px) => {
  const open = (answering: boolean) => {
    width(px);
    const onPublish = vi.fn();
    render(<PublishConfirm open title="Router" rows={[]} answering={answering} onCancel={() => undefined} onPublish={onPublish} />);
    return onPublish;
  };

  it("offers Post and reply, and Post, for a build that answers a topic", () => {
    const onPublish = open(true);
    fireEvent.click(screen.getByRole("button", { name: "Post and reply" }));
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    expect(onPublish.mock.calls).toEqual([[true], [false]]);
  });

  it("offers Post alone otherwise", () => {
    const onPublish = open(false);
    expect(screen.queryByRole("button", { name: "Post and reply" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    expect(onPublish).toHaveBeenCalledWith(false);
  });
});
