// CS-10: the tile's `···` is the trigger of a Radix menu. A mouse press must reach the menu's own handler (it opens on pointer down),
// as a key press does; the button's own press styling must not replace it.

import * as Menu from "@radix-ui/react-dropdown-menu";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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

describe("TileOptions as a menu trigger", () => {
  it("opens the menu on a mouse press", () => {
    mount();
    fireEvent(screen.getByRole("button", { name: "Step 4 options" }), new MouseEvent("pointerdown", { button: 0, bubbles: true, cancelable: true }));
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toBeInTheDocument();
  });

  it("opens the menu on Enter", () => {
    mount();
    fireEvent.keyDown(screen.getByRole("button", { name: "Step 4 options" }), { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toBeInTheDocument();
  });
});
