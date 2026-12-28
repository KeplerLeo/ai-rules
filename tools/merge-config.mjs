// Adds what a hand-written config lacks and keeps every value the team already set.
// Usage: node merge-config.mjs <target> <generated | -> — .json is merged as JSON, anything else as INI/TOML.
// Conflicting values are never changed; they are listed so a human decides.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const HEADER = /^\s*\[([^\]]+)\]\s*$/;
const KEY = /^\s*([A-Za-z0-9_.\-"]+)\s*=\s*(.*?)\s*$/;

/** @param {string} text @returns {{ name: string, lines: string[] }[]} */
function parse(text) {
  /** @type {{ name: string, lines: string[] }[]} */
  const sections = [{ name: "", lines: [] }];
  for (const line of text.split(/\r?\n/)) {
    const header = line.match(HEADER);
    if (header) sections.push({ name: header[1].trim(), lines: [line] });
    else sections[sections.length - 1].lines.push(line);
  }
  return sections;
}

/** @param {string[]} lines @returns {{ key: string, value: string, line: string }[]} */
function keysOf(lines) {
  return lines.flatMap((line) => {
    const m = line.match(KEY);
    return m ? [{ key: m[1], value: m[2], line }] : [];
  });
}

/** @param {string[]} lines @param {string[]} extra */
function insertAfterLastContent(lines, extra) {
  let at = lines.length;
  while (at > 0 && lines[at - 1].trim() === "") at -= 1;
  lines.splice(at, 0, ...extra);
}

/**
 * @param {string} target
 * @param {string} generated
 * @param {string} eol
 * @returns {{ text: string, conflicts: string[] }}
 */
export function mergeIni(target, generated, eol = "\n") {
  const conflicts = [];
  const sections = parse(target);
  const appended = [];
  for (const g of parse(generated)) {
    const genKeys = keysOf(g.lines);
    const t = sections.find((s) => s.name === g.name);
    if (!t) {
      if (g.name !== "") appended.push(g);
      continue;
    }
    const have = keysOf(t.lines);
    const missing = [];
    for (const gk of genKeys) {
      const found = have.find((k) => k.key === gk.key);
      if (!found) missing.push(gk.line);
      else if (found.value !== gk.value)
        conflicts.push(g.name ? `${g.name}.${gk.key}` : gk.key);
    }
    if (missing.length > 0) insertAfterLastContent(t.lines, missing);
  }
  const out = sections.flatMap((s) => s.lines);
  for (const g of appended) {
    const lines = [...g.lines];
    while (lines.length > 0 && lines[lines.length - 1].trim() === "")
      lines.pop();
    if (out.length > 0 && out[out.length - 1].trim() !== "") out.push("");
    out.push(...lines);
  }
  let text = out.join(eol);
  if (!text.endsWith(eol)) text += eol;
  return { text, conflicts };
}

/** @param {any} v */
const isObject = (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** @param {any} item @returns {string[]} */
function commandsOf(item) {
  if (!isObject(item) || !Array.isArray(item.hooks)) return [];
  return item.hooks.flatMap((/** @type {any} */ h) =>
    isObject(h) && typeof h.command === "string" ? [h.command] : [],
  );
}

/** @param {any} t @param {any} g @param {string} path @param {string[]} conflicts @returns {any} */
function merge(t, g, path, conflicts) {
  if (Array.isArray(t) && Array.isArray(g)) {
    const out = [...t];
    for (const item of g) {
      if (out.some((x) => JSON.stringify(x) === JSON.stringify(item))) continue;
      const cmds = commandsOf(item);
      if (
        cmds.length > 0 &&
        out.some((x) => commandsOf(x).some((c) => cmds.includes(c)))
      )
        continue;
      out.push(item);
    }
    return out;
  }
  if (isObject(t) && isObject(g)) {
    const out = { ...t };
    for (const key of Object.keys(g)) {
      out[key] =
        key in t ? merge(t[key], g[key], `${path}${key}.`, conflicts) : g[key];
    }
    return out;
  }
  if (JSON.stringify(t) !== JSON.stringify(g))
    conflicts.push(path.slice(0, -1));
  return t;
}

/**
 * @param {any} target
 * @param {any} generated
 * @returns {{ value: any, conflicts: string[] }}
 */
export function mergeJson(target, generated) {
  /** @type {string[]} */
  const conflicts = [];
  return { value: merge(target, generated, "", conflicts), conflicts };
}

function main() {
  const [targetFile, generatedFile] = process.argv.slice(2);
  if (!targetFile || !generatedFile) {
    console.error("usage: node merge-config.mjs <target> <generated | ->");
    process.exit(2);
  }
  const target = readFileSync(targetFile, "utf8");
  const generated =
    generatedFile === "-"
      ? readFileSync(0, "utf8")
      : readFileSync(generatedFile, "utf8");
  /** @type {{ text: string, conflicts: string[] }} */
  let result;
  if (targetFile.endsWith(".json")) {
    const merged = mergeJson(JSON.parse(target), JSON.parse(generated));
    const unchanged =
      JSON.stringify(merged.value) === JSON.stringify(JSON.parse(target));
    result = {
      text: unchanged ? target : `${JSON.stringify(merged.value, null, 2)}\n`,
      conflicts: merged.conflicts,
    };
  } else {
    result = mergeIni(
      target,
      generated,
      target.includes("\r\n") ? "\r\n" : "\n",
    );
  }
  if (result.text !== target) writeFileSync(targetFile, result.text);
  for (const c of result.conflicts)
    console.log(`kept (differs from ai-rules): ${c}`);
  console.log(result.text !== target ? "merged" : "up to date");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
