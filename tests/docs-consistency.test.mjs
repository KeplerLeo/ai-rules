import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (/** @type {string} */ f) =>
  readFileSync(path.join(ROOT, f), "utf8");

test("sync --help lists every stack token and every mode", () => {
  const res = spawnSync("bash", [path.join(ROOT, "sync.sh"), "--help"], {
    encoding: "utf8",
  });
  assert.equal(res.status, 0);
  for (const token of [
    "fastify",
    "prisma",
    "supabase",
    "react",
    "vercel",
    "docker",
    "python",
    "dotnet",
  ]) {
    assert.match(
      res.stdout,
      new RegExp(`\\b${token}\\b`),
      `help must list stack token ${token}`,
    );
  }
  for (const flag of ["--check", "--force", "--plan", "--stack", "--all"]) {
    assert.ok(res.stdout.includes(flag), `help must mention ${flag}`);
  }
});

test("AGENTS.md layout names every shipped directory and tool", () => {
  const agents = read("AGENTS.md");
  for (const item of [
    "tools/",
    "rules/stubs/node/",
    "rules/stubs/python/",
    "rules/stubs/dotnet/",
    "rules/stubs/harness/",
    ".github/",
  ]) {
    assert.ok(agents.includes(item), `AGENTS.md must mention ${item}`);
  }
  assert.match(agents, /merge-agents\.mjs/);
  assert.match(agents, /merge-config\.mjs/);
});

test("AGENTS.md 'Never' rule matches the current merge behaviour", () => {
  const agents = read("AGENTS.md");
  assert.doesNotMatch(
    agents,
    /which are only written when absent/,
    "harness files are merged, not only written when absent",
  );
  assert.match(agents, /merged|merge/i);
});

test("VERSION, package.json and the latest released CHANGELOG heading agree", () => {
  const version = read("VERSION").trim();
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.version, version);
  const released = read("CHANGELOG.md").match(/^## (\d+\.\d+\.\d+)\b/m);
  assert.ok(released, "CHANGELOG must have a released version heading");
  assert.equal(
    released[1],
    version,
    "newest released heading must equal VERSION",
  );
});

test("README documents how a new project bootstraps the import", () => {
  const readme = read("README.md");
  const section = readme.match(/^## Bootstrap a project\n([\s\S]*?)(?=^## )/m);
  assert.ok(section, "README must have a 'Bootstrap a project' section");
  const body = section[1];
  assert.match(body, /ai-rules\.json/);
  assert.match(body, /"ref": "v\d+\.\d+\.\d+"/);
  assert.match(
    body,
    /raw\.githubusercontent\.com\/KeplerLeo\/ai-rules\/v\d+\.\d+\.\d+\/rules\/stubs\/import\/ai-rules-sync\.mjs/,
  );
  assert.match(body, /node scripts\/ai-rules-sync\.mjs --plan \./);
  assert.match(body, /node scripts\/ai-rules-sync\.mjs \./);
});

test("CHANGELOG has no Unreleased section once a version is cut", () => {
  assert.doesNotMatch(read("CHANGELOG.md"), /^## Unreleased/m);
});
