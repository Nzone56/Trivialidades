import { ADMIN_COPY } from "../copy";

import { signInSchema } from "./signIn";

describe("signInSchema", () => {
  it("accepts an email and a password", () => {
    expect(signInSchema.safeParse({ email: "admin@example.com", password: "secret" }).success).toBe(true);
  });

  it.each([
    ["an invalid email", { email: "nope", password: "secret" }, ADMIN_COPY.signIn.emailInvalid],
    ["an empty password", { email: "admin@example.com", password: "" }, ADMIN_COPY.signIn.passwordRequired],
  ])("rejects %s with its Spanish message", (_, input, message) => {
    const result = signInSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("rejects oversized input", () => {
    expect(signInSchema.safeParse({ email: "admin@example.com", password: "x".repeat(257) }).success).toBe(false);
  });
});
