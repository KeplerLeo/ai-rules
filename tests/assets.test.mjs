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

/** @param {string[]} args @param {Record<string, string>} [env] */
function sync(args, env = {}) {
  const res = spawnSync("bash", [toBash(SYNC), ...args], {
    encoding: "utf8",
    env: { ...process.env, AI_RULES_NO_SCORE: "1", ...env },
  });
  assert.equal(res.status, 0, `sync.sh failed:\n${res.stdout}\n${res.stderr}`);
  return res.stdout;
}

/** @param {string} name */
function tempProject(name) {
  const dir = mkdtempSync(path.join(tmpdir(), `ai-rules-${name}-`));
  writeFileSync(path.join(dir, "requirements.txt"), "requests\n");
  return dir;
}

test("writes verify skill, workflow, reviewer subagent and README when absent", () => {
  const dir = tempProject("assets");
  sync([toBash(dir)]);
  const skill = readFileSync(
    path.join(dir, ".devin", "skills", "verify-change", "SKILL.md"),
    "utf8",
  );
  assert.match(
    skill,
    /^---\nname: verify-change\ndescription: Use when .{40,}/m,
  );
  assert.ok(existsSync(path.join(dir, ".devin", "workflows", "verify.md")));
  const agent = readFileSync(
    path.join(dir, ".claude", "agents", "reviewer.md"),
    "utf8",
  );
  assert.match(agent, /^name: reviewer$/m);
  const readme = readFileSync(path.join(dir, "README.md"), "utf8");
  assert.match(
    readme,
    new RegExp(
      `^# ${path.basename(dir).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "m",
    ),
  );
});

test("keeps an existing README and existing skill files", () => {
  const dir = tempProject("assets-keep");
  writeFileSync(path.join(dir, "README.md"), "# Projeto real\n");
  mkdirSync(path.join(dir, ".devin", "skills", "verify-change"), {
    recursive: true,
  });
  writeFileSync(
    path.join(dir, ".devin", "skills", "verify-change", "SKILL.md"),
    "custom",
  );
  sync([toBash(dir)]);
  assert.equal(
    readFileSync(path.join(dir, "README.md"), "utf8"),
    "# Projeto real\n",
  );
  assert.equal(
    readFileSync(
      path.join(dir, ".devin", "skills", "verify-change", "SKILL.md"),
      "utf8",
    ),
    "custom",
  );
});

test("--plan reports new files and never writes to the real project", () => {
  const dir = tempProject("plan");
  const out = sync(["--plan", toBash(dir)]);
  assert.match(out, /would add: AGENTS\.md/);
  assert.match(out, /would add: \.devin\/skills\/verify-change\/SKILL\.md/);
  assert.equal(existsSync(path.join(dir, "AGENTS.md")), false);
  assert.equal(existsSync(path.join(dir, ".devin")), false);
});
