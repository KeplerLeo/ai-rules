# Release a new ai-rules version

Use this workflow when a set of rule changes is ready to ship.

1. Run `npm test`, `npm run lint` and `npm run typecheck`. Stop on any failure.
2. Pick the bump: patch for wording fixes, minor for new fragments or new sync behaviour, major for breaking changes to `sync.sh` flags or output layout.
3. Update `VERSION` and `package.json` `version` to the same number.
4. Add a `CHANGELOG.md` entry dated today, listing each fragment or script change.
5. Run `./sync.sh --check` on each project in `MANIFEST.txt` and review the output.
6. Show the diff to the user and wait for approval before committing or syncing.
