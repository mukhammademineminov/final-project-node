# Database choices and indexes

## Storage by entity

| Entity | Database | Rationale |
| --- | --- | --- |
| Users | PostgreSQL (`users`) | Unique email, role, and foreign-key relationships to borrow records require relational integrity. |
| Authors | PostgreSQL (`authors`) | Authors are relational catalogue records referenced by books; deletes must respect those references. |
| Categories | PostgreSQL (`categories`) | Categories have unique names and participate in the book/category many-to-many relationship. |
| Books | PostgreSQL (`books`) | ISBN uniqueness, author/category relationships, copy counts, and atomic borrow/return updates benefit from constraints and transactions. |
| BorrowRecords | PostgreSQL (`borrow_records`) | User/book foreign keys, active-borrow rules, stock updates, and row-locked transactions require relational consistency. |
| BookDetails and Reviews | MongoDB (`book_details`) | Optional descriptive metadata can vary independently; a book's reviews are naturally read and updated together as an embedded array. |
| ActivityLogs | MongoDB (`activity_logs`) | Logs are append-oriented documents with flexible `meta`; this avoids adding write-heavy audit rows to core SQL transactions. Logging is best effort. |

## Indexes and their purposes

### PostgreSQL

| Table / index | Purpose |
| --- | --- |
| Primary keys on each UUID `id` (`book_categories` has the composite key `(book_id, category_id)`) | Identity and efficient joins/lookups. |
| Unique `users.email` | Prevent duplicate accounts and support login lookup. |
| Unique `categories.name` | Enforce category name uniqueness after service-level case-insensitive checking. |
| Unique `books.isbn` | Prevent duplicate catalogue ISBNs. |
| `books.title` | Support title filtering/search and ordering. |
| `books.author_id` | Support author filters and book/author joins. |
| `book_categories.category_id` | Support reverse category-to-book lookups; the composite primary key already begins with `book_id`. |
| `borrow_records.user_id` | Find a user's borrow records and count their active loans. |
| `borrow_records.book_id` | Find a book's borrow records. |
| `borrow_records.status` | Filter active and returned records. |

PostgreSQL also indexes the primary and unique constraints shown above. The
model definitions do not declare any other custom PostgreSQL indexes.

### MongoDB

| Collection / index | Purpose |
| --- | --- |
| `book_details.bookId` unique | Find/upsert the single details document for a book. |
| `book_details.tags` | Find documents by tag; MongoDB treats the array index as multikey. |
| `activity_logs.createdAt` descending | Retrieve recent activity in newest-first order. |
| `activity_logs.userId` | Filter activity by actor. |

MongoDB also creates its standard `_id` index for documents.

## Embedding, references, and consistency

Reviews are embedded in `book_details` because they are retrieved with the
book's metadata, are bounded as one review per user per book, and their
`averageRating` and `reviewCount` are recomputed from that array. The document
uses a PostgreSQL book UUID string as `bookId`; review authors use a user UUID
string as `userId`. MongoDB cannot enforce those references as SQL foreign
keys, so review writes first check that the PostgreSQL book exists. Activity
logs likewise retain string UUID references rather than duplicating users or
books.

PostgreSQL and MongoDB do not share a distributed transaction. Borrow/return
stock and borrow records commit together in PostgreSQL; an activity-log write
is attempted afterward and is best effort, so a failed log cannot undo the
library transaction. Book deletion removes the PostgreSQL book and then its
details document through the service. A failure between those separate
database operations can briefly leave inconsistent data and requires
operational repair; it cannot be protected by a cross-database foreign key.
