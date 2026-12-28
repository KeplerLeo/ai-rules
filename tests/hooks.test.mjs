import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const GATE = path.join(ROOT, ".devin", "hooks", "gate-destructive.mjs");

/** @param {string} command */
function gate(command) {
  return spawnSync(process.execPath, [GATE], {
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      tool_name: "exec",
      tool_input: { command },
    }),
    encoding: "utf8",
  });
}

test("gate blocks force push with exit 2 and a block decision", () => {
  const res = gate("git push --force origin main");
  assert.equal(res.status, 2);
  assert.equal(JSON.parse(res.stdout).decision, "block");
});

test("gate blocks hard reset and rm -rf on root", () => {
  assert.equal(gate("git reset --hard HEAD~1").status, 2);
  assert.equal(gate("rm -rf /").status, 2);
});

test("gate allows ordinary commands", () => {
  assert.equal(gate("npm test").status, 0);
  assert.equal(gate("git push origin feat/branch").status, 0);
});

test("gate fails open on an unreadable payload", () => {
  const res = spawnSync(process.execPath, [GATE], {
    input: "not json",
    encoding: "utf8",
  });
  assert.equal(res.status, 0);
});
