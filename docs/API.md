# API reference

The interactive OpenAPI UI is available at [`/api/docs`](http://localhost:3000/api/docs);
the UI redirects to its trailing-slash URL.
The machine-readable OpenAPI 3 document is [openapi.json](./openapi.json).

Protected endpoints use `Authorization: Bearer <JWT>`. Admin access means an
authenticated user with the `admin` role. Paginated list endpoints return
`data`, `page`, `limit`, `total`, and `totalPages` inside the standard success
envelope. Their defaults are page 1 and limit 20; the shared list limit is at
most 100.

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Check PostgreSQL and MongoDB connectivity. |
| GET | `/health/live` | Public | Liveness and process uptime; no database checks. |
| GET | `/api/docs` | Public | Interactive Swagger UI. |
| POST | `/api/auth/register` | Public | Register a regular user. |
| POST | `/api/auth/login` | Public | Authenticate and receive a JWT. |
| GET | `/api/auth/me` | Bearer JWT | Read the authenticated user's profile. |
| GET | `/api/users` | Admin | List users with page and limit. |
| GET | `/api/authors` | Public | Search, sort, and paginate authors. |
| GET | `/api/authors/{id}` | Public | Read one author. |
| POST | `/api/authors` | Admin | Create an author. |
| PUT | `/api/authors/{id}` | Admin | Update author fields. |
| PATCH | `/api/authors/{id}` | Admin | Partially update author fields. |
| DELETE | `/api/authors/{id}` | Admin | Delete an author not used by books. |
| GET | `/api/categories` | Public | Search, sort, and paginate categories. |
| GET | `/api/categories/{id}` | Public | Read one category. |
| POST | `/api/categories` | Admin | Create a category. |
| PUT | `/api/categories/{id}` | Admin | Update category fields. |
| PATCH | `/api/categories/{id}` | Admin | Partially update category fields. |
| DELETE | `/api/categories/{id}` | Admin | Delete a category not used by books. |
| GET | `/api/books` | Public | Search, filter, sort, and paginate books with author and categories. |
| GET | `/api/books/{id}` | Public | Read one book with author and categories. |
| POST | `/api/books` | Admin | Create a book and optionally link categories. |
| PUT | `/api/books/{id}` | Admin | Update book fields and relationships. |
| PATCH | `/api/books/{id}` | Admin | Partially update book fields and relationships. |
| DELETE | `/api/books/{id}` | Admin | Delete a book and its details. |
| GET | `/api/books/{bookId}/details` | Public | Read details and embedded reviews; defaults are returned if absent. |
| PUT | `/api/books/{bookId}/details` | Admin | Create or replace book details. |
| POST | `/api/books/{bookId}/reviews` | Bearer JWT | Add a review or update the user's existing review. |
| DELETE | `/api/books/{bookId}/reviews/{userId}` | Review author or admin | Delete a review. |
| POST | `/api/books/{bookId}/borrow` | Bearer JWT | Borrow a book subject to stock and active-borrow limits. |
| GET | `/api/borrows/me` | Bearer JWT | List the current user's borrow records. |
| GET | `/api/borrows` | Admin | List and filter all borrow records. |
| POST | `/api/borrows/{id}/return` | Borrower or admin | Return a borrow record. |
| GET | `/api/activity-logs` | Admin | List activity logs, newest first. |

Error responses use `{ "success": false, "error": { "message": "...", "details": null } }`.
Validation failures, authentication/authorization failures, missing records,
conflicts, body-size errors, and rate limits use the corresponding HTTP status
and this same envelope.
