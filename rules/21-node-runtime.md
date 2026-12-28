## Node.js Runtime

- **Always use the current Active LTS line of Node.js.** Non-LTS (odd or Current) lines lose support early and ship without the long fix window that production needs.
- Pin the runtime in two places and keep them equal: `package.json` `engines.node` (as `>=<major>`) and every CI `node-version`. A mismatch means CI tests a runtime the project does not declare.
- Keep `@types/node` on the same major as the runtime, so type checks reflect the APIs that actually exist.
- When a new LTS line is promoted, bump `engines`, CI and `@types/node` in one change, and run the test suite on the new runtime before merging.
- Check the current LTS line at https://nodejs.org/en/about/previous-releases before choosing a major. Do not rely on memory for this value.
