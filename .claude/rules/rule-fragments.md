---
paths:
  - "rules/**"
---

# Rule fragment rules

- Start from `rules/_template.md` and keep the numbering map.
- Each fragment states one topic. Explain the footgun that motivated it.
- Keep each file under 500 lines. Prefer 100 lines or fewer, because the fragments are concatenated into every target `AGENTS.md`.
- Use `{{PROJECT_NAME}}` and `{{AI_RULES_VERSION}}` only; `sync.sh` expands those two placeholders.
