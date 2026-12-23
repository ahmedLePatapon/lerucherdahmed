import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
    },
    test: {
        // Les tests de la base (tests/db) se lancent à part : npm run test:db.
        include: process.env.VITEST_DB ? ["tests/db/**/*.test.ts"] : ["tests/unit/**/*.test.ts"],
        environment: "node",
    },
});
