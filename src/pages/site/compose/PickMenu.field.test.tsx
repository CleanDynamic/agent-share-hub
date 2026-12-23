// AG-01: a picker drawn as the windows' field opens on a mouse press, as the plain one does.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { PickMenu } from "./PickMenu";

it.each([[true], [false]])("opens on a press and picks (field: %s)", (field) => {
  const onChange = vi.fn();
  render(<PickMenu label="Changed in" options={[{ value: "a", label: "Step 2 · Plan" }]} value={null} onChange={onChange} phone={false} field={field} />);
  // jsdom has no PointerEvent, so `fireEvent.pointerDown` loses the button the menu looks at.
  fireEvent(screen.getByRole("button", { name: "Changed in" }), new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Step 2 · Plan" }));
  expect(onChange).toHaveBeenCalledWith("a");
});
