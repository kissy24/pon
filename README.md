# Pon!

One shared planning poker table built with React, TypeScript, Tailwind CSS and Bun WebSockets.

![A planning round with three of four votes and a live average](docs/table-desktop.png)

[Join screen](docs/join-desktop.png) · [Mobile layout](docs/table-mobile.png) · [Development and review guide](AGENTS.md)

## Run locally

Use Node.js 24 and Bun 1.4.5 (see `packageManager` in `package.json`). From the project root:

```sh
bun install --frozen-lockfile --ignore-scripts
bun server.ts
```

In a second terminal, run `bun run dev` and open [http://localhost:5173](http://localhost:5173). Try two tabs with different names.

1. Enter a unique display name and select **Join table**. Names are trimmed, Unicode-normalized and limited to 32 UTF-16 code units.
2. Choose a card. Everyone can see the vote immediately. Choose another card to change it.
3. Once two or more people have voted, the table shows the mean to one decimal place and its size (S below 5, M below 21, L below 89, XL otherwise).
4. **Clear votes** resets everyone's cards. **Leave** removes your name and vote. If the connection drops, Pon reconnects and reads the current table without replaying old votes.

## Checks

```sh
bun run check  # ESLint, TypeScript, unit tests and loopback WebSocket tests
bun audit      # check the lockfile against registry advisories
bun run build
bun x --no-install playwright install --only-shell chromium
bun run e2e    # launches its own backend and Vite preview on ports 44000 and 44173
```

The Chromium tests cover two browser contexts, keyboard and mobile use, automated accessibility checks and recovery after a disconnect. On Linux, add `--with-deps` to the browser installation if required. To use a matching local Chromium binary instead, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

Install [pre-commit](https://pre-commit.com/#installation) and run `pre-commit install` once per checkout. Use `pre-commit run --all-files` for a full local pass. [CI](.github/workflows/ci.yml) runs on pull requests and pushes to `main`. The [Codex reviewer](.codex/agents/pon_reviewer.toml) is separate from CI; see [AGENTS.md](AGENTS.md#independent-codex-review) for the read-only invocation.

## Network and deployment

- Bun listens on `127.0.0.1:4000`. Set `PORT` in **both** terminals to change the backend port. Vite dev and preview proxy same-origin `/ws` requests. Use `bun run preview` on port 4173 only for local build checks.
- The default allowed browser origins are HTTP on `localhost`, `127.0.0.1` and `[::1]` at ports 5173 and 4173. To replace them, set `ALLOWED_ORIGINS` on the backend to comma-separated, exact origins, e.g. `https://planning.example.org` (no path or trailing slash).
- For shared use, serve `dist/` from the site root behind HTTPS with an SPA fallback for `/poker`. Forward WebSocket upgrades for `/ws` to the loopback server, preserving the browser's `Origin`. Configure security headers at the proxy; [Vite preview headers](vite.config.ts) do not ship with static files. Update the server and browser assets together.
- **Use a trusted network or an authenticated reverse proxy.** Origin checks are not authentication. This is one in-memory table, not private rooms. All participants can clear the table. Use one server process; restarting it drops the votes.

[MIT](LICENSE) · [kissy24](https://github.com/kissy24)
