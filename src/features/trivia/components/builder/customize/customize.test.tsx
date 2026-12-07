import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { TRIVIA_COPY } from "../../../copy";
import { applyPreset } from "../../../lib/presets";
import { DEFAULT_THEME, type Theme } from "../../../types/customization";

import { ColorField, NumberField } from "./fields";
import { ThemeTab } from "./ThemeTab";

const copy = TRIVIA_COPY.builder.theme;

function ControlledTheme({ initial, onChange }: { initial: Theme; onChange?: (theme: Theme) => void }) {
  const [theme, setTheme] = useState(initial);
  return (
    <ThemeTab
      theme={theme}
      onChange={(next) => {
        setTheme(next);
        onChange?.(next);
      }}
    />
  );
}

describe("ThemeTab", () => {
  it("applies a preset, then turns into a custom theme on the first edit", () => {
    const onChange = vi.fn();
    render(<ControlledTheme initial={DEFAULT_THEME} onChange={onChange} />);

    fireEvent.click(screen.getByRole("radio", { name: copy.presetNames.neon }));
    expect(onChange).toHaveBeenLastCalledWith(applyPreset("neon"));
    expect(screen.getByRole("radio", { name: copy.presetNames.neon })).toBeChecked();

    fireEvent.change(screen.getByRole("textbox", { name: copy.colorNames.accent }), { target: { value: "#ff8800" } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ preset: "custom", colors: expect.objectContaining({ accent: "#ff8800" }) }));
    expect(screen.getByRole("radio", { name: copy.custom })).toBeChecked();
  });

  it("warns about low contrast without blocking the edit", () => {
    render(<ControlledTheme initial={DEFAULT_THEME} />);
    expect(screen.queryByText(copy.contrastTitle)).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: copy.colorNames.text }), { target: { value: "#222222" } });
    // Range values are <output>s, also "status": find the warning by its title.
    const warning = screen.getByText(copy.contrastTitle).closest("[role=status]");
    expect(warning).toHaveTextContent(copy.contrastPairs.textOnBackground);
  });

  it("shows one color per answer position when asked", () => {
    render(<ControlledTheme initial={DEFAULT_THEME} />);
    expect(screen.queryByRole("textbox", { name: copy.answerColor(1) })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: copy.answerMode.perPosition }));
    expect(screen.getAllByRole("textbox", { name: /^Respuesta \d$/ })).toHaveLength(6);
  });
});

describe("fields", () => {
  it("applies a hex color only once it is complete, and restores it on blur", () => {
    const onChange = vi.fn();
    render(<ColorField label="Acento" value="#cff846" onChange={onChange} />);
    const field = screen.getByRole("textbox", { name: "Acento" });

    fireEvent.change(field, { target: { value: "#ff" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(field).toHaveValue("#cff846");

    fireEvent.change(field, { target: { value: "#FF0000" } });
    expect(onChange).toHaveBeenCalledWith("#ff0000");
  });

  it("clamps a number to its range when committed", () => {
    const onChange = vi.fn();
    render(<NumberField label="Puntos" min={1} max={10} value={5} onChange={onChange} />);
    const field = screen.getByRole("spinbutton", { name: "Puntos" });

    fireEvent.change(field, { target: { value: "99" } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledWith(10);
    expect(field).toHaveValue(10);

    fireEvent.change(field, { target: { value: "" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
