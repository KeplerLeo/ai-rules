import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeIni, mergeJson } from "../tools/merge-config.mjs";

test("INI: adds a missing key to an existing section and keeps the team's value", () => {
  const target = "[pytest]\ntestpaths = tests\n";
  const gen = "[pytest]\ntestpaths = tests\naddopts = -q\n";
  const { text, conflicts } = mergeIni(target, gen, "\n");
  assert.equal(text, "[pytest]\ntestpaths = tests\naddopts = -q\n");
  assert.deepEqual(conflicts, []);
});

test("INI: appends a missing section after the existing content", () => {
  const target = "[pytest]\ntestpaths = tests\n";
  const gen = "[mypy]\ncheck_untyped_defs = True\n";
  const { text } = mergeIni(target, gen, "\n");
  assert.ok(text.startsWith("[pytest]\ntestpaths = tests\n"));
  assert.match(text, /\[mypy\]\ncheck_untyped_defs = True\n$/);
});

test("INI: a key with a different value is kept and reported as a conflict", () => {
  const target = '[lint]\nselect = ["F"]\n';
  const gen = '[lint]\nselect = ["E", "F"]\n';
  const { text, conflicts } = mergeIni(target, gen, "\n");
  assert.equal(text, target);
  assert.deepEqual(conflicts, ["lint.select"]);
});

test("TOML: top-level keys are added before the first table", () => {
  const target = '[lint]\nselect = ["F"]\n';
  const gen = 'line-length = 100\n\n[lint]\nselect = ["E"]\n';
  const { text, conflicts } = mergeIni(target, gen, "\n");
  assert.ok(text.startsWith("line-length = 100\n"));
  assert.match(text, /\[lint\]\nselect = \["F"\]/);
  assert.deepEqual(conflicts, ["lint.select"]);
});

test("INI: preserves CRLF line endings", () => {
  const { text } = mergeIni(
    "[pytest]\r\ntestpaths = tests\r\n",
    "[pytest]\ntestpaths = tests\naddopts = -q\n",
    "\r\n",
  );
  assert.equal(text, "[pytest]\r\ntestpaths = tests\r\naddopts = -q\r\n");
});

test("JSON: adds missing keys and array entries, keeps existing ones", () => {
  const target = { permissions: { deny: ["Bash(rm *)"] } };
  const gen = {
    permissions: { deny: ["Bash(git push --force *)"] },
    hooks: { PreToolUse: [] },
  };
  const { value, conflicts } = mergeJson(target, gen);
  assert.deepEqual(value.permissions.deny, [
    "Bash(rm *)",
    "Bash(git push --force *)",
  ]);
  assert.deepEqual(value.hooks, { PreToolUse: [] });
  assert.deepEqual(conflicts, []);
  assert.deepEqual(mergeJson(value, gen).value, value, "idempotent");
});

test("JSON: a hook already present by command is not added twice, whatever its matcher", () => {
  const cmd = "node .devin/hooks/gate-destructive.mjs";
  const target = {
    hooks: {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: cmd }] },
      ],
    },
  };
  const gen = {
    hooks: {
      PreToolUse: [
        { matcher: "^exec$", hooks: [{ type: "command", command: cmd }] },
      ],
    },
  };
  assert.equal(mergeJson(target, gen).value.hooks.PreToolUse.length, 1);
});

test("JSON: a scalar that differs is kept and reported", () => {
  const { value, conflicts } = mergeJson({ x: 1 }, { x: 2, y: 3 });
  assert.equal(value.x, 1);
  assert.equal(value.y, 3);
  assert.deepEqual(conflicts, ["x"]);
});
