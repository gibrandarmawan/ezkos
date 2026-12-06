import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
import { defineConfig } from "@neon/config/v1";

// Prisma's generated client is CommonJS and expects __dirname/node_modules at
// runtime. Keep it external to the ESM bundle and ship it with the archive.
async function filesUnder(dir: string, prefix: string, keep: (rel: string) => boolean) {
  const files: Record<string, Uint8Array> = {};
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      Object.assign(files, await filesUnder(full, rel, keep));
    } else if (keep(rel)) {
      files[rel] = new Uint8Array(await readFile(full));
    }
  }
  return files;
}

const KEEP_PRISMA = (rel: string) =>
  rel.endsWith("package.json") ||
  rel.endsWith("/index.js") ||
  rel.endsWith("/default.js") ||
  rel.endsWith("/library.js") ||
  rel.endsWith("libquery_engine-linux-arm64-openssl-3.0.x.so.node");

export default defineConfig({
  auth: false,
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
  functions: {
    ezkosapi: {
      name: "EZKos API",
      source: "backend/src/function.ts",
      bundler: async (fn) => {
        const out = await build({
          entryPoints: [fn.source],
          bundle: true,
          platform: "node",
          format: "esm",
          target: "node24",
          write: false,
          outfile: "index.mjs",
          external: ["@prisma/client"],
          banner: {
            js: [
              "import{createRequire}from'module';",
              "const require=createRequire(import.meta.url);",
            ].join(""),
          },
        });
        return {
          "index.mjs": out.outputFiles[0].contents,
          ...(await filesUnder(
            "backend/node_modules/@prisma/client",
            "node_modules/@prisma/client",
            KEEP_PRISMA,
          )),
          ...(await filesUnder(
            "backend/node_modules/.prisma/client",
            "node_modules/.prisma/client",
            KEEP_PRISMA,
          )),
        };
      },
      env: {
        NODE_ENV: { value: "production", required: false },
        PORT: { value: "3000", required: false },
        JWT_SECRET: { value: process.env.JWT_SECRET, required: true },
        JWT_EXPIRES_SECONDS: { value: process.env.JWT_EXPIRES_SECONDS ?? "43200", required: false },
        TWILIO_ACCOUNT_SID: { value: process.env.TWILIO_ACCOUNT_SID, required: true },
        TWILIO_AUTH_TOKEN: { value: process.env.TWILIO_AUTH_TOKEN, required: true },
        TWILIO_WHATSAPP_NUMBER: {
          value: process.env.TWILIO_WHATSAPP_NUMBER ?? "whatsapp:+14155238886",
          required: false,
        },
        CLOUDINARY_NAME: { value: process.env.CLOUDINARY_NAME, required: true },
        CLOUDINARY_KEY: { value: process.env.CLOUDINARY_KEY, required: true },
        CLOUDINARY_SECRET: { value: process.env.CLOUDINARY_SECRET, required: true },
        CRON_SECRET: { value: process.env.CRON_SECRET, required: true },
        CORS_ORIGIN: {
          value: process.env.CORS_ORIGIN ?? "https://gibrandarmawan.github.io",
          required: false,
        },
        CRON_TZ: { value: "Asia/Jakarta", required: false },
        REMINDER_DAYS_BEFORE: { value: "3", required: false },
        REMINDER_CRON: { value: "0 8 * * *", required: false },
        DISABLE_CRON: { value: "1", required: false },
      },
    },
  },
});
