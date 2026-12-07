import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PLAYERS_COPY } from "../copy";
import { NICKNAME_STORAGE_KEY } from "../lib/rememberedNickname";

import { PlayerIdentityStep } from "./PlayerIdentityStep";

const copy = PLAYERS_COPY.identity;
const push = vi.fn();
const refresh = vi.fn();
const signInAsGuest = vi.fn();
const setNickname = vi.fn();
const signOutPlayer = vi.fn();
const continueWithGoogle = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("../server/actions", () => ({
  signInAsGuest: (input: unknown) => signInAsGuest(input),
  setNickname: (input: unknown) => setNickname(input),
  signOutPlayer: (returnTo: unknown) => signOutPlayer(returnTo),
  continueWithGoogle: (returnTo: unknown) => continueWithGoogle(returnTo),
}));

const RETURN = "/trivias/rock/jugar";

afterEach(() => {
  window.localStorage.removeItem(NICKNAME_STORAGE_KEY);
  vi.clearAllMocks();
});

describe("PlayerIdentityStep", () => {
  it("offers a new visitor Google and a nickname, and continues as a guest", async () => {
    signInAsGuest.mockResolvedValue({ ok: true, name: "Ana" });
    render(<PlayerIdentityStep player={null} googleEnabled returnTo={RETURN} />);

    expect(screen.getByRole("button", { name: copy.google })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(copy.nicknameLabel), "  Ana ");
    await userEvent.click(screen.getByRole("button", { name: copy.guestSubmit }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(RETURN));
    expect(signInAsGuest).toHaveBeenCalledWith({ nickname: "Ana" });
    expect(window.localStorage.getItem(NICKNAME_STORAGE_KEY)).toBe("Ana");
  });

  it("hides Google when it isn't configured", () => {
    render(<PlayerIdentityStep player={null} googleEnabled={false} returnTo={RETURN} />);
    expect(screen.queryByRole("button", { name: copy.google })).not.toBeInTheDocument();
  });

  it("shows the nickname rule before calling the server", async () => {
    render(<PlayerIdentityStep player={null} googleEnabled={false} returnTo={RETURN} />);
    await userEvent.type(screen.getByLabelText(copy.nicknameLabel), "A");
    await userEvent.click(screen.getByRole("button", { name: copy.guestSubmit }));
    expect(await screen.findByRole("alert")).toHaveTextContent(PLAYERS_COPY.nickname.tooShort);
    expect(signInAsGuest).not.toHaveBeenCalled();
  });

  it("shows the server's refusal", async () => {
    signInAsGuest.mockResolvedValue({ ok: false, error: PLAYERS_COPY.nickname.profane });
    render(<PlayerIdentityStep player={null} googleEnabled={false} returnTo={RETURN} />);
    await userEvent.type(screen.getByLabelText(copy.nicknameLabel), "Algo");
    await userEvent.click(screen.getByRole("button", { name: copy.guestSubmit }));
    expect(await screen.findByRole("alert")).toHaveTextContent(PLAYERS_COPY.nickname.profane);
    expect(push).not.toHaveBeenCalled();
  });

  it("lets a returning guest on this device continue with their remembered nickname", async () => {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, "Pepe");
    signInAsGuest.mockResolvedValue({ ok: true, name: "Pepe" });
    render(<PlayerIdentityStep player={null} googleEnabled={false} returnTo={RETURN} />);

    await userEvent.click(screen.getByRole("button", { name: copy.continueAs("Pepe") }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(RETURN));
    expect(signInAsGuest).toHaveBeenCalledWith({ nickname: "Pepe" });
  });

  it("lets a returning guest switch to another name", async () => {
    window.localStorage.setItem(NICKNAME_STORAGE_KEY, "Pepe");
    render(<PlayerIdentityStep player={null} googleEnabled={false} returnTo={RETURN} />);
    await userEvent.click(screen.getByRole("button", { name: copy.useOtherName }));
    expect(screen.getByLabelText(copy.nicknameLabel)).toHaveValue("Pepe");
  });

  it("shows a signed-in guest 'Continuar como', saving with Google and 'No soy yo'", async () => {
    const onContinue = vi.fn();
    render(<PlayerIdentityStep player={{ id: "u1", name: "Ana", isGuest: true }} googleEnabled returnTo={RETURN} onContinue={onContinue} />);

    await userEvent.click(screen.getByRole("button", { name: copy.continueAs("Ana") }));
    expect(onContinue).toHaveBeenCalledWith({ name: "Ana" });
    expect(push).not.toHaveBeenCalled();

    continueWithGoogle.mockResolvedValue({ ok: false, error: copy.googleError });
    await userEvent.click(screen.getByRole("button", { name: copy.saveWithGoogle }));
    expect(continueWithGoogle).toHaveBeenCalledWith(RETURN);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.googleError);

    await userEvent.click(screen.getByRole("button", { name: copy.notMe }));
    expect(signOutPlayer).toHaveBeenCalledWith(RETURN);
  });

  it("doesn't offer linking to a Google player, and renames them", async () => {
    setNickname.mockResolvedValue({ ok: true, name: "Anita" });
    render(<PlayerIdentityStep player={{ id: "u2", name: "Ana Gómez", isGuest: false }} googleEnabled returnTo={RETURN} />);
    expect(screen.queryByRole("button", { name: copy.saveWithGoogle })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: copy.changeName }));
    const field = screen.getByLabelText(copy.nicknameLabel);
    await userEvent.clear(field);
    await userEvent.type(field, "Anita");
    await userEvent.click(screen.getByRole("button", { name: copy.saveName }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(setNickname).toHaveBeenCalledWith({ nickname: "Anita" });
    // Google players' names aren't remembered as a guest nickname.
    expect(window.localStorage.getItem(NICKNAME_STORAGE_KEY)).toBeNull();
  });

  it("shows an error from a failed Google redirect", () => {
    render(<PlayerIdentityStep player={null} googleEnabled returnTo={RETURN} initialError={copy.linkTaken} />);
    expect(screen.getByRole("alert")).toHaveTextContent(copy.linkTaken);
  });
});
