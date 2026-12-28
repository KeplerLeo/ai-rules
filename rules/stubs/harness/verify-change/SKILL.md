---
name: verify-change
description: Use when a code change is finished and before reporting it as done, to run this project's tests, linters and type checks and report the real result.
---

# verify-change

## Procedure

1. Find the verification commands. Read the "build, test and lint" section of `AGENTS.md`. If it does not exist, read the manifest (`package.json` scripts, `pytest.ini`, `pyproject.toml`, `*.csproj`, `Makefile`) and list the commands it defines.
2. Run the test, lint and type-check commands in that order. Stop at the first failure and fix it before continuing.
3. Report each command with its exact exit code. Do not write "passes" unless the command ran in this session.
4. If a verification command does not exist, say so. Do not invent one.

## Never

- Skip a failing check to finish faster.
- Report success from an earlier run.
