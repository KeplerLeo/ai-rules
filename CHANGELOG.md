# Changelog

## 1.11.0 — 2026-12-29

- Import by tag: every project receives `scripts/ai-rules-sync.mjs` and
  `ai-rules.json` (`repo` and `ref`, pinned to the release that generated them).
  `node scripts/ai-rules-sync.mjs [--check | --plan | --force] [--stack a,b] [dir]`
  clones that tag into a temp folder, runs its `sync.sh` on the project and removes
  the clone. Nothing from ai-rules is vendored; only the generated output is committed.
  A missing tag fails before anything is written.

## 1.10.0 — 2026-12-29

- JavaScript projects get one standard toolchain: Biome for lint and format
  (`biome.json` at the root, written only when absent), `node --test` for tests,
  and a `tsc` strict `checkJs` typecheck that is the baseline gate itself
  (`typecheck-baseline.mjs --run`), so CI never fails on legacy errors already in the baseline.
- `package.json` is merged, not replaced: `lint`, `format`, `typecheck`, `test` and
  the devDependencies are added when missing. A script the team already defines
  (for example an `oxlint` lint) is kept and reported as a conflict.
- JS CI workflow (`.github/workflows/ci.yml`, only when absent): one matrix job per
  package found at the root or one level down, running `npm ci`, lint, typecheck and tests on Node 26.
- `typecheck-baseline.mjs --run <baseline>` runs `tsc` and compares, so the
  script works as the single typecheck command.

## 1.9.0 — 2026-12-29

- Line endings: `.gitattributes` pins text files to LF, so templates and scripts
  copied to Windows targets keep valid frontmatter. A test fails if a template,
  tool or hook is committed with CRLF.
- `AGENTS.md`, `--help` and the layout docs now describe the current writers,
  merge tools and stack tokens (including `dotnet`).
- Existing config files are merged, not skipped: `ruff.toml`, `mypy.ini`,
  `pytest.ini` get the missing sections and keys (INI/TOML, line-based);
  `.claude/settings.json` and `.devin/hooks.v1.json` get the missing deny rules and
  hooks (JSON; hooks deduplicated by command). A value the team already set is
  never replaced; conflicts are printed for a human to decide. `tools/merge-config.mjs`
  does the merge. `tsconfig.json`, pre-commit and CI files are still copied only when absent.

- Hand-written `AGENTS.md` (root and scoped) is enriched, not skipped: the sections
  it lacks are added inside a managed block delimited by `<!-- ai-rules:begin -->`
  and `<!-- ai-rules:end -->`. Human content is never edited and reruns are
  idempotent. `tools/merge-agents.mjs` does the merge. `CLAUDE.md` and Copilot files
  are still skipped unless `--force`.

- Typecheck gate with a baseline for every JS package (`package.json`, at the root
  or one level down): `scripts/typecheck-baseline.mjs` fails only on TypeScript
  errors missing from `typecheck-baseline.txt` (line and column ignored), with a
  strict `checkJs` `tsconfig.json`. Existing files are never overwritten. Applies
  even when no framework is detected.

## 1.8.0 — 2026-12-28

- Agent assets are written when absent: `.devin/skills/verify-change/SKILL.md`
  (procedure to run the project's own checks), `.devin/workflows/verify.md`,
  `.claude/agents/reviewer.md` (read-only reviewer subagent) and a `README.md`
  skeleton with the project name. Existing files are never overwritten.
- `--plan <dir>`: dry run on a temporary copy (`.env*`, `node_modules` and `.git`
  excluded). Lists the files that would be added and the harness-score before and
  after. The real project is never written.
- Templates are stored with LF line endings, so frontmatter parses in target projects.
- Adoption steps in the README (plan, branch, sync, review, `--force` only on approval).

## 1.7.0 — 2026-12-28

- Existing projects are protected: a hand-written `AGENTS.md`, `CLAUDE.md` or
  `.github/copilot-instructions.md` is skipped, not replaced. Use `--force` to
  replace it (the original is kept as `.bak`).
- Monorepo support: the Node runtime rule applies when any `package.json` exists
  (root or one level down), and the mixed-lockfile warning checks every package.
  Lockfiles are reported, never changed.
- .NET stack (`dotnet`): detected from `*.csproj` / `*.sln` up to three levels
  deep. Adds `rules/25-dotnet.md`, `.editorconfig` and a Windows CI workflow
  (MSBuild + `dotnet test` when a test project exists).
- Python stack: adds `ruff.toml`, `mypy.ini`, `pytest.ini`, `.pre-commit-config.yaml`
  and a CI workflow (ruff, format check, mypy, pytest). Existing files are kept.
- `15-repo-structure.md` and `20-code-style-js.md` apply only when a `package.json`
  exists, so .NET projects do not receive JavaScript style rules.
- Harness files add a PostToolUse feedback hook (`lint-after-edit.mjs`): ruff for
  `.py`, Biome for `.js`/`.json` when installed. Also wired in Claude settings.

## 1.6.0 — 2026-12-28

- Fix: the `.claude/settings.json` template now declares a `hooks.PreToolUse`
  gate. Before, it held only `permissions`, so harness-score reported
  `HKS-01 invalid-hook-config` in every target project.
- `sync.sh` writes the destructive-command gate into targets: `.devin/hooks.v1.json`
  and `.devin/hooks/gate-destructive.mjs` (copied from this repo's single source).
  All harness files go through `copy_if_absent`, which never overwrites.
- Targets that already received the 1.5.0 `.claude/settings.json` keep it (no
  overwrite). Add the `hooks` block manually or delete the file and re-sync.
- Measured: a Fastify target synced with 1.6.0 scores L2 (46/105), up from L1 (38/105).

## 1.5.0 — 2026-12-28

- `sync.sh` now writes harness files into target projects, never overwriting:
  - `.gitignore` gets `.env`, `.env.*` and `!.env.example` (idempotent, CRLF-safe).
  - `.claude/settings.json` from `rules/stubs/claude-settings.json` (deny rules for
    force push, hard reset and `.env` reads), only when the file is absent.
- New fragment `21-node-runtime.md`: always the current Node.js Active LTS line;
  `engines.node`, CI `node-version` and `@types/node` kept on the same major.
  Applied to JS projects (those with `package.json`) only.
- Repository harness: `package.json` tooling (`npm test`, `npm run lint`,
  `npm run typecheck`), `node:test` suite covering `sync.sh` and the Devin hooks,
  Biome + strict TypeScript (`checkJs`), husky + lint-staged pre-commit,
  `.devin/` hooks (destructive-command gate, Biome feedback), skill, workflow,
  Claude subagent and scoped rules, root `AGENTS.md`, and CI with a
  `harness-score --min-level 4` gate.

## 1.4.0 — 2026-10-14

- `60-git-hygiene.md` expanded with two new sections:
  - **Branches**: trunk-based workflow off `main`, `<type>/<scope>-<short-desc>`
    naming (`feat|fix|chore|refactor|docs|test|hotfix`), one concern per branch,
    always pull `main` before branching, rebase-before-PR, `main` always
    deployable, `hotfix/*` exception with back-porting requirement.
  - **Atomic Commits**: each commit builds and does one thing, `git add -p` for
    splitting working trees, refactor → feature → docs/tests ordering, squash
    WIP before merge, Conventional Commits only when the repo already uses them,
    no amend/force-push on reviewed PRs.

## 1.3.0 — 2026-10-14

- New fragment `15-repo-structure.md`: canonical domain-driven layout —
  `backend/src/modules/{domain}/{routes,service,repository,schemas}` +
  `shared/` for cross-cutting; one-way `routes → service → repository → ORM`;
  `api/` reserved for Vercel serverless; gradual convergence for existing
  projects. Applied unconditionally to all JS projects.
- `30-backend-fastify.md` rewritten for the modular domain model
  (modules/, shared/plugins/, shared/errors/).
- `35-db-prisma.md` / `36-db-supabase.md`: ORM confined to `*.repository.js`;
  singleton clients moved to `src/shared/clients/`.
- `20-code-style-js.md` / `40-frontend-react.md`: aligned to the real frontend
  convention — `src/services/api.js` (not `lib/`).

## 1.2.0 — 2026-10-14

- New fragment `91-docker.md` + `docker` stack token: detects `Dockerfile*`,
  `docker-compose*.yml`, `compose.{yml,yaml}` at root or one level deep.
  Covers real footguns found in existing projects: `.env` baked into images,
  hardcoded compose passwords, missing `.dockerignore`, unpinned/non-LTS base
  images (rule: `lts-alpine` or explicit LTS major, never `:latest`), `|| true`
  in CMD swallowing migration failures, empty committed Dockerfiles.

## 1.1.0 — 2026-10-14

- sync.sh now writes `.github/copilot-instructions.md` (pointer stub) at the
  project root for every synced project.
- `rules/_template.md`: skeleton + documented process for adding new fragments
  when new footguns emerge.
- Fix: hand-written `CLAUDE.md` files are now backed up to `.bak` before being
  replaced (previously deleted without backup).
- Stubs now carry the `GENERATED by ai-rules` banner for consistent
  foreign-file detection.

## 1.0.0 — 2026-10-14

- Initial release. Rule fragments for: JS code style, Fastify backend, Prisma,
  Supabase, React/Vite/Tailwind/Zustand frontend, testing (Vitest + node:test for
  new code), git hygiene, docs policy (anti doc-sprawl), security/env, Vercel
  deploy. Python stub. `sync.sh` with stack detection, `--check`, `--all`,
  `--stack` override, CLAUDE.md symlink-or-stub.
