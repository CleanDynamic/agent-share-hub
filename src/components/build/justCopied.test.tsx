import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JustCopiedProvider, SHARE_FOR_MS, ShareWhatYouGot, useSayCopied } from "./justCopied";
import { StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";

const Copy = ({ id }: { id: string }) => {
  const say = useSayCopied();
  return <button onClick={() => say(id)}>copy {id}</button>;
};
const share = vi.fn();
const mount = (onShareOutput: ((id: string) => void) | undefined) =>
  render(
    <StepWindowKitProvider kit={{ onShareOutput } as unknown as StepWindowKit}>
      <JustCopiedProvider>
        <Copy id="a" />
        <ShareWhatYouGot id="a" />
        <ShareWhatYouGot id="b" />
      </JustCopiedProvider>
    </StepWindowKitProvider>,
  );

beforeEach(() => { vi.useFakeTimers(); share.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Share what you got (CN-12)", () => {
  it("stands beside the copied step for one minute, then goes", () => {
    mount(share);
    expect(screen.queryByTestId("share-what-you-got")).toBeNull();
    fireEvent.click(screen.getByText("copy a"));
    expect(screen.getAllByTestId("share-what-you-got")).toHaveLength(1);
    act(() => void vi.advanceTimersByTime(SHARE_FOR_MS));
    expect(screen.queryByTestId("share-what-you-got")).toBeNull();
  });
  it("opens the comment with that step's output, once", () => {
    mount(share);
    fireEvent.click(screen.getByText("copy a"));
    fireEvent.click(screen.getByRole("button", { name: "Share what you got" }));
    expect(share).toHaveBeenCalledWith("a");
    expect(screen.queryByTestId("share-what-you-got")).toBeNull();
  });
  it("is not offered where an output can't be shared, or no page listens", () => {
    mount(undefined);
    fireEvent.click(screen.getByText("copy a"));
    expect(screen.queryByTestId("share-what-you-got")).toBeNull();
    cleanup();
    render(<Copy id="z" />);
    fireEvent.click(screen.getByText("copy z"));
  });
});
