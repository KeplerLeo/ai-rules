// PostToolUse feedback: runs the fast linter on the file the agent just edited.
// Biome for JS/JSON (when installed locally), ruff for Python (when on PATH).
// Never blocks (exit 0); findings are returned to the agent as additionalContext.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const BIOME = path.resolve(
  "node_modules",
  ".bin",
  process.platform === "win32" ? "biome.cmd" : "biome",
);

/** @type {{ test: RegExp, cmd: string, args: (file: string) => string[], available: () => boolean }[]} */
const LINTERS = [
  {
    test: /\.(m?js|json)$/,
    cmd: BIOME,
    args: (file) => ["check", "--write", file],
    available: () => existsSync(BIOME),
  },
  {
    test: /\.py$/,
    cmd: "ruff",
    args: (file) => ["check", "--fix", file],
    available: () => true,
  },
];

function main() {
  let event;
  try {
    event = JSON.parse(readFileSync(0, "utf8"));
  } catch (err) {
    console.error("lint-after-edit: unreadable event payload:", err);
    process.exit(0);
  }
  const file = event?.tool_input?.file_path ?? event?.tool_input?.path;
  if (typeof file !== "string" || !existsSync(file)) process.exit(0);
  const linter = LINTERS.find((l) => l.test.test(file) && l.available());
  if (!linter) process.exit(0);
  try {
    execFileSync(linter.cmd, linter.args(file), { stdio: "pipe" });
  } catch (err) {
    const failure = /** @type {NodeJS.ErrnoException & { stdout?: Buffer }} */ (
      err
    );
    if (failure.code === "ENOENT") process.exit(0);
    const output = String(failure.stdout ?? "").slice(0, 2000);
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PostToolUse",
          additionalContext: `${path.basename(linter.cmd)} reports issues in ${file}:\n${output}`,
        },
      }),
    );
  }
  process.exit(0);
}

main();
