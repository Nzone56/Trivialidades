import { render, screen } from "@testing-library/react";

import { HOME_COPY } from "@/features/home/copy";

import Home from "./page";

vi.mock("@/features/home/components/TriviaGrid", () => ({ TriviaGrid: () => null, TriviaGridSkeleton: () => null }));

describe("Home page", () => {
  it("renders the home with its trivias section", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1, name: HOME_COPY.title })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: HOME_COPY.gridTitle })).toBeInTheDocument();
  });
});
