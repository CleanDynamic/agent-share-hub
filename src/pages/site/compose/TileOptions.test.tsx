// CS-10: the tile's `···` is the trigger of a Radix menu. A mouse press must reach the menu's own handler (it opens on pointer down),
// as a key press does; the button's own press styling must not replace it.

import * as Menu from "@radix-ui/react-dropdown-menu";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { TileOptions } from "./tileRecipes";

function mount() {
  return render(
    <Menu.Root>
      <Menu.Trigger asChild>
        <TileOptions label="Step 4 options" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content>
          <Menu.Item>Copy link</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>,
  );
}

/* jsdom 20 has no PointerEvent, so a pointer press made by `fireEvent` would be a plain Event with no `button`, which Radix ignores. */
beforeAll(() => {
  if (typeof window.PointerEvent === "undefined") {
    Object.defineProperty(window, "PointerEvent", { configurable: true, writable: true, value: class extends MouseEvent {} });
  }
});

describe("TileOptions as a menu trigger", () => {
  it("opens the menu on a mouse press", () => {
    mount();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Step 4 options" }), { button: 0, ctrlKey: false, pointerType: "mouse" });
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toBeInTheDocument();
  });

  it("opens the menu on Enter", () => {
    mount();
    fireEvent.keyDown(screen.getByRole("button", { name: "Step 4 options" }), { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toBeInTheDocument();
  });
});
