# AGENTS Instructions

## Local development

Use the pnpm version pinned in `package.json`. Enable Corepack first. Install
Corepack separately if your Node distribution omits it.

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

> [!WARNING]
> Check that credentials from a shared environment point at a development
> database before starting the app or running migrations.

Start from `.env.example` and put development values in `.env.local`. Use a
dedicated Neon development branch or a compatible local proxy for
`POSTGRES_URL`, and create a separate GitHub OAuth app for local sign-in.
Set `NEXTAUTH_URL` to your local app URL and generate a local `AUTH_SECRET`.

Next.js and the database migration scripts load `.env.local`. Pull request CI
uses `.env.example` with test values.

## Checks

Before committing or pushing changes, run:

```bash
pnpm lint
pnpm test -- --runInBand
pnpm build
```
