import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true, // "@/..." imports from tsconfig.json
    alias: {
      // `server-only` throws outside the Next.js server bundle; tests run server code directly
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["dotenv/config"],
    // Integration tests share one local database — run files one at a time
    fileParallelism: false,
  },
});
