# Digital Library Management System

A layered REST API for managing library users, catalogue records, borrowing,
book metadata, reviews, and activity history. PostgreSQL stores relational
catalogue and circulation data; MongoDB stores flexible book details, embedded
reviews, and activity logs.

## Features

- JWT authentication, bcrypt password hashing, and user/admin roles.
- CRUD for authors, categories, and books; searchable, filterable, sortable,
  paginated list endpoints.
- Transactional book borrowing and returning with row locks, copy-count
  consistency, a three-active-borrow limit, and computed overdue status.
- MongoDB book details with embedded reviews and maintained rating aggregates.
- Best-effort activity logging to MongoDB.
- Joi input validation, standard JSON responses, centralized errors, rate
  limits, security headers, request IDs, health checks, and graceful shutdown.
- Typed OpenAPI documentation and offline tests that do not need a database.

## Technology

- Node.js 20 or later, TypeScript (strict mode), Express 4
- PostgreSQL with Sequelize 6
- MongoDB with Mongoose 8
- Joi, bcrypt, JSON Web Tokens, Helmet, CORS, express-rate-limit, Winston
- Jest, ts-jest, and Supertest

## Prerequisites and installation

Install Node.js 20+ and npm. Running the application requires reachable
PostgreSQL and MongoDB instances.

```sh
npm ci
cp .env.example .env
```

Set the connection strings and JWT secret in `.env`; `.env` is ignored by git.
`TEST_DATABASE_URL` is only used when `NODE_ENV=test`. The Jest setup provides
test environment values, and the test suite uses injected in-memory
repositories, so tests do not connect to either database.

## Configuration

The variables and example values below match `.env.example`.

| Variable | Purpose | Example | Required |
| --- | --- | --- | --- |
| `NODE_ENV` | Runtime environment (`development`, `test`, or `production`). | `development` | No; defaults to `development`. |
| `PORT` | HTTP listener port. | `3000` | No; defaults to `3000`. |
| `LOG_LEVEL` | Winston log level. | `info` | No; defaults to `info`. |
| `CORS_ORIGIN` | Comma-separated allowed browser origins. `*` is rejected in production. | `*` | No; defaults to `*` outside production. |
| `TRUST_PROXY` | Express proxy trust: `true`, `false`, or hop count. | `false` | No; defaults to `false`. |
| `DATABASE_URL` | PostgreSQL connection URL outside test mode. | `postgres://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require` | Yes, except when `NODE_ENV=test`. |
| `TEST_DATABASE_URL` | PostgreSQL connection URL when `NODE_ENV=test`. | `postgres://USER:PASSWORD@HOST:5432/TEST_DATABASE?sslmode=require` | Yes only when `NODE_ENV=test`. |
| `MONGODB_URI` | MongoDB connection URI. | `mongodb+srv://USER:PASSWORD@CLUSTER_HOST/DATABASE?retryWrites=true&w=majority` | Yes at application startup. |
| `JWT_SECRET` | Secret used to sign and verify JWTs. | `replace-with-a-long-random-secret` | Yes; in production it must be at least 32 characters and not a placeholder. |
| `JWT_EXPIRES_IN` | JWT lifetime. | `1d` | No; defaults to `1d`. |
| `BCRYPT_SALT_ROUNDS` | bcrypt work factor. | `12` | No; defaults to `12`. |
| `BORROW_DAYS` | Number of days until a new borrow is due. | `14` | No; defaults to `14`. |
| `DB_SYNC` | Run Sequelize `sync()` after connecting at startup. | `false` | No; defaults to `false`. |
| `ADMIN_EMAIL` | Email for `npm run seed:admin`. | `admin@example.com` | Required by the admin seed command only. |
| `ADMIN_PASSWORD` | Password for `npm run seed:admin`. | `replace-with-a-strong-password` | Required by the admin seed command only. |
| `RATE_LIMIT_WINDOW_MS` | General API rate-limit window in milliseconds. | `900000` | No; defaults to `900000`. |
| `RATE_LIMIT_MAX` | General API requests allowed per window. | `100` | No; defaults to `100`. |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Login/register rate-limit window in milliseconds. | `900000` | No; defaults to `900000`. |
| `AUTH_RATE_LIMIT_MAX` | Login/register requests allowed per window. | `5` | No; defaults to `5`. |
| `SHUTDOWN_TIMEOUT_MS` | Maximum graceful shutdown time in milliseconds. | `10000` | No; defaults to `10000`. |

When `DATABASE_URL` contains `sslmode=require`, Sequelize enables PostgreSQL
SSL. `DB_SYNC=true` synchronizes Sequelize models at startup; it is not a
schema migration system. The app connects to both databases before listening.

## Run and build

Watch the TypeScript server during development:

```sh
npm run dev
```

Build and run the compiled server:

```sh
npm run build
npm start
```

Create the initial admin using `ADMIN_EMAIL` and `ADMIN_PASSWORD`:

```sh
npm run seed:admin
```

Regenerate the checked-in static OpenAPI document after editing the typed
specification:

```sh
npm run docs:openapi
```

The Express app is constructed in `src/container.ts` and can be imported
without opening an HTTP listener. `src/server.ts` connects the databases,
starts the listener, and wires graceful shutdown.

## Tests and coverage

```sh
npm run typecheck
npm run build
npm test
npm run test:unit
npm run test:integration
```

`npm test` runs Jest with coverage enforcement: statements, branches,
functions, and lines must each reach 70%. Unit tests exercise services,
middleware, and utilities. Supertest integration tests build the real Express
routes and middleware with in-memory fake repositories injected through the
composition root. Tests use `tests/setup-env.ts` for required configuration and
do not require `.env`, a database, or network access. Real-database behavior
was additionally checked using live curl requests; see
[docs/AI_USAGE.md](docs/AI_USAGE.md).

## API reference

- Interactive documentation: [`/api/docs`](http://localhost:3000/api/docs)
- Endpoint table and access requirements: [docs/API.md](docs/API.md)
- Static OpenAPI 3 document: [docs/openapi.json](docs/openapi.json)

The API uses `{ "success": true, "data": ... }` for success and
`{ "success": false, "error": { "message": "...", "details": ... } }` for
errors. Protected endpoints expect `Authorization: Bearer <JWT>`.

## Design and operational notes

- **Layering and dependency injection:** routes → controllers → services →
  repositories; only repositories access Sequelize and Mongoose. The
  composition root in `src/container.ts` wires production implementations and
  allows tests to inject fakes.
- **Transactions:** borrow and return operations use a Sequelize transaction
  and row locks so book stock and borrow records change atomically. Book
  category changes are also persisted transactionally.
- **Two databases:** PostgreSQL enforces catalogue, identity, and circulation
  relationships; MongoDB supports flexible details, embedded reviews, and
  write-heavy activity documents. Cross-database writes are not distributed
  transactions; activity logging is best effort.
- **Security:** bcrypt hashes passwords; JWTs protect routes; Joi validates
  inputs; Helmet, CORS allowlisting, request-size limits, general and auth
  rate limits, role checks, and production-safe error responses are enabled.
- **Health:** `GET /health` checks PostgreSQL and MongoDB and returns 503 if
  either is down. `GET /health/live` reports process uptime without checking
  dependencies.
- **Shutdown:** SIGINT/SIGTERM stop new HTTP requests, close active/idle
  connections and database clients, and use `SHUTDOWN_TIMEOUT_MS` as a
  shutdown bound.
- **Twelve-Factor alignment:** configuration is read from environment
  variables; processes are stateless; structured logs go to stdout; the
  listener binds to `PORT`; shutdown is graceful; and development and
  production use the same application composition with environment-specific
  config.

## Deployment

Deployment target and platform-specific configuration are intentionally left
as a project placeholder. A deployment environment must provide valid
`DATABASE_URL`, `MONGODB_URI`, and `JWT_SECRET` values; set
`NODE_ENV=production`; and configure `CORS_ORIGIN` for the deployed client.
`PORT` may be supplied by the hosting platform. Production `JWT_SECRET` must
be at least 32 characters and must not be a placeholder.

The build and start commands are:

```sh
npm ci
npm run build
npm start
```

Leave `DB_SYNC=false` unless startup model synchronization is explicitly
intended. Do not configure production secrets in source control.

## Project documentation

- [API endpoint reference](docs/API.md)
- [Architecture and dependency injection](docs/ARCHITECTURE.md)
- [Entity-relationship diagrams](docs/ER_DIAGRAM.md)
- [Database justification and indexes](docs/DATABASE_JUSTIFICATION.md)
- [Static OpenAPI specification](docs/openapi.json)
- [AI usage declaration and verification history](docs/AI_USAGE.md)
