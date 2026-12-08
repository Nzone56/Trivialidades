import { PLAYERS_COPY } from "../copy";

import { nicknameSchema } from "./nickname";

const copy = PLAYERS_COPY.nickname;

const errorOf = (value: unknown) => {
  const result = nicknameSchema.safeParse(value);
  return result.success ? null : result.error.issues[0]?.message;
};

describe("nicknameSchema", () => {
  it("outputs the normalized nickname", () => {
    expect(nicknameSchema.parse("  Ana   María ")).toBe("Ana María");
  });

  it.each([
    ["2 characters", "Al"],
    ["20 characters", "a".repeat(20)],
    ["20 characters after trimming", `  ${"a".repeat(20)}  `],
  ])("accepts %s", (_, value) => {
    expect(errorOf(value)).toBeNull();
  });

  it.each([
    ["1 character", "A", copy.tooShort],
    ["only spaces", "    ", copy.tooShort],
    ["21 characters", "a".repeat(21), copy.tooLong],
    ["a huge input", "a".repeat(5000), copy.tooLong],
    ["a zero-width character", "An\u200ba", copy.invalidCharacters],
    ["a blocked word", "Pendejo", copy.profane],
  ])("refuses %s", (_, value, message) => {
    expect(errorOf(value)).toBe(message);
  });

  it("refuses a non-string", () => {
    expect(nicknameSchema.safeParse(12).success).toBe(false);
  });
});
