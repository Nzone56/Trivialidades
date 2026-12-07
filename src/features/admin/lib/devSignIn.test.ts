import { isDevSignInEnabled } from "./devSignIn";

const DEV = { NODE_ENV: "development", DATABASE_URL: "file:local.db", ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD: "correct horse battery" };

describe("isDevSignInEnabled", () => {
  it("is on in next dev against a local database with the admin's credentials", () => {
    expect(isDevSignInEnabled(DEV)).toBe(true);
  });

  it.each([
    ["a production build", { NODE_ENV: "production" }],
    ["tests", { NODE_ENV: "test" }],
    ["a remote Turso database", { DATABASE_URL: "libsql://trivialidades-org.turso.io" }],
    ["no database URL", { DATABASE_URL: undefined }],
    ["no admin email", { ADMIN_EMAIL: "" }],
    ["no admin password", { ADMIN_PASSWORD: undefined }],
  ])("is off for %s", (_, overrides) => {
    expect(isDevSignInEnabled({ ...DEV, ...overrides })).toBe(false);
  });
});
