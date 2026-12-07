import { render, screen } from "@testing-library/react";

import { PillButton, PillIcon } from "./button/PillButton";
import { RollText } from "./text/RollText";

describe("RollText", () => {
  it("gives screen readers the label once and hides both animated layers", () => {
    const { container } = render(
      <button type="button" className="group/roll">
        <RollText>Guardar</RollText>
      </button>
    );

    expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();
    expect(screen.getAllByText("Guardar")).toHaveLength(1);
    const layers = container.querySelectorAll("[aria-hidden='true']");
    expect(layers).toHaveLength(2);
    // One span per character in each layer, so the letters can roll one after another.
    for (const layer of layers) expect(layer.children).toHaveLength("Guardar".length);
  });
});

describe("PillButton", () => {
  it("renders a button that keeps its name with a trailing icon, which stays out of the accessibility tree", () => {
    render(
      <PillButton type="button">
        <RollText>Crear trivia</RollText>
        <PillIcon>+</PillIcon>
      </PillButton>
    );
    const button = screen.getByRole("button", { name: "Crear trivia" });
    expect(button).toHaveAttribute("data-slot", "pill-button");
    expect(button.querySelector("[data-slot='pill-icon']")).toHaveAttribute("aria-hidden", "true");
  });

  it("can lend its look to a link", () => {
    render(
      <PillButton asChild variant="ghost">
        <a href="/admin">Trivias</a>
      </PillButton>
    );
    const link = screen.getByRole("link", { name: "Trivias" });
    expect(link).toHaveAttribute("data-slot", "pill-button");
    expect(link.className).toContain("rounded-full");
  });
});
