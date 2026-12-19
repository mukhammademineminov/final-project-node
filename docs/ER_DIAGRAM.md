# Data model

The PostgreSQL diagram follows the Sequelize model fields and explicit
`field` mappings in `src/models/sequelize`. `DataTypes.DATE` maps to PostgreSQL
`TIMESTAMP WITH TIME ZONE`; Sequelize's timestamp attributes are named
`createdAt` and `updatedAt` in the database because the models do not enable
underscored naming globally.

## PostgreSQL

```mermaid
erDiagram
    users {
        UUID id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM_role role
        TIMESTAMPTZ createdAt
        TIMESTAMPTZ updatedAt
    }

    authors {
        UUID id PK
        VARCHAR_120 name
        TEXT bio "nullable"
        VARCHAR_100 nationality "nullable"
        INTEGER birth_year "nullable"
        TIMESTAMPTZ createdAt
        TIMESTAMPTZ updatedAt
    }

    categories {
        UUID id PK
        VARCHAR_120 name UK
        TEXT description "nullable"
        TIMESTAMPTZ createdAt
        TIMESTAMPTZ updatedAt
    }

    books {
        UUID id PK
        VARCHAR_255 title
        VARCHAR_20 isbn UK
        INTEGER published_year "nullable"
        INTEGER total_copies
        INTEGER available_copies
        UUID author_id FK
        TIMESTAMPTZ createdAt
        TIMESTAMPTZ updatedAt
    }

    book_categories {
        UUID book_id PK, FK
        UUID category_id PK, FK
    }

    borrow_records {
        UUID id PK
        UUID user_id FK
        UUID book_id FK
        TIMESTAMPTZ borrowed_at
        TIMESTAMPTZ due_date
        TIMESTAMPTZ returned_at "nullable"
        ENUM_borrow_status status
        TIMESTAMPTZ createdAt
        TIMESTAMPTZ updatedAt
    }

    authors ||--o{ books : authors
    books ||--o{ borrow_records : borrowed_as
    users ||--o{ borrow_records : borrows
    books ||--o{ book_categories : linked_by
    categories ||--o{ book_categories : linked_by
```

`books` belongs to one author. Books and categories are many-to-many through
`book_categories`, whose primary key is `(book_id, category_id)`. Each borrow
record belongs to one user and one book. Foreign keys from books and borrow
records use restrictive delete behavior; join rows cascade with book/category
deletion.

## MongoDB collections

| Collection | Fields | Relationships and indexes |
| --- | --- | --- |
| `book_details` | `bookId: String`, `description: String`, `tags: String[]`, `language: String`, `pageCount: Number \| null`, `publisher: String`, `reviews: Review[]`, `averageRating: Number`, `reviewCount: Number` | `bookId` is a UUID string referring to a PostgreSQL book; unique index on `bookId`, multikey index on `tags`. Each embedded review has `userId`, `rating` (integer 1–5), `comment`, and `createdAt`; review subdocuments do not have their own `_id`. |
| `activity_logs` | `action: String`, `userId: String`, `bookId?: String`, `meta: Object`, `createdAt: Date` | `userId` and optional `bookId` are UUID strings referring to PostgreSQL identities without cross-database foreign keys. Descending index on `createdAt`, ascending index on `userId`. |

```mermaid
flowchart LR
    Book["PostgreSQL books.id (UUID)"] -. "bookId string reference" .-> Details["MongoDB book_details"]
    Details --> Reviews["Embedded reviews[]"]
    User["PostgreSQL users.id (UUID)"] -. "userId string reference" .-> Reviews
    User -. "userId string reference" .-> Logs["MongoDB activity_logs"]
    Book -. "optional bookId string reference" .-> Logs
```
