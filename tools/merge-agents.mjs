// Adds the generated AGENTS.md sections that a hand-written file lacks, inside a managed block.
// Usage: node merge-agents.mjs <target AGENTS.md> <generated AGENTS.md | ->
// "-" reads the generated content from stdin. Human content is never edited; only the
// block between the markers is rewritten.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const BEGIN = "<!-- ai-rules:begin -->";
const END = "<!-- ai-rules:end -->";
const BLOCK = new RegExp(`${BEGIN}[\\s\\S]*?${END}\\r?\\n?`);

/** @param {string} text @returns {{ heading: string, body: string }[]} */
export function sections(text) {
  /** @type {{ heading: string, lines: string[] }[]} */
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("## ")) out.push({ heading: line, lines: [line] });
    else if (out.length > 0) out[out.length - 1].lines.push(line);
  }
  return out.map((s) => ({
    heading: s.heading,
    body: s.lines.join("\n").trimEnd(),
  }));
}

/** @param {string} heading */
const key = (heading) => heading.trim().toLowerCase();

/**
 * @param {string} target hand-written AGENTS.md content
 * @param {string} generated fully composed AGENTS.md content
 * @returns {string} target with the managed block updated
 */
export function mergeAgents(target, generated) {
  const eol = target.includes("\r\n") ? "\r\n" : "\n";
  const hadBlock = BLOCK.test(target);
  const base = target.replace(BLOCK, "").trimEnd();
  const present = new Set(sections(base).map((s) => key(s.heading)));
  const missing = sections(generated).filter(
    (s) => !present.has(key(s.heading)),
  );
  if (missing.length === 0) return hadBlock ? `${base}${eol}` : target;
  const block = [
    BEGIN,
    "",
    missing.map((s) => s.body).join("\n\n"),
    "",
    END,
  ].join("\n");
  return `${base}${eol}${eol}${block.replace(/\n/g, eol)}${eol}`;
}

function main() {
  const [targetFile, generatedFile] = process.argv.slice(2);
  if (!targetFile || !generatedFile) {
    console.error(
      "usage: node merge-agents.mjs <target AGENTS.md> <generated AGENTS.md>",
    );
    process.exit(2);
  }
  const target = readFileSync(targetFile, "utf8");
  const generated =
    generatedFile === "-"
      ? readFileSync(0, "utf8")
      : readFileSync(generatedFile, "utf8");
  const merged = mergeAgents(target, generated);
  if (merged === target) {
    console.log("managed block up to date");
    return;
  }
  writeFileSync(targetFile, merged);
  console.log("managed block updated");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
