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
      // A report, not a gate (CLAUDE.md §9): tests are required for core logic, not for every file. No thresholds.
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/**/*.d.ts",
        "src/shared/components/ui/**", // shadcn-generated vendor code
        "src/app/layout.tsx", // <html>/<body> root + next/font wiring — not renderable in jsdom
        "src/app/fonts.ts", // next/font is a compile-time transform, unavailable in Vitest
      ],
    },
  },
  resolve: {
    alias: {
      // `server-only` throws outside the react-server condition; tests import server modules directly.
      "server-only": path.resolve(import.meta.dirname, "./node_modules/server-only/empty.js"),
      "@": path.resolve(import.meta.dirname, "./src"),
      "@features": path.resolve(import.meta.dirname, "./src/features"),
      "@shared": path.resolve(import.meta.dirname, "./src/shared"),
    },
  },
});
