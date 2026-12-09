# AGENTS Instructions

## Local development

Use pnpm 9 to match the checked-in lockfile and pull request CI:

```bash
corepack pnpm@9 install --frozen-lockfile
corepack pnpm@9 dev
```

Start from `.env.example` and put development values in `.env.local`. Use a
dedicated development database. The application uses Neon's HTTP driver, so
provide a Neon development branch or a compatible local proxy for the app.
Run migrations only against a database you have verified is safe to modify.

Next.js and the database migration scripts load `.env.local`. Pull request CI
uses `.env.example` with test values.

## Checks

Before committing or pushing changes, run:

```bash
corepack pnpm@9 lint
corepack pnpm@9 test -- --runInBand
corepack pnpm@9 build
```
