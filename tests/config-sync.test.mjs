import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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

/** @param {string} name */
function python(name) {
  const dir = mkdtempSync(path.join(tmpdir(), `ai-rules-cfg-${name}-`));
  writeFileSync(path.join(dir, "requirements.txt"), "requests\n");
  return dir;
}

test("existing ruff.toml gets the missing top-level key and keeps the team's lint select", () => {
  const dir = python("ruff");
  writeFileSync(path.join(dir, "ruff.toml"), '[lint]\nselect = ["F"]\n');
  const out = sync([toBash(dir)]);
  const ruff = readFileSync(path.join(dir, "ruff.toml"), "utf8");
  assert.match(ruff, /^line-length = 100/m);
  assert.match(ruff, /select = \["F"\]/);
  assert.doesNotMatch(ruff, /"B"/);
  assert.match(out, /kept \(differs from ai-rules\): lint\.select/);
});

test("existing .claude/settings.json keeps its own deny rules and gains the gate", () => {
  const dir = python("claude");
  mkdirSync(path.join(dir, ".claude"));
  writeFileSync(
    path.join(dir, ".claude", "settings.json"),
    JSON.stringify({ permissions: { deny: ["Bash(rm -rf *)"] } }),
  );
  sync([toBash(dir)]);
  const settings = JSON.parse(
    readFileSync(path.join(dir, ".claude", "settings.json"), "utf8"),
  );
  assert.ok(settings.permissions.deny.includes("Bash(rm -rf *)"));
  assert.ok(settings.permissions.deny.includes("Bash(git push --force *)"));
  assert.equal(
    settings.hooks.PreToolUse[0].hooks[0].command,
    "node .devin/hooks/gate-destructive.mjs",
  );
});

test("existing .devin/hooks.v1.json keeps a custom Stop hook and gains the gate", () => {
  const dir = python("devin");
  mkdirSync(path.join(dir, ".devin"));
  writeFileSync(
    path.join(dir, ".devin", "hooks.v1.json"),
    JSON.stringify({
      Stop: [{ hooks: [{ type: "command", command: "echo done" }] }],
    }),
  );
  sync([toBash(dir)]);
  const hooks = JSON.parse(
    readFileSync(path.join(dir, ".devin", "hooks.v1.json"), "utf8"),
  );
  assert.equal(hooks.Stop[0].hooks[0].command, "echo done");
  assert.ok(hooks.PreToolUse);
});

test("--check reports a merge instead of writing", () => {
  const dir = python("check");
  writeFileSync(path.join(dir, "ruff.toml"), '[lint]\nselect = ["F"]\n');
  const out = sync(["--check", toBash(dir)]);
  assert.match(out, /would merge: .*ruff\.toml/);
  assert.equal(
    readFileSync(path.join(dir, "ruff.toml"), "utf8"),
    '[lint]\nselect = ["F"]\n',
  );
});
