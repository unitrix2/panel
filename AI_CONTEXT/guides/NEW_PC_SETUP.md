# New PC setup

Install Git, Node.js 22 with npm and a code editor. GitHub CLI is optional for repository access. Sign in interactively if needed. Reading or developing the local UI does not require production credentials.

```sh
git clone https://github.com/unitrix2/panel.git
cd panel
git status -sb
node --version
npm ci
node AI_CONTEXT/scripts/verify-context.mjs
npm run dev
```

For an existing clone, check remote and local work before syncing. Use the URL Vite prints. The local UI uses the device mode on an ordinary Vite localhost port. The cloud branch is selected by hostname, port 8787 or a rail-cloud meta tag. Read src/cloud/client.ts if behavior differs.

## Backend work

- Run `node server/test.mjs` for isolated in-memory libSQL tests and mocked SSO. This does not require a live database. Run `npm run build` for TypeScript and frontend bundling.
- For full local integration, build first, then use `npm run cloud:dev` with an isolated test database and an appropriate test service binding. Check wrangler.worker.jsonc before starting. Do not point a test run at production.
- Environment names include TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, PDF_KEY, PDF_INITIAL, SETUP_KEY, SSO_OWNER_IDS and optional GOOGLE_CLIENT_ID. Use approved private environment storage. Do not commit values or put them into AI_CONTEXT. Production secrets do not come with a clone.
- Use project-local Wrangler through npm. For authorized deployments check `npx wrangler whoami` privately. An authenticated GitHub account alone does not grant Cloudflare or Turso access.

For the next AI session use [the short prompt](../QUICK_START.md).
