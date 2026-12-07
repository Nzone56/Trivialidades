import { PLAYERS_COPY } from "../copy";

import { identityErrorMessage } from "./identityError";
import { foldForMatching, hasInvisibleCharacters, isBlockedNickname, nicknameLength, normalizeNickname } from "./nickname";
import { continueDestination, DEFAULT_RETURN_PATH, PLAYER_CONTINUE_PATH, PLAYER_SIGN_IN_PATH, safeReturnPath, withReturnPath } from "./paths";
import { NICKNAME_STORAGE_KEY, readRememberedNickname, writeRememberedNickname } from "./rememberedNickname";

describe("normalizeNickname", () => {
  it("trims, collapses whitespace and composes accents", () => {
    expect(normalizeNickname("  Ana \t  Mari\u0301a ")).toBe("Ana María");
  });
});

describe("nicknameLength", () => {
  it("counts code points, so emoji and accents count once", () => {
    expect(nicknameLength("José🎵")).toBe(5);
  });
});

describe("hasInvisibleCharacters", () => {
  it.each([
    ["zero-width space", "Ana\u200bMaría", true],
    ["bidi override", "\u202eanA", true],
    ["control character", "Ana\u0007", true],
    ["plain text with emoji", "Ana 🎶", false],
  ])("%s → %s", (_, value, expected) => {
    expect(hasInvisibleCharacters(value)).toBe(expected);
  });
});

describe("foldForMatching", () => {
  it("lowercases, strips accents and undoes leetspeak", () => {
    expect(foldForMatching("P3ndéj0!")).toBe("pendejoi");
    expect(foldForMatching("Hola, Mundo")).toBe("hola mundo");
  });
});

describe("isBlockedNickname", () => {
  it.each(["Puta", "putas", "M1erda", "hijueputa123", "p u t a", "El Malparido", "FUCK", "gonorrea"])("blocks %s", (value) => {
    expect(isBlockedNickname(value)).toBe(true);
  });

  it.each(["Cálculo", "Computadora", "Ana María", "DJ Pedro", "Disputa", "Hpaul"])("allows %s", (value) => {
    expect(isBlockedNickname(value)).toBe(false);
  });
});

describe("safeReturnPath", () => {
  it.each([
    ["/trivias/rock/jugar", "/trivias/rock/jugar"],
    ["/trivias/rock/jugar?x=1", "/trivias/rock/jugar?x=1"],
    ["/", "/"],
  ])("keeps %s", (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected);
  });

  it.each([
    ["an absolute URL", "https://evil.example/"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a relative path", "trivias"],
    ["whitespace", "/ trivias"],
    ["the admin panel", "/admin/trivias"],
    ["the admin home", "/admin"],
    ["an API route", "/api/auth/callback/google"],
    ["a non-string", 42],
    ["an overlong path", `/${"a".repeat(600)}`],
  ])("falls back to / for %s", (_, value) => {
    expect(safeReturnPath(value)).toBe(DEFAULT_RETURN_PATH);
  });
});

describe("withReturnPath", () => {
  it("adds the destination, or nothing for the default", () => {
    expect(withReturnPath(PLAYER_CONTINUE_PATH, "/trivias/rock/jugar")).toBe("/ingresar/continuar?destino=%2Ftrivias%2Frock%2Fjugar");
    expect(withReturnPath(PLAYER_SIGN_IN_PATH, "/")).toBe("/ingresar");
    expect(withReturnPath(PLAYER_SIGN_IN_PATH, "https://evil.example")).toBe("/ingresar");
  });
});

describe("continueDestination", () => {
  it("goes to the return path when Google succeeded", () => {
    expect(continueDestination("/trivias/rock/jugar", null)).toBe("/trivias/rock/jugar");
    expect(continueDestination(null, null)).toBe("/");
  });

  it("sends a Google error back to the sign-in page, keeping the return path", () => {
    expect(continueDestination("/trivias/rock/jugar", "account_already_linked_to_different_user")).toBe(
      "/ingresar?destino=%2Ftrivias%2Frock%2Fjugar&error=account_already_linked_to_different_user"
    );
    expect(continueDestination(null, "access_denied")).toBe("/ingresar?error=access_denied");
  });

  it("never bounces off-site, with or without an error", () => {
    expect(continueDestination("//evil.example", null)).toBe("/");
    expect(continueDestination("https://evil.example", "access_denied")).toBe("/ingresar?error=access_denied");
  });

  it("ignores an error that isn't a plain code", () => {
    expect(continueDestination("/x", "<script>")).toBe("/x");
    expect(continueDestination("/x", "a".repeat(65))).toBe("/x");
    expect(continueDestination("/x", "")).toBe("/x");
  });
});

describe("identityErrorMessage", () => {
  it("maps Better Auth's error codes to copy", () => {
    expect(identityErrorMessage("account_already_linked_to_different_user")).toBe(PLAYERS_COPY.identity.linkTaken);
    expect(identityErrorMessage("state_mismatch")).toBe(PLAYERS_COPY.identity.googleError);
    expect(identityErrorMessage(undefined)).toBeNull();
    expect(identityErrorMessage("")).toBeNull();
  });
});

describe("remembered nickname", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.removeItem(NICKNAME_STORAGE_KEY);
  });

  it("writes, reads and clears the nickname", () => {
    expect(readRememberedNickname()).toBeNull();
    writeRememberedNickname("Ana");
    expect(window.localStorage.getItem(NICKNAME_STORAGE_KEY)).toBe("Ana");
    expect(readRememberedNickname()).toBe("Ana");
    writeRememberedNickname(null);
    expect(readRememberedNickname()).toBeNull();
  });

  it("degrades to null when storage throws", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    vi.stubGlobal("localStorage", throwing);
    expect(() => writeRememberedNickname("Ana")).not.toThrow();
    expect(readRememberedNickname()).toBeNull();
  });
});
