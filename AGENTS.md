# Pon development guide

Pon is a single-table planning poker app. Keep the React UI, shared protocol, and Bun WebSocket server in sync. Preserve join, vote, average, clear, and leave behavior unless a product change is requested.

- Use Node.js 24 and the Bun version pinned in `package.json`. Install with `bun install --frozen-lockfile --ignore-scripts`; commit the lockfile with dependency updates. Check peer compatibility and audit dependency changes.
- Before handing off, run `bun run check`. For UI, protocol, or deployment-facing changes, also run `bun run build`, install Chromium with `bun x --no-install playwright install --only-shell chromium`, and run `bun run e2e`. Test through the app's browser entry point; exercise two independent clients when changing shared state. Cover the normal path, a regression case, and mobile/keyboard behavior where relevant.
- For local commit checks, install the [pre-commit CLI](https://pre-commit.com/#installation), run `pre-commit install` once, and use `pre-commit run --all-files` to check the current tree explicitly. Commit-time checks use the staged file contents. CI runs `bun audit`, checks, build, and browser tests with a frozen lockfile. Keep CI read-only and do not add secrets or model calls.
- Keep WebSocket identity tied to the connection, validate input at the boundary, and avoid logging player names or inventing authentication guarantees. For defensive changes, test expected validation and state transitions, not attack replication.
- Default to one implementer. Delegate genuinely independent work with non-overlapping ownership and explicit acceptance checks. For protocol, dependency, CI, or multi-area changes, use one independent reviewer before handoff; the implementer owns fixes and reruns the affected checks.

## Independent Codex review

From the trusted project root, start a separate `codex --sandbox read-only --ask-for-approval never` session and ask: “Spawn one `pon_reviewer` to review my current diff against main, wait for it, and summarize findings.” Include the intended behavior and the base ref if different from main. For a committed topic branch, use its merge base with main; include any tracked working-tree edits and relevant untracked files. The separate session enforces read-only filesystem access; the [project agent definition](https://learn.chatgpt.com/docs/agent-configuration/subagents) does not override parent permissions. Use manual review if subagents are unavailable. Report what was actually checked and what remains unverified.
