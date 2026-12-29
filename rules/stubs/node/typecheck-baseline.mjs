// Typecheck gate with a baseline: fails only on type errors that are not in the baseline file.
// Usage: node typecheck-baseline.mjs --run <baseline.txt>      run tsc here and compare
//        node typecheck-baseline.mjs <tsc-output.txt> <baseline.txt> [--update]
// Line and column are dropped from each entry, so moving code does not churn the baseline.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** @param {string} text @returns {string[]} */
export function normalize(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.match(/^(.*?)\(\d+,\d+\): error (TS\d+): (.*)$/))
    .filter((m) => m !== null)
    .map((m) => `${m[1].replace(/\\/g, "/")} ${m[2]} ${m[3]}`)
    .sort();
}

/**
 * Entries present in `left` beyond what `right` already has, counting duplicates.
 * @param {string[]} left @param {string[]} right @returns {string[]}
 */
export function diff(left, right) {
  const counts = new Map();
  for (const entry of right) counts.set(entry, (counts.get(entry) ?? 0) + 1);
  const extra = [];
  for (const entry of left) {
    const remaining = counts.get(entry) ?? 0;
    if (remaining > 0) counts.set(entry, remaining - 1);
    else extra.push(entry);
  }
  return extra;
}

/** @param {string} tscOutput @param {string} baselineFile */
function compare(tscOutput, baselineFile) {
  const current = normalize(tscOutput);
  const baseline = existsSync(baselineFile)
    ? readFileSync(baselineFile, "utf8").split(/\r?\n/).filter(Boolean)
    : [];
  const added = diff(current, baseline);
  if (added.length > 0) {
    console.error(`${added.length} new type error(s), not in the baseline:`);
    for (const entry of added) console.error(`  ${entry}`);
    process.exit(1);
  }
  const fixed = diff(baseline, current).length;
  console.log(
    `no new type errors (${current.length} known, ${fixed} fixed since baseline)`,
  );
}

/** Runs the project's tsc; a non-zero exit is expected when errors exist, so the output is read from the error. */
function runTsc() {
  try {
    return execSync("npx tsc -p tsconfig.json --pretty false", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    return String(/** @type {{ stdout?: string }} */ (err).stdout ?? "");
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--run") {
    const baselineFile = args[1];
    if (!baselineFile) {
      console.error("usage: node typecheck-baseline.mjs --run <baseline.txt>");
      process.exit(2);
    }
    return compare(runTsc(), baselineFile);
  }
  const [outputFile, baselineFile, flag] = args;
  if (!outputFile || !baselineFile) {
    console.error(
      "usage: node typecheck-baseline.mjs <tsc-output.txt> <baseline.txt> [--update]",
    );
    process.exit(2);
  }
  const current = normalize(readFileSync(outputFile, "utf8"));
  if (flag === "--update") {
    writeFileSync(baselineFile, current.map((e) => `${e}\n`).join(""));
    console.log(`baseline updated: ${current.length} entries`);
    return;
  }
  compare(readFileSync(outputFile, "utf8"), baselineFile);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
