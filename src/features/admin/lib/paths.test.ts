import { isAdminPath, isPublicAdminPath } from "./paths";

describe("isAdminPath", () => {
  it.each([
    ["/admin", true],
    ["/admin/ingresar", true],
    ["/admin/trivias/1", true],
    ["/administrador", false],
    ["/", false],
    ["/trivias/admin", false],
  ])("%s → %s", (pathname, expected) => {
    expect(isAdminPath(pathname)).toBe(expected);
  });
});

describe("isPublicAdminPath", () => {
  it.each([
    ["/admin/ingresar", true],
    ["/admin", false],
    ["/admin/ingresar/otra", false],
  ])("%s → %s", (pathname, expected) => {
    expect(isPublicAdminPath(pathname)).toBe(expected);
  });
});
