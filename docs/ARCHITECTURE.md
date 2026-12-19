# Architecture

## Request path

```mermaid
flowchart LR
    Client --> Security["Helmet, CORS, proxy trust"]
    Security --> Logging["Request ID and structured request logging"]
    Logging --> Parser["JSON parser (100 KB limit)"]
    Parser --> RateLimit["API and auth rate limiters"]
    RateLimit --> Auth["Authentication / role checks"]
    Auth --> Validation["Joi validation"]
    Validation --> Routes
    Routes --> Controllers
    Controllers --> Services
    Services --> Repositories
    Repositories --> PostgreSQL
    Repositories --> MongoDB
    Services --> ErrorHandler["Central error and 404 handlers"]
```

Routes compose middleware and select a controller action. Controllers translate
HTTP input/output and delegate work to services. Services own validation of
business invariants and coordinate repositories. Only repositories access
Sequelize or Mongoose models. The centralized error handler formats failures
as `{ success: false, error: { message, details } }`.

## Borrow request flow

```mermaid
sequenceDiagram
    actor Client
    participant Middleware as Auth / validation middleware
    participant Controller
    participant Service as BorrowService
    participant Repository as SequelizeBorrowRepository
    participant PostgreSQL
    participant LogService as ActivityLogService
    participant Mongo as ActivityLogRepository / MongoDB
    participant Logger

    Client->>Middleware: POST /api/books/{bookId}/borrow with Bearer JWT
    Middleware->>Controller: validated authenticated request
    Controller->>Service: borrow(userId, bookId)
    Service->>Repository: transaction(work)
    Repository->>PostgreSQL: BEGIN
    Repository->>PostgreSQL: Lock user and book rows (FOR UPDATE)
    Service->>Repository: Check copies, duplicate borrow, and 3-active limit
    Service->>Repository: Decrement stock and create borrow record
    Repository->>PostgreSQL: COMMIT
    Repository-->>Service: borrow record
    Service->>LogService: record BOOK_BORROWED
    LogService->>Mongo: insert activity log
    alt Activity log write fails
        LogService->>Logger: Log failure; do not fail the borrow
    end
    Service-->>Controller: borrow record with computed overdue flag
    Controller-->>Client: 201 standard success response
```

The SQL transaction locks the user and book rows, checks the active-borrow
rules, updates available stock, and creates the borrow record atomically. The
MongoDB activity log is attempted after the SQL transaction; its failure is
logged and does not undo or fail the borrow.

## Project folders

- `src/config` — environment configuration and PostgreSQL/MongoDB connections.
- `src/routes` — Express route definitions and middleware composition.
- `src/controllers` — HTTP request and response adapters.
- `src/services` — business rules and cross-repository coordination.
- `src/repositories` — Sequelize and Mongoose persistence implementations/contracts.
- `src/models/sequelize` — PostgreSQL Sequelize models.
- `src/models/mongoose` — MongoDB Mongoose schemas and models.
- `src/middlewares` — authentication, authorization, validation, logging, and errors.
- `src/validators` — Joi request schemas.
- `src/utils` — shared errors, logging, query parsing, validation, and shutdown helpers.
- `src/types` — application and API TypeScript contracts.
- `src/docs` — typed OpenAPI specification.
- `src/scripts` — admin seeding command.
- `scripts` — repository documentation generation scripts.
- `tests/unit` — unit tests with mocked dependencies.
- `tests/integration` — Supertest tests against the Express app.
- `tests/helpers` — in-memory fake repositories and test app setup.
- `docs` — API, architecture, data model, and project-use documentation.

## Dependency injection

`src/container.ts` is the composition root. `createContainer()` constructs the
production Sequelize/Mongoose repositories, services, controllers, routers,
and Express app. It also accepts a `RepositoryImplementations` object and
container options, allowing tests to inject in-memory fake repositories while
using the same routes, middleware, validators, controllers, and services.
Production startup uses the default repository implementations.
