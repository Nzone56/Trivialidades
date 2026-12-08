import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ADMIN_COPY } from "../copy";

import { SignInForm } from "./SignInForm";

const signIn = vi.fn();
vi.mock("../server/actions", () => ({ signIn: (input: unknown) => signIn(input) }));

const copy = ADMIN_COPY.signIn;

afterEach(() => signIn.mockReset());

describe("SignInForm", () => {
  it("shows field errors and does not call the server for invalid input", async () => {
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.type(screen.getByLabelText(copy.emailLabel), "nope");
    await user.click(screen.getByRole("button", { name: copy.submit }));

    expect(await screen.findByText(copy.emailInvalid)).toBeInTheDocument();
    expect(screen.getByText(copy.passwordRequired)).toBeInTheDocument();
    expect(screen.getByLabelText(copy.emailLabel)).toHaveAttribute("aria-invalid", "true");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("sends the credentials and shows the server's generic error", async () => {
    signIn.mockResolvedValue({ ok: false, error: copy.genericError });
    const user = userEvent.setup();
    render(<SignInForm />);

    await user.type(screen.getByLabelText(copy.emailLabel), "admin@example.com");
    await user.type(screen.getByLabelText(copy.passwordLabel), "a password");
    await user.click(screen.getByRole("button", { name: copy.submit }));

    expect(await screen.findByRole("alert")).toHaveTextContent(copy.genericError);
    expect(signIn).toHaveBeenCalledWith({ email: "admin@example.com", password: "a password" });
    expect(screen.getByRole("button", { name: copy.submit })).toBeEnabled();
  });
});
