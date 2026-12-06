import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "url";
import { defineConfig } from "vitest/config";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, ".env.local");
if (fs.existsSync(envPath)) { for (const l of fs.readFileSync(envPath, "utf8").split("\n")) { const t = l.trim(); if (!t || t.startsWith("#")) continue; const i = t.indexOf("="); if (i > 0 && !process.env[t.slice(0, i).trim()]) process.env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, ""); } }
export default defineConfig({ test: { environment: "node", globals: true, include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"] }, resolve: { alias: { "@": path.resolve(__dirname, "./src") } } });
