import { render, screen } from "@testing-library/react";

import { HOME_COPY } from "../copy";

import { HomePlaceholder } from "./HomePlaceholder";

describe("HomePlaceholder", () => {
  it("renders the title as the page heading, the lead and the coming-soon note", () => {
    render(<HomePlaceholder />);

    expect(screen.getByRole("heading", { level: 1, name: HOME_COPY.title })).toBeInTheDocument();
    expect(screen.getByText(HOME_COPY.lead)).toBeInTheDocument();
    expect(screen.getByText(HOME_COPY.soon)).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });
});
