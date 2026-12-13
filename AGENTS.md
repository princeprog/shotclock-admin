# Shotclock Super Admin

- Work in this repository and preserve unrelated changes. Read the workspace AGENTS and relevant workspace documentation when available. This is the separate administrator portal on 3103.
- Use pnpm and the existing Next.js App Router, shadcn Base UI, Tailwind and TanStack Query conventions. Consult modern-web-guidance before frontend implementation. Preserve responsive keyboard access, required labels and light and dark themes.
- Keep the upstream URL, session cookie handling and bearer credentials server-only. Restrict the gateway to approved NestJS admin routes. Keep login data, passwords and tokens out of URLs, client caches, persisted state, diagnostics and fixtures. Use synthetic test values.
- Verify contracts against the API. The API owns permissions, confirmation windows, audits and organization transitions. Update gateway tests when editing the allowlist.
- Prefer targeted lint and `pnpm test`. Follow workspace instructions for builds and typechecks. If a full typecheck is authorized, run the local binary alone with NODE_OPTIONS=--max-old-space-size=2048. Confirm stopped check processes have exited.
- Document durable changes here or in README.md as appropriate. Commit verified changes on the current branch using a conventional message. Push only when requested.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
