import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");

/** @param {string} dir @returns {string[]} */
function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  });
}

test("shipped templates and tools use LF, so copied frontmatter and scripts parse on Windows", () => {
  const dirs = [
    path.join(ROOT, "rules", "stubs"),
    path.join(ROOT, "tools"),
    path.join(ROOT, ".devin", "hooks"),
  ];
  const withCrlf = dirs
    .flatMap(filesUnder)
    .filter((f) => readFileSync(f, "utf8").includes("\r"))
    .map((f) => path.relative(ROOT, f));
  assert.deepEqual(withCrlf, []);
});

test("repository declares LF normalization in .gitattributes", () => {
  assert.match(
    readFileSync(path.join(ROOT, ".gitattributes"), "utf8"),
    /^\* text=auto eol=lf$/m,
  );
});
