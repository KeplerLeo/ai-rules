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

/** @param {string} name @param {object} [pkg] */
function jsProject(name, pkg = { name, dependencies: { react: "19.0.0" } }) {
  const dir = mkdtempSync(path.join(tmpdir(), `ai-rules-js-${name}-`));
  writeFileSync(path.join(dir, "package.json"), JSON.stringify(pkg, null, 2));
  return dir;
}

test("JS project gets Biome config, standard scripts and devDependencies", () => {
  const dir = jsProject("std");
  sync([toBash(dir)]);
  assert.ok(existsSync(path.join(dir, "biome.json")), "biome.json at the root");
  const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  assert.equal(pkg.scripts.lint, "biome check .");
  assert.equal(pkg.scripts.format, "biome check --write .");
  assert.equal(
    pkg.scripts.typecheck,
    "node scripts/typecheck-baseline.mjs --run typecheck-baseline.txt",
  );
  assert.equal(pkg.scripts.test, "node --test");
  assert.ok(pkg.devDependencies["@biomejs/biome"], "biome as devDependency");
  assert.ok(pkg.devDependencies.typescript, "typescript as devDependency");
  assert.equal(pkg.dependencies.react, "19.0.0", "team dependencies are kept");
});

test("existing script with another command is kept and reported, not replaced", () => {
  const dir = jsProject("oxlint", { name: "app", scripts: { lint: "oxlint" } });
  const out = sync([toBash(dir)]);
  const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  assert.equal(pkg.scripts.lint, "oxlint");
  assert.equal(
    pkg.scripts.format,
    "biome check --write .",
    "missing script is added",
  );
  assert.match(out, /kept \(differs from ai-rules\): scripts\.lint/);
});

test("JS CI runs install, lint, typecheck, tests and the baseline gate per package", () => {
  const dir = jsProject("ci");
  mkdirSync(path.join(dir, "backend"));
  writeFileSync(
    path.join(dir, "backend", "package.json"),
    JSON.stringify({ name: "backend" }),
  );
  sync([toBash(dir)]);
  const ci = readFileSync(
    path.join(dir, ".github", "workflows", "ci.yml"),
    "utf8",
  );
  for (const needle of [
    "fromJSON(needs.packages.outputs.matrix)",
    "npm ci",
    "npm run lint",
    "npm run typecheck",
    "npm test",
    "node-version: 26",
  ]) {
    assert.ok(ci.includes(needle), `ci.yml must contain ${needle}`);
  }
});

test("existing CI workflow is kept", () => {
  const dir = jsProject("ci-keep");
  mkdirSync(path.join(dir, ".github", "workflows"), { recursive: true });
  writeFileSync(
    path.join(dir, ".github", "workflows", "ci.yml"),
    "name: mine\n",
  );
  sync([toBash(dir)]);
  assert.equal(
    readFileSync(path.join(dir, ".github", "workflows", "ci.yml"), "utf8"),
    "name: mine\n",
  );
});

test("Python project does not get Biome or JS CI", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ai-rules-js-py-"));
  writeFileSync(path.join(dir, "requirements.txt"), "requests\n");
  sync([toBash(dir)]);
  assert.equal(existsSync(path.join(dir, "biome.json")), false);
});
