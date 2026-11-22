import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(rootDir, "dist");
fs.mkdirSync(distDir, { recursive: true });

const apiDir = path.join(rootDir, "src/app/api");
const workerFile = path.join(rootDir, "src/worker.ts");
const workerDir = path.join(rootDir, "src/worker");
const tmpDir = path.join(rootDir, ".tmp-build");

fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(tmpDir, { recursive: true });

fs.renameSync(apiDir, path.join(tmpDir, "api"));
fs.renameSync(workerFile, path.join(tmpDir, "worker.ts"));
fs.renameSync(workerDir, path.join(tmpDir, "worker"));

let nextStatus = 0;
try {
  const res = spawnSync("npx", ["next", "build"], {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  });
  nextStatus = res.status ?? 1;
} finally {
  fs.renameSync(path.join(tmpDir, "api"), apiDir);
  fs.renameSync(path.join(tmpDir, "worker.ts"), workerFile);
  fs.renameSync(path.join(tmpDir, "worker"), workerDir);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

if (nextStatus !== 0) {
  process.exit(nextStatus);
}

const workerOut = path.join(distDir, "worker.js");
const bundle = spawnSync(
  "npx",
  [
    "esbuild",
    "src/worker.ts",
    "--bundle",
    "--minify",
    "--platform=browser",
    "--format=esm",
    `--outfile=${workerOut}`,
    "--external:cloudflare:workers",
    "--external:node:*",
    "--external:crypto",
    "--alias:next/server=./src/worker/nextServerShim.ts",
    "--alias:@=./src",
  ],
  {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  }
);

if ((bundle.status ?? 1) !== 0) {
  process.exit(bundle.status ?? 1);
}

const rawCode = fs.readFileSync(workerOut, "utf8");
const header = `import { env as __cf_env } from "cloudflare:workers";
if (typeof globalThis.process === "undefined") {
  globalThis.process = { env: {} };
}
globalThis.process.env ??= {};
if (__cf_env && typeof __cf_env === "object") {
  for (const [k, v] of Object.entries(__cf_env)) {
    if (typeof v === "string") globalThis.process.env[k] = v;
  }
}
if (typeof globalThis.fetch === "function") {
  globalThis.fetch = globalThis.fetch.bind(globalThis);
}
`;

const patched =
  header +
  "\n" +
  rawCode
    .replaceAll('from"crypto"', 'from"node:crypto"')
    .replaceAll('from "crypto"', 'from "node:crypto"');

fs.writeFileSync(workerOut, patched, "utf8");
console.log(
  `Built ${workerOut} (${Math.round(patched.length / 1024)} KB) and static assets in ./out`
);
