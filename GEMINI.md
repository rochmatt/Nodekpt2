# NodeKPT frontend design sandbox

This repository is the standalone frontend for UI work. Run the scripts from the repository root. Read README.md for preview behavior and limitations.

Work on layouts, components, responsive CSS, typography, theme tokens, and accessibility. Preserve route names, component interfaces, translation keys, and API field names so UI changes can be ported back to the main NodeKPT frontend.

Use synthetic data from `src/preview/api.mjs`. All API calls use `previewFetch`. Extend that adapter with synthetic records for screens that need more content. The top preview navigation selects a synthetic portal role on a full page load.

Keep this sandbox self-contained: no backend, production API forwarding, database, production credentials, external payment flows, or server operations. Never request JWT_SECRET, CSRF_SECRET, NODE_CREDS_KEY, or real account passwords. Keep CSP and preview write blocking in place.

Run `npm run test:preview` and `npm run build` after edits. Use `npm run lint -- <changed files>` for focused checks; inherited screens may contain existing lint findings.

The original app used Next.js 16.4.3, React 19, next-intl, Tailwind 4 with prefix `nk`, shadcn source primitives, and existing CSS modules. Keep changes compatible with the installed package versions.
