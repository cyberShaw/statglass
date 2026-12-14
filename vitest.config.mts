import { defineConfig } from "vitest/config";

// Pure modules only: nothing under test may import @raycast/api.
export default defineConfig({
  test: { include: ["test/**/*.test.ts"], env: { TZ: "UTC" } },
});
