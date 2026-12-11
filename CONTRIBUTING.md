# Contributing to ImageHub

Thank you for contributing to ImageHub!

## Development Workflow
1. Fork and clone the repository.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env` and configure a local PostgreSQL database.
4. Run migrations: `npx prisma migrate dev`.
5. Run the test suite and checks before opening a PR:
   ```bash
   npm run typecheck
   npm run lint
   npm run test:run
   npm run build
   ```

## Security Rules for Contributors
- Never commit `.env` files, API keys, database URLs, or credentials.
- Every database query for tenant resources must scope by `workspaceId`.
- All SQL identifiers in the Database API must pass `isValidSqlIdentifier` and use parameterized bind values.
