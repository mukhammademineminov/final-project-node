# AI Usage Declaration

## Tools used
- GitHub Copilot (Agent mode, VS Code): code generation, refactoring, unit tests, live API checks
- Claude (Anthropic): planning, prompt writing, review of Copilot's output, documentation drafts

## Workflow
I planned the architecture and requirements, then gave Copilot one step at a time as a prompt.
After each step I checked the result (typecheck, build, unit tests, live curl requests
against the real PostgreSQL and MongoDB databases), read the key code, and committed.

## AI-assisted parts
| Step | What was generated | How it was verified |
|---|---|---|
| 1. Project skeleton | Folder structure, config, logger, DB connections, app/server split | npm start, import checks |
| 1.5 | Health endpoint, real DB connection, graceful shutdown | curl /health (both DBs "up") |
| TypeScript migration | Full conversion JS -> TS (strict) | typecheck, build, start |
| 2. Users and auth | User model, register/login/JWT, roles, admin seed | unit tests; curl: register, duplicate (409), login, 401/403 checks |
| 2.1 Login hardening | Same 401 message and bcrypt work for unknown email and wrong password | unit test; curl timing and response comparison |
| 3. Authors and Categories | CRUD, shared pagination/search/sort helper | 10 unit tests; curl CRUD, roles, duplicate (409), pagination |
| 4. Books | Book model, M:1 author, M:N categories, filters, stock rules, transactions | 18 unit tests; curl filters/search/sort, conflicts (409) |

## Verification and my own changes
- Every step: `npm run typecheck`, `npm run build`, `npm test`, plus live curl checks.
- Bug found by live testing and fixed: Sequelize count query broke when search was combined with filters.
- Things I changed or decided myself: 
- Secrets are kept in .env (git-ignored); .env.example has placeholders only.

## Limitations
AI-generated code was reviewed by me; I can explain every layer (controller, service, repository) and the borrow transaction.