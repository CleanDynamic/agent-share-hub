import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";

import { PostedLine } from "./PostedLine";

afterEach(() => cleanup());

it("CN-12: says a build is posted, opens it, and names who was told, or nobody", () => {
  const { rerender } = render(<MemoryRouter><PostedLine slug="loaf" told="maya" /></MemoryRouter>);
  expect(screen.getByRole("status")).toHaveTextContent("Posted.Open the build@maya was told.");
  expect(screen.getByRole("link", { name: "Open the build" })).toHaveAttribute("href", "/b2/loaf");
  rerender(<MemoryRouter><PostedLine slug="loaf" /></MemoryRouter>);
  expect(screen.getByRole("status")).not.toHaveTextContent("told");
});
