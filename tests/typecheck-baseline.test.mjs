import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { diff, normalize } from "../rules/stubs/node/typecheck-baseline.mjs";

const SCRIPT = path.resolve(
  import.meta.dirname,
  "..",
  "rules",
  "stubs",
  "node",
  "typecheck-baseline.mjs",
);

const TSC_A = [
  "src/routes/tickets.js(12,5): error TS7006: Parameter 'req' implicitly has an 'any' type.",
  "src/server.js(3,1): error TS2307: Cannot find module 'x'.",
].join("\n");

test("normalize drops line and column so edits do not churn the baseline", () => {
  const moved = TSC_A.replace("(12,5)", "(40,9)");
  assert.deepEqual(normalize(moved), normalize(TSC_A));
  assert.equal(
    normalize(TSC_A)[0],
    "src/routes/tickets.js TS7006 Parameter 'req' implicitly has an 'any' type.",
  );
});

test("diff reports only errors beyond the baseline, counting duplicates", () => {
  const baseline = ["a.js TS7006 x", "a.js TS7006 x"];
  assert.deepEqual(diff(["a.js TS7006 x"], baseline), []);
  assert.deepEqual(
    diff(["a.js TS7006 x", "a.js TS7006 x", "a.js TS7006 x"], baseline),
    ["a.js TS7006 x"],
  );
  assert.deepEqual(diff(["b.js TS2307 y"], baseline), ["b.js TS2307 y"]);
});

test("CLI: --update writes the baseline, then unchanged errors pass and new ones fail", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tsc-baseline-"));
  const out = path.join(dir, "tsc.txt");
  const base = path.join(dir, "typecheck-baseline.txt");
  writeFileSync(out, TSC_A);
  const up = spawnSync(process.execPath, [SCRIPT, out, base, "--update"], {
    encoding: "utf8",
  });
  assert.equal(up.status, 0);
  assert.equal(readFileSync(base, "utf8").trim().split("\n").length, 2);

  const same = spawnSync(process.execPath, [SCRIPT, out, base], {
    encoding: "utf8",
  });
  assert.equal(same.status, 0, same.stdout + same.stderr);

  writeFileSync(
    out,
    TSC_A +
      "\nsrc/pages/Login.jsx(1,1): error TS2322: Type 'number' is not assignable to type 'string'.",
  );
  const added = spawnSync(process.execPath, [SCRIPT, out, base], {
    encoding: "utf8",
  });
  assert.equal(added.status, 1);
  assert.match(added.stderr, /1 new type error/);
  assert.match(added.stderr, /src\/pages\/Login\.jsx TS2322/);
});

test("CLI: fixed errors are reported but do not fail the gate", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "tsc-baseline-fixed-"));
  const out = path.join(dir, "tsc.txt");
  const base = path.join(dir, "typecheck-baseline.txt");
  writeFileSync(base, normalize(TSC_A).join("\n") + "\n");
  writeFileSync(
    out,
    "src/server.js(3,1): error TS2307: Cannot find module 'x'.",
  );
  const res = spawnSync(process.execPath, [SCRIPT, out, base], {
    encoding: "utf8",
  });
  assert.equal(res.status, 0);
  assert.match(res.stdout, /1 fixed since baseline/);
});
