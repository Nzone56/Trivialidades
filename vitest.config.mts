import path from "path";

import { configDefaults, defineConfig } from "vitest/config";

// No @vitejs/plugin-react: Vite's oxc transform handles TSX/JSX natively.
export default defineConfig({
  oxc: {
    jsx: { runtime: "automatic" },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    // Agent worktrees are other checkouts of this repo, not this project's tests.
    exclude: [...configDefaults.exclude, ".claude/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      // Exclusions must stay minimal and justified (see CLAUDE.md §9):
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/**/*.d.ts",
        "src/shared/components/ui/**", // shadcn-generated vendor code
        "src/app/layout.tsx", // <html>/<body> root + next/font wiring — not renderable in jsdom
        "src/app/fonts.ts", // next/font is a compile-time transform, unavailable in Vitest
      ],
      // CI gate: 100% on every metric. Do not lower — add tests instead.
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@features": path.resolve(import.meta.dirname, "./src/features"),
      "@shared": path.resolve(import.meta.dirname, "./src/shared"),
    },
  },
});
