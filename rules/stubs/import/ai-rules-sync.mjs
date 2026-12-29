#!/usr/bin/env node
// Imports ai-rules at the tag pinned in ai-rules.json and runs its sync.sh on this project.
// Usage: node scripts/ai-rules-sync.mjs [--check | --plan | --force] [--stack a,b] [dir]
// Nothing from ai-rules is vendored: the clone lives in a temp folder and is removed afterwards.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const config = JSON.parse(
  readFileSync(
    path.resolve(import.meta.dirname, "..", "ai-rules.json"),
    "utf8",
  ),
);

/** Flags are forwarded as they are; the first bare word is the target, and --stack takes a value. */
function parseArgs(argv) {
  const flags = [];
  let target;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--stack") {
      flags.push(argv[i], argv[i + 1]);
      i += 1;
    } else if (argv[i].startsWith("-")) {
      flags.push(argv[i]);
    } else {
      target = argv[i];
    }
  }
  return [...flags, target ?? "."];
}

function main() {
  const tmp = mkdtempSync(path.join(tmpdir(), "ai-rules-"));
  try {
    const clone = spawnSync(
      "git",
      ["clone", "--depth", "1", "--branch", config.ref, config.repo, tmp],
      {
        encoding: "utf8",
        stdio: ["ignore", "ignore", "pipe"],
      },
    );
    if (clone.status !== 0) {
      console.error(
        `ai-rules: cannot fetch ${config.ref} from ${config.repo}\n${clone.stderr}`,
      );
      process.exitCode = 1;
      return;
    }
    const sync = spawnSync(
      "bash",
      [
        path.join(tmp, "sync.sh").replace(/\\/g, "/"),
        ...parseArgs(process.argv.slice(2)),
      ],
      {
        stdio: "inherit",
      },
    );
    process.exitCode = sync.status ?? 1;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

main();
