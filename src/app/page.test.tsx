import { render, screen } from "@testing-library/react";

import { HOME_COPY } from "@/features/home/copy";

import Home from "./page";

describe("Home page", () => {
  it("renders the home placeholder", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1, name: HOME_COPY.title })).toBeInTheDocument();
  });
});
