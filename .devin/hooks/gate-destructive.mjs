// PreToolUse gate: blocks destructive shell commands before they run.
// Input: event JSON on stdin. Block = exit 2 + {"decision":"block"} on stdout.
import { readFileSync } from "node:fs";

/** @type {{ pattern: RegExp, reason: string }[]} */
const RULES = [
  {
    pattern: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?[a-zA-Z]*\s+(\/|~|\*|\.\s*$)/,
    reason: "rm -r on root, home or wildcard",
  },
  {
    pattern: /\bgit\s+push\s+(.*\s)?(--force|-f)\b/,
    reason: "force push rewrites shared history",
  },
  {
    pattern: /\bgit\s+reset\s+--hard\b/,
    reason: "hard reset discards uncommitted work",
  },
  {
    pattern: /\bgit\s+clean\s+-[a-zA-Z]*f/,
    reason: "git clean -f deletes untracked files",
  },
  {
    pattern: /\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i,
    reason: "destructive SQL statement",
  },
];

function main() {
  let event;
  try {
    event = JSON.parse(readFileSync(0, "utf8"));
  } catch (err) {
    console.error("gate-destructive: unreadable event payload:", err);
    process.exit(0);
  }
  const command = String(event?.tool_input?.command ?? "");
  const hit = RULES.find((r) => r.pattern.test(command));
  if (!hit) process.exit(0);
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `Blocked by ai-rules policy: ${hit.reason}. Ask the user to run it manually.`,
    }),
  );
  process.exit(2);
}

main();
