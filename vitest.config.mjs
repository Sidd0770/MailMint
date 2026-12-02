import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./", import.meta.url)),
            // Next.js-only guard package; a no-op under test.
            "server-only": fileURLToPath(new URL("./tests/stubs/empty.js", import.meta.url)),
        },
    },
    test: {
        environment: "node",
        include: ["tests/**/*.test.js"],
    },
});
