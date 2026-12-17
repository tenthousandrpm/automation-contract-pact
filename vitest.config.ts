import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const consumerSource = fileURLToPath(new URL("consumer/src", import.meta.url));

// Does for the Consumer's code what its own webpack build does: resolves its import aliases and
// defines its API URL, which `useMockProvider` then replaces.
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^~(app|pages|widgets|features|entities|shared)\//,
        replacement: `${consumerSource}/$1/`,
      },
    ],
  },
  define: { __API_URL__: JSON.stringify("") },
  test: {
    include: ["consumer-tests/**/*.test.ts"],
    // Test files write to the same Contract, so they run one at a time.
    fileParallelism: false,
  },
});
