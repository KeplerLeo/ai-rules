# ai-rules

Central, versioned repository of AI-agent rules and harness templates for my projects.
It targets **Node.js · Fastify · React · Vite · Tailwind · Prisma/Supabase**, plus **Python** and **.NET** projects.

## Current state

- `sync.sh` composes rules and writes harness files **into a project directory** from a local checkout of this repo.
- Projects import ai-rules by tag. Each project has `ai-rules.json` (`repo`, `ref`) and `scripts/ai-rules-sync.mjs`. Running the script clones `ref` into a temp folder, runs its `sync.sh` on the project and removes the clone. Nothing from ai-rules is vendored; only the generated output is committed. A tag that does not exist fails before anything is written.
- Updating a project: change `ref` in `ai-rules.json` to a newer tag, run `node scripts/ai-rules-sync.mjs --plan`, then run it without `--plan` and review the diff.
- The first release tag must be pushed before any project can import (see "Releases" below).
- Existing files are never replaced silently: hand-written content is merged, kept or reported. `--force` is the only way to replace a hand-written file.
- Verified locally with `npm test` (node:test), `npm run lint` (Biome) and `npm run typecheck` (`tsc` with a baseline gate).

## Layout

```text
rules/
├── 00-header.md            # GENERATED banner
├── 10-overview.md          # project overview skeleton ({{PROJECT_NAME}})
├── 15-repo-structure.md    # domain-driven layout (applied to JS projects)
├── 20-code-style-js.md     # JS/React style (applied to JS projects)
├── 21-node-runtime.md      # current Node.js LTS, engines and CI pinned (JS projects)
├── 25-dotnet.md            # .NET Framework / SDK rules (applied when .NET detected)
├── 30-backend-fastify.md   # Fastify conventions        → backend/api/ scope
├── 35-db-prisma.md         # applied when Prisma detected → backend/api/ scope
├── 36-db-supabase.md       # applied when Supabase detected → backend/api/ scope
├── 40-frontend-react.md    # React/Vite/Tailwind        → frontend/ scope
├── 50-testing.md           # node:test and the project's test runner
├── 60-git-hygiene.md       # one package manager per project, branches, commits
├── 70-docs-policy.md       # no status/summary .md sprawl
├── 80-security-env.md      # env vars, secrets, CORS, webhooks
├── 90-deploy-vercel.md     # applied when vercel.json exists
├── 91-docker.md            # applied when Dockerfile/compose detected
├── _template.md            # skeleton and process for new fragments
├── python-stub/AGENTS.md   # standalone AGENTS.md for Python projects
└── stubs/
    ├── CLAUDE.md                  # pointer used when symlinks are unavailable
    ├── copilot-instructions.md    # pointer for .github/copilot-instructions.md
    ├── claude-settings.json       # Claude deny rules + PreToolUse/PostToolUse hooks
    ├── devin-hooks.v1.json        # Devin PreToolUse gate and PostToolUse lint hook
    ├── harness/                   # verify skill, workflow, reviewer subagent, README skeleton
    ├── node/                      # Biome template, tsconfig template, typecheck gate, package scripts, JS CI
    ├── python/                    # ruff, mypy, pytest, pre-commit, CI
    └── dotnet/                    # .editorconfig, CI (Windows)
tools/
├── merge-agents.mjs        # merges a managed block into a hand-written AGENTS.md
└── merge-config.mjs        # adds missing keys to INI/TOML and JSON configs
```

## Bootstrap a project

Requirements: `git`, `node` (current LTS, 26) and `bash` (on Windows, Git for Windows provides it).

1. Create `ai-rules.json` in the project root, pinned to a release tag:

   ```json
   {
     "repo": "https://github.com/KeplerLeo/ai-rules.git",
     "ref": "v1.11.0"
   }
   ```

2. Download the import script from the same tag. Sync writes this script into the project on later runs, so the first copy has to come from the tag:

   ```bash
   mkdir -p scripts
   curl -fsSL -o scripts/ai-rules-sync.mjs https://raw.githubusercontent.com/KeplerLeo/ai-rules/v1.11.0/rules/stubs/import/ai-rules-sync.mjs
   ```

3. Preview what would be written, then write it:

   ```bash
   node scripts/ai-rules-sync.mjs --plan .
   node scripts/ai-rules-sync.mjs .
   ```

   `--plan` needs network access for `npx harness-score`.

4. Review the diff. Commit the harness files and `scripts/ai-rules-sync.mjs` first, then formatting fixes, then CI. `npm install` is needed afterwards, because the Node devDependencies are not installed by sync.

## Releases

Each release is a commit on `main` plus an annotated tag `vX.Y.Z` matching `VERSION`:

```bash
git tag -a vX.Y.Z -m "ai-rules vX.Y.Z" <commit>
git push origin vX.Y.Z
```

Projects pin the tag in `ai-rules.json`. A project never follows `main`.

## Usage

```bash
# Preview what would be written (writes nothing):
./sync.sh --check /path/to/project

# Dry run on a temporary copy: new files and harness-score before/after.
# The real project is never written. Needs network for npx harness-score.
./sync.sh --plan /path/to/project

# Sync one project:
./sync.sh /path/to/project

# Sync every project in MANIFEST.txt (copy MANIFEST.example.txt and fill it in):
./sync.sh --all

# Replace hand-written AGENTS.md / CLAUDE.md / copilot-instructions.md (originals kept as .bak):
./sync.sh --force /path/to/project

# Force the stack when detection is ambiguous (tokens: fastify prisma supabase react vercel docker python dotnet):
./sync.sh --stack fastify,prisma,vercel /path/to/project
```

Set `AI_RULES_NO_SCORE=1` to skip the harness-score run in `--plan`.

## Stack detection

| Signal in the project                                     | Stack token | What is applied |
|-----------------------------------------------------------|-------------|-----------------|
| `requirements.txt` or `*.py`, and no `package.json`       | `python`    | `python-stub/AGENTS.md`, Python lint/type/test/CI templates |
| `*.csproj` or `*.sln` up to three levels deep             | `dotnet`    | `25-dotnet`, `.editorconfig`, .NET CI |
| `fastify` in a `package.json`                             | `fastify`   | `30-backend-fastify`, scoped `backend/` or `api/` AGENTS.md |
| `@prisma/client` dependency or `prisma/` directory        | `prisma`    | `35-db-prisma` |
| `@supabase/supabase-js` dependency                        | `supabase`  | `36-db-supabase` |
| `react` or `vite` dependency, or `vite.config.*`          | `react`     | `40-frontend-react`, scoped `frontend/` AGENTS.md |
| `vercel.json`                                             | `vercel`    | `90-deploy-vercel` |
| `Dockerfile*` or `docker-compose*` / `compose*`           | `docker`    | `91-docker` |
| any `package.json` (root or one level down)               | JS packages | `21-node-runtime`, `15-repo-structure`, `20-code-style-js`, Biome, `tsconfig`, typecheck gate, JS CI |

## What sync writes in a target project

| File | New project | Existing project |
|------|-------------|------------------|
| `AGENTS.md` (root, `backend/`, `frontend/`) | written | hand-written: managed block added with the missing sections (`<!-- ai-rules:begin -->` … `<!-- ai-rules:end -->`); generated: rewritten |
| `CLAUDE.md` | symlink to `AGENTS.md`, or pointer stub | kept if hand-written (`--force` replaces it) |
| `.github/copilot-instructions.md` | pointer stub | kept if hand-written (`--force` replaces it) |
| `.gitignore` | `.env`, `.env.*`, `!.env.example` | lines added if missing |
| `.claude/settings.json` | deny rules + PreToolUse gate + PostToolUse lint | missing rules and hooks added; team values kept, conflicts reported |
| `.devin/hooks.v1.json` | PreToolUse gate + PostToolUse lint | missing hooks added; team hooks kept |
| `.devin/hooks/*.mjs` | gate and lint scripts | written only if absent |
| `.devin/skills/verify-change/SKILL.md`, `.devin/workflows/verify.md`, `.claude/agents/reviewer.md`, `README.md` | written | written only if absent |
| `ruff.toml`, `mypy.ini`, `pytest.ini` (Python) | written | missing sections and keys added; team values kept, conflicts reported |
| `.pre-commit-config.yaml`, `.github/workflows/ci.yml` | written | kept if present |
| `.editorconfig` (.NET) | written | kept if present |
| `tsconfig.json`, `scripts/typecheck-baseline.mjs`, `typecheck-baseline.txt` (per JS package) | written | kept if present |
| `package.json` (per JS package) | `lint`, `format`, `typecheck`, `test` scripts and devDependencies | missing scripts and dependencies added; team values kept, conflicts reported |
| `biome.json` (root, JS projects) | written | kept if present |
| `.github/workflows/ci.yml` (JS projects) | one matrix job per package: `npm ci`, lint, typecheck, test | kept if present |

Generated files start with a `GENERATED by ai-rules` banner. Hand-written files are never edited except for the managed block in `AGENTS.md` and the missing keys in configs.

`sync.sh` never creates a `LICENSE`. Without one, `HYG-05` stays at 0 points. That is a deliberate choice, not a gap to fill automatically.

## JavaScript toolchain

- **Lint and format:** Biome (`npm run lint`, `npm run format`). `biome.json` is written once at the root.
- **Tests:** `node --test` (`npm test`).
- **Typecheck:** `npm run typecheck` runs `tsc` with `checkJs` and `strict`, then compares the errors with `typecheck-baseline.txt`. The gate fails only on errors missing from the baseline. Accept the current state once with `npx tsc -p tsconfig.json --pretty false > tsc-output.txt` followed by `node scripts/typecheck-baseline.mjs tsc-output.txt typecheck-baseline.txt --update`. The baseline should only shrink.
- **CI:** one job per package found at the root or one level down, on Node 26, with `npm ci` before each step. Projects need a committed lockfile (`package-lock.json`).
- The new devDependencies are not installed by sync. Run `npm install` in each package after syncing.

## Adopting in an existing project

1. `./sync.sh --plan <project>`. Read the new files and the score delta.
2. Create a branch in the project (for example `chore/harness`).
3. `./sync.sh <project>`. Review the diff. Conflicts printed by the merge step are decisions for the team, not errors.
4. Commit in separate commits: harness files, then formatting changes (for example `ruff format` or `biome check --write`), then CI.
5. Only after the team agrees, use `--force` to replace a hand-written `AGENTS.md`, `CLAUDE.md` or `copilot-instructions.md`.

Running Biome, ruff or mypy on legacy code will usually fail on the first run. Fix that in a formatting commit before enabling the CI job.

The score counts files that exist, not whether the agent uses them. Treat a higher level as "the harness is in place", and check the rules against real work.

## Line endings

`.gitattributes` sets `* text=auto eol=lf`. Templates and scripts must stay LF, because copied frontmatter and shell scripts break with CRLF. A test fails if a template, tool or hook is committed with CRLF.

## Tests

```bash
npm test          # node:test suites for sync.sh, merges, hooks, typecheck gate and docs
npm run lint      # Biome
npm run typecheck # tsc (strict checkJs), the repo's own tsconfig
```

## Adding a rule (new footgun → new fragment)

When a recurring footgun shows up in a project, codify it here once instead of patching every repo:

1. Copy `rules/_template.md` to `rules/NN-topic.md`, using the next free number in the right range (see `_template.md`).
2. Write the rule. Footguns with their motivation beat bare mandates. Keep it terse: every line costs context tokens in every agent session.
3. Wire it in `sync.sh`: add it to the unconditional `frags` list, or gate it behind a stack token or scoped directory. New detection signals go in `detect_stack()` and in the table above.
4. Add a test in `tests/`, bump `VERSION` and `package.json` together, and add a `CHANGELOG.md` entry.
5. Run `npm test && npm run lint && npm run typecheck`, then `./sync.sh --all` from a checkout that has `MANIFEST.txt`.

Decisions taken so far (licence, package manager, typing strategy, Python version) are listed in `AGENTS.md` under "Decisões registradas".
