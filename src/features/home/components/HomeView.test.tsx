import { render, screen } from "@testing-library/react";

import { HOME_COPY } from "../copy";

import { HomeView } from "./HomeView";

describe("HomeView", () => {
  it("renders the title as the page heading, the lead and the trivias section", () => {
    render(<HomeView trivias={<p>grid</p>} />);

    expect(screen.getByRole("heading", { level: 1, name: HOME_COPY.title })).toBeInTheDocument();
    expect(screen.getByText(HOME_COPY.lead)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: HOME_COPY.gridTitle })).toHaveTextContent("grid");
    expect(screen.getByRole("link", { name: HOME_COPY.browse })).toHaveAttribute("href", "#trivias");
  });
});
