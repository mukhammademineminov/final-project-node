# Digital Library Management System

A REST API course project built with Node.js, TypeScript, Express, PostgreSQL,
Sequelize, MongoDB, and Mongoose.

## Setup

1. Install Node.js and the project dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and configure `DATABASE_URL`,
   `TEST_DATABASE_URL`, `MONGODB_URI`, and `JWT_SECRET`. Set `DB_SYNC=true` to
   synchronize Sequelize models with PostgreSQL at startup. Set `ADMIN_EMAIL`
   and `ADMIN_PASSWORD` before running the admin seeder. The application
   requires valid database settings and connects to both databases before
   listening.

## Run

Start the TypeScript server in watch mode during development:

```sh
npm run dev
```

Build and run the compiled application:

```sh
npm run build
npm start
```

The Express application is exported from `src/app.ts` independently of the
server entry point, so it can be imported by tests without opening a network
listener. Database clients and their connection lifecycle are in `src/config`.

Run tests and type checking with:

```sh
npm test
npm run test:unit
npm run test:integration
npm run typecheck
```

## Testing

`npm test` runs the full Jest suite with coverage enforcement: statements,
branches, functions, and lines must each reach 70%. Use `npm run test:unit` for
service, middleware, and utility tests, or `npm run test:integration` for
Supertest requests against the Express application.

The integration suites inject fresh in-memory repositories through the
composition root. They exercise the real routes, validation, middleware,
controllers, and services without connecting to PostgreSQL or MongoDB, and do
not require a `.env` file or network access. Test-only environment values are
loaded from `tests/setup-env.ts`. Real-database behavior was additionally
verified with live curl checks documented in [docs/AI_USAGE.md](docs/AI_USAGE.md).

## Security and operations

The API uses Helmet security headers, disables `X-Powered-By`, limits JSON
request bodies to 100 KB, and applies a general `/api` rate limit plus stricter
limits to login and registration. Configure `RATE_LIMIT_WINDOW_MS` and
`RATE_LIMIT_MAX` for the general limiter, and `AUTH_RATE_LIMIT_WINDOW_MS` and
`AUTH_RATE_LIMIT_MAX` for auth endpoints. Rate-limit responses use the standard
JSON error envelope. `CORS_ORIGIN` accepts a comma-separated origin allowlist;
`*` is allowed outside production only. Set `TRUST_PROXY` to `true`, `false`,
or a hop count when running behind a trusted proxy.

The production config rejects missing, placeholder, or shorter-than-32-character
`JWT_SECRET` values and rejects wildcard CORS. `GET /health` checks both
databases, while `GET /health/live` reports process liveness and uptime without
database checks. On SIGINT/SIGTERM, the server stops accepting requests,
closes idle connections after a short grace period, then closes database
connections. `SHUTDOWN_TIMEOUT_MS` (default `10000`) bounds shutdown time;
timeouts or resource-close failures exit with status 1.

Create the initial admin account with:

```sh
npm run seed:admin
```

## API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/users` | Admin |
| GET, POST | `/api/authors` | Public list; admin create |
| GET, PUT, PATCH, DELETE | `/api/authors/:id` | Public read; admin write |
| GET, POST | `/api/categories` | Public list; admin create |
| GET, PUT, PATCH, DELETE | `/api/categories/:id` | Public read; admin write |
| GET, POST | `/api/books` | Public list; admin create |
| GET, PUT, PATCH, DELETE | `/api/books/:id` | Public read; admin write |
| GET | `/api/books/:bookId/details` | Public |
| PUT | `/api/books/:bookId/details` | Admin |
| POST | `/api/books/:bookId/reviews` | Authenticated |
| DELETE | `/api/books/:bookId/reviews/:userId` | Review author or admin |
| POST | `/api/books/:bookId/borrow` | Authenticated |
| POST | `/api/borrows/:id/return` | Borrower or admin |
| GET | `/api/borrows/me` | Authenticated |
| GET | `/api/borrows` | Admin |
| GET | `/api/activity-logs` | Admin |

Author, category, and book list endpoints accept `page`, `limit`, `search`,
`sortBy`, and `sortOrder` query parameters. Pagination defaults to page 1 and
20 results per page, with a maximum limit of 100. Book lists additionally
accept `authorId`, `categoryId`, `publishedYearFrom`, `publishedYearTo`, and
`availableOnly=true`. Borrow lists accept `status`; the admin list additionally
accepts `userId`, `bookId`, and `overdue=true`. Borrow due dates default to 14
days after checkout and can be configured with `BORROW_DAYS`.
Activity logs can be filtered by `action` and `userId`; results are always
ordered newest first. Book details are stored in MongoDB, and reviews are
upserted per user and book with average ratings maintained automatically.
