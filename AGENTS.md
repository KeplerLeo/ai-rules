# ai-rules — agent instructions

## Project overview

`ai-rules` is a central, versioned repository of AI-agent rules. It is not an application. `rules/` holds numbered rule fragments, and `sync.sh` composes them into `AGENTS.md` files inside target projects listed in `MANIFEST.txt`. Target projects carry only the generated output and never reference this repository by path.

## Layout

- `rules/` — numbered rule fragments, the single source of truth per topic.
- `rules/stubs/` — templates written to targets: `CLAUDE.md` and Copilot pointers, the Claude and Devin hook configs, and subfolders: `rules/stubs/harness/` (verify skill, workflow, reviewer subagent, README), `rules/stubs/python/` (ruff, mypy, pytest, pre-commit, CI), `rules/stubs/dotnet/` (editorconfig, CI) and `rules/stubs/node/` (strict `tsconfig.json`, typecheck baseline gate, `biome.template.json`, `package.fragment.json` with the standard scripts and devDependencies, and the JS `ci.yml` that runs lint, typecheck and tests per package).
- `rules/25-dotnet.md`, `rules/21-node-runtime.md` — fragments applied by stack.
- `sync.sh` — stack detection (`detect_stack`) and writers: `write_out`, `link_claude`, `write_copilot`, `write_harness`, `write_agent_assets`, `write_stack_templates`, `write_node_typecheck`, `merge_or_copy`, `plan_project` (`--plan`).
- `tools/merge-agents.mjs` — merges a managed block into a hand-written `AGENTS.md`. `tools/merge-config.mjs` — adds missing keys to INI/TOML and JSON configs without replacing values.
- `.github/workflows/ci.yml` — CI: tests, lint, typecheck and the `harness-score --min-level 4` gate.
- `tests/` — `node:test` suites: sync behaviour, merges, hooks, typecheck gate, line endings and documentation consistency.
- `.devin/` — Devin hooks (`hooks.v1.json`), hook scripts, skill and workflow for this repository.
- `.claude/` — Claude Code deny rules, a reviewer subagent and scoped rules.
- `.gitattributes` — `* text=auto eol=lf`. Templates and scripts must stay LF so copied frontmatter parses on Windows.
- `VERSION`, `CHANGELOG.md` — release metadata. Keep `package.json` `version` equal to `VERSION`.

## Build, test and lint commands

- Install: `npm ci`
- Test: `npm test`
- Lint: `npm run lint` (Biome). Fix with `npm run format`.
- Typecheck: `npm run typecheck` (TypeScript, `strict` with `checkJs`).
- Preview a sync without writing: `./sync.sh --check <project-dir>`
- Sync one project: `./sync.sh <project-dir>`; sync all: `./sync.sh --all`
- Harness score: `npx harness-score`; CI gate: `npx harness-score --min-level 4`

## Conventions

- Node: always the current LTS line (v26 today). CI, `engines` and `@types/node` must match it.
- Bash: `set -euo pipefail`; quote every variable; prefer `[[ ]]` for pattern tests.
- JavaScript: ES modules (`.mjs`), Biome formatting (2 spaces), JSDoc types checked by `tsc`.
- Every new `sync.sh` behaviour needs a case in `tests/sync.test.mjs`.
- Every new footgun becomes a rule fragment, not a note in the chat.
- Commits: one concern per commit; no force push to `main`.
- Do not add or remove comments unless the task asks for it.

## Decisões registradas

- **Licença:** nenhuma por padrão. O repo não tem `LICENSE`, e o `sync.sh` não cria um. Escolher licença é decisão do responsável, não do agente.
- **Importação pelos projetos:** por tag fixada. Cada projeto tem `ai-rules.json` (`repo`, `ref`) e `scripts/ai-rules-sync.mjs`, que clona a tag em pasta temporária e roda o `sync.sh` dela. Nada é vendorizado; só o output gerado é commitado. Cada release tem tag anotada `vX.Y.Z` igual a `VERSION`.
- **Gerenciador de pacotes Node:** npm, um único lockfile (`package-lock.json`) versionado por pacote.
- **Tipos em JavaScript (LoopDesk):** `checkJs` com `strict`, com gate por baseline (`rules/stubs/node/typecheck-baseline.mjs`): o CI só falha com erro que não está na baseline versionada, e a baseline só deve diminuir. Medido sem aplicar: backend com 61 erros (4 arquivos, todos legado); frontend com 138 erros (13 arquivos). Migração para TypeScript fica para depois.
- **mypy (Python):** `check_untyped_defs` global; código legado isolado por módulo em `ignore_errors`, nunca `ignore_errors` global.
- **Python no CI:** 3.14, a versão do host onde `iniciar_servidor.bat` roda.
- **.NET:** sem analyzer no build por enquanto. O template só traz `.editorconfig` e CI, sem alterar `*.csproj` ou `Directory.Build.props`.

## Never

- Edit generated `AGENTS.md` or `CLAUDE.md` files in target projects. Change the fragment here and re-sync.
- Overwrite a non-generated file in a target project without a `.bak` backup. Existing configs are merged, never replaced: `ruff.toml`, `mypy.ini`, `pytest.ini`, `.claude/settings.json` and `.devin/hooks.v1.json` get missing keys and hooks, and a value the team already set is kept and reported. Other harness files (`tsconfig.json`, CI, hook scripts) are written only when absent.
- Commit `.env` files or any credential. `.gitignore` already blocks `.env` and `.env.*` except `.env.example`.
- Bypass the hooks: no `--no-verify` and no removal of `.devin/hooks.v1.json` to make a command pass.

## Adding a rule

1. Copy `rules/_template.md` to the next free `rules/NN-topic.md`.
2. Wire it in `sync.sh` (unconditional list or a stack gate).
3. Add or update tests, bump `VERSION`, add a `CHANGELOG.md` entry.
4. Run `npm test && npm run lint && npm run typecheck`, then `./sync.sh --all`.

See the `rules-sync` skill in `.devin/skills/rules-sync/SKILL.md` for the full procedure.
