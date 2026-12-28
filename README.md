# ai-rules

Central, versioned repository of AI-agent rules for my projects, inspired by the
`storytold/artcraft-services` model (hierarchical `AGENTS.md` + `CLAUDE.md` pointer),
generalized for the stack: **Node.js · Fastify · React · Vite · Tailwind · Zustand · Prisma/Supabase**.

## How it works

`rules/` contains numbered rule **fragments** (single source of truth per topic).
`sync.sh` detects a target project's stack and **composes** the right fragments into
`AGENTS.md` files inside that project. Projects only carry the generated output —
they never reference this repo by path.

```text
rules/
├── 00-header.md          # GENERATED banner + AGENTS.local.md note
├── 10-overview.md        # per-project overview skeleton ({{PROJECT_NAME}})
├── 15-repo-structure.md  # canonical domain-driven layout (modules/ + shared/)
├── 20-code-style-js.md   # universal JS/React style
├── 21-node-runtime.md    # current Node.js LTS, engines + CI pinned (package.json only)
├── 30-backend-fastify.md # Fastify conventions        → backend/api/ scope
├── 35-db-prisma.md       # applied when prisma detected → backend/api/ scope
├── 36-db-supabase.md     # applied when supabase detected → backend/api/ scope
├── 40-frontend-react.md  # React/Vite/Tailwind/Zustand → frontend/ scope
├── 50-testing.md         # vitest + node:test for new code
├── 60-git-hygiene.md     # one package manager, .gitignore rules
├── 70-docs-policy.md     # no status/summary .md sprawl
├── 80-security-env.md    # env vars, secrets, CORS, webhooks
├── 90-deploy-vercel.md   # applied when vercel.json exists
├── 91-docker.md          # applied when Dockerfile/compose detected
├── _template.md          # skeleton + process for adding new fragments
├── python-stub/AGENTS.md # standalone template for Python projects
└── stubs/
    ├── CLAUDE.md                 # pointer file (fallback when symlinks unavailable)
    └── copilot-instructions.md   # pointer file for .github/copilot-instructions.md
```

## Usage

```bash
# Preview what would be generated for one project (writes nothing):
./sync.sh --check /path/to/project

# Sync one project:
./sync.sh /path/to/project

# Sync every project listed in MANIFEST.txt:
./sync.sh --all

# Replace hand-written AGENTS.md / CLAUDE.md (backed up to .bak):
./sync.sh --force /path/to/project

# Dry run on a temporary copy: new files and harness-score before/after
# (the real project is never written):
./sync.sh --plan /path/to/project

# Force the stack when detection is ambiguous:
./sync.sh --stack fastify,prisma,vercel /path/to/project
```

### Typecheck gate with a baseline (JavaScript)

Each JS package gets `tsconfig.json` (`checkJs` + `strict`), `scripts/typecheck-baseline.mjs` and an empty `typecheck-baseline.txt`. Run it after `tsc`:

```bash
npx tsc -p tsconfig.json --pretty false > tsc-output.txt; node scripts/typecheck-baseline.mjs tsc-output.txt typecheck-baseline.txt
```

The gate fails only on errors missing from the baseline. To accept the current state once, run the script with `--update` and commit the baseline. The baseline should only shrink: fixed errors are reported, not required to be removed.

### Adopting in an existing project

1. `./sync.sh --plan <project>` — read the new files and the score delta.
2. Create a branch in the project (`chore/harness`).
3. `./sync.sh <project>` — a hand-written `AGENTS.md` is kept as is; the sections it lacks are added inside a managed block (`<!-- ai-rules:begin -->` … `<!-- ai-rules:end -->`). Hand-written `CLAUDE.md` and Copilot files are skipped. Existing `ruff.toml`, `mypy.ini`, `pytest.ini`, `.claude/settings.json` and `.devin/hooks.v1.json` get the missing keys and hooks; values the team already set are kept, and conflicts are printed for a decision. Existing config files (`ruff.toml`, `pytest.ini`, `.editorconfig`, hooks, README) are kept.
4. Review the diff. Commit in separate commits: harness files, then any formatting changes.
5. Only after the team agrees, replace a hand-written `AGENTS.md` with `--force` (the original is kept as `.bak`).

`sync.sh` never creates a `LICENSE`. Without one, `HYG-05` stays at 0 points. That is a deliberate choice, not a gap to fill automatically.

The score counts files that exist, not whether the agent uses them. Treat a higher level as "the harness is in place", and check the rules against real work.

### What sync writes in the target project

| File                              | Contents                                                 |
|-----------------------------------|----------------------------------------------------------|
| `AGENTS.md`                       | Composed rules for the detected stack                    |
| `CLAUDE.md`                       | Symlink to `AGENTS.md`, or a pointer stub on Windows     |
| `.github/copilot-instructions.md` | Pointer stub for GitHub Copilot (repo root only)         |
| `backend/` or `api/AGENTS.md`     | Backend + detected DB fragments (if dir exists)          |
| `frontend/AGENTS.md`              | Frontend fragment (if dir exists)                        |
| `.gitignore`                      | `.env`, `.env.*` and `!.env.example` added if missing    |
| `.claude/settings.json`           | Deny rules + `PreToolUse` gate hook, only if absent      |
| `.devin/hooks.v1.json`            | `PreToolUse` gate hook for `exec`, only if absent        |
| `.devin/hooks/gate-destructive.mjs` | Gate script (blocks force push, hard reset, `rm -rf /`), only if absent |
| `.claude/settings.json`           | Deny rules (force push, hard reset, `.env` reads), only if absent |
| `AGENTS.local.md`                 | Optional, hand-written per project — **never overwritten**|

Each generated file starts with a `GENERATED by ai-rules` banner. Existing files
without the banner (AGENTS.md, CLAUDE.md, copilot-instructions.md) are backed up
to `.bak` before being replaced — sync never destroys hand-written content.

## Adding a rule (new footgun → new fragment)

When a recurring footgun shows up in a project, codify it here once instead of
patching every repo:

1. Copy `rules/_template.md` to `rules/NN-topic.md` — pick the next free number
   in the right range (see `_template.md` for the numbering map).
2. Write the rule. Footguns-with-motivation beat bare mandates; keep it terse —
   every line costs context tokens in every agent session.
3. Wire it in `sync.sh`: append to the unconditional `frags` list, or gate it
   behind a stack token/scoped dir. New detection signals go in `detect_stack()`
   and in the table below.
4. Bump `VERSION`, log it in `CHANGELOG.md`, then `./sync.sh --all`.

## Detection rules

| Signal in project                              | Fragments applied             |
|------------------------------------------------|-------------------------------|
| `fastify` in `package.json` deps               | 30-backend-fastify            |
| `@prisma/client` dep or `prisma/` dir          | 35-db-prisma                  |
| `@supabase/supabase-js` dep                    | 36-db-supabase                |
| `vite.config.*` or `react`/`vite` deps         | 40-frontend-react             |
| `vercel.json`                                  | 90-deploy-vercel              |
| `Dockerfile*`/`docker-compose*.yml`/`compose.*`| 91-docker                     |
| `requirements.txt`/`*.py`, no `package.json`   | python-stub (copied as-is)    |
| `backend/`, `api/`, `frontend/` dirs           | scoped AGENTS.md per dir      |
