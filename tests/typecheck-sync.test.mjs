import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const SYNC = path.join(ROOT, "sync.sh");
const toBash = (/** @type {string} */ p) => p.replace(/\\/g, "/");

/** @param {string[]} args */
function sync(args) {
  const res = spawnSync("bash", [toBash(SYNC), ...args], {
    encoding: "utf8",
    env: { ...process.env, AI_RULES_NO_SCORE: "1" },
  });
  assert.equal(res.status, 0, `sync.sh failed:\n${res.stdout}\n${res.stderr}`);
  return res.stdout;
}

test("JS package gets the baseline gate, a strict tsconfig and an empty baseline", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ai-rules-tsgate-"));
  writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ dependencies: { fastify: "5.0.0" } }),
  );
  sync([toBash(dir)]);
  const tsconfig = JSON.parse(
    readFileSync(path.join(dir, "tsconfig.json"), "utf8"),
  );
  assert.equal(tsconfig.compilerOptions.checkJs, true);
  assert.equal(tsconfig.compilerOptions.strict, true);
  assert.ok(existsSync(path.join(dir, "scripts", "typecheck-baseline.mjs")));
  assert.ok(existsSync(path.join(dir, "typecheck-baseline.txt")));
});

test("monorepo: each package with package.json gets its own gate", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ai-rules-tsgate-mono-"));
  for (const pkg of ["backend", "frontend"]) {
    mkdirSync(path.join(dir, pkg));
    writeFileSync(
      path.join(dir, pkg, "package.json"),
      JSON.stringify({ name: pkg }),
    );
  }
  sync([toBash(dir)]);
  for (const pkg of ["backend", "frontend"]) {
    assert.ok(
      existsSync(path.join(dir, pkg, "tsconfig.json")),
      `${pkg}/tsconfig.json`,
    );
    assert.ok(
      existsSync(path.join(dir, pkg, "scripts", "typecheck-baseline.mjs")),
      `${pkg} script`,
    );
  }
});

test("keeps an existing tsconfig.json and baseline", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ai-rules-tsgate-keep-"));
  writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "app" }),
  );
  writeFileSync(path.join(dir, "tsconfig.json"), '{"custom": true}');
  writeFileSync(
    path.join(dir, "typecheck-baseline.txt"),
    "src/a.js TS7006 x\n",
  );
  sync([toBash(dir)]);
  assert.equal(
    readFileSync(path.join(dir, "tsconfig.json"), "utf8"),
    '{"custom": true}',
  );
  assert.equal(
    readFileSync(path.join(dir, "typecheck-baseline.txt"), "utf8"),
    "src/a.js TS7006 x\n",
  );
});

test("Python project does not get the JS gate", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ai-rules-tsgate-py-"));
  writeFileSync(path.join(dir, "requirements.txt"), "requests\n");
  sync([toBash(dir)]);
  assert.equal(existsSync(path.join(dir, "tsconfig.json")), false);
});
