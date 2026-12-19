import type { OpenAPIV3 } from 'openapi-types';

type Schema = OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject;
type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500 | 503;

const ref = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
});

const errorDescriptions: Record<ErrorStatus, string> = {
  400: 'Invalid parameters, query, request body, or malformed JSON.',
  401: 'Authentication is required or the supplied credentials/token are invalid.',
  403: 'The authenticated user does not have permission for this operation.',
  404: 'The requested route or resource was not found.',
  409: 'The request conflicts with the current resource state or a uniqueness rule.',
  413: 'The JSON request body exceeds the 100 KB limit.',
  429: 'The applicable API rate limit has been exceeded.',
  500: 'Unexpected server error.',
  503: 'A required database is unavailable.',
};

function jsonResponse(
  description: string,
  schema: Schema,
): OpenAPIV3.ResponseObject {
  return {
    description,
    content: {
      'application/json': { schema },
    },
  };
}

function successSchema(data: Schema): Schema {
  return {
    allOf: [
      ref('SuccessResponse'),
      {
        type: 'object',
        properties: { data },
      },
    ],
  };
}

function operation(
  summary: string,
  access: string,
  successStatus: '200' | '201',
  data: Schema,
  errors: readonly ErrorStatus[],
  parameters: OpenAPIV3.ParameterObject[] = [],
  requestBody?: OpenAPIV3.RequestBodyObject,
): OpenAPIV3.OperationObject {
  const responses: OpenAPIV3.ResponsesObject = {
    [successStatus]: jsonResponse(
      successStatus === '201' ? 'Resource created.' : 'Request succeeded.',
      successSchema(data),
    ),
  };
  for (const status of errors) {
    responses[String(status)] = jsonResponse(
      errorDescriptions[status],
      ref('ErrorResponse'),
    );
  }

  return {
    summary,
    description: `Access: ${access}`,
    tags: [summary.split(' ')[0]],
    ...(access.toLowerCase().includes('bearer jwt')
      ? { security: [{ BearerAuth: [] }] }
      : {}),
    parameters,
    ...(requestBody === undefined ? {} : { requestBody }),
    responses,
  };
}

function body(schemaName: string): OpenAPIV3.RequestBodyObject {
  return {
    required: true,
    content: {
      'application/json': { schema: ref(schemaName) },
    },
  };
}

function pathParameter(name: string, description: string): OpenAPIV3.ParameterObject {
  return {
    in: 'path',
    name,
    required: true,
    description,
    schema: { type: 'string', format: 'uuid' },
  };
}

function queryParameter(
  name: string,
  description: string,
  schema: OpenAPIV3.SchemaObject,
): OpenAPIV3.ParameterObject {
  return { in: 'query', name, required: false, description, schema };
}

const commonListParameters = [
  queryParameter('page', '1-based page number (default 1).', {
    type: 'integer',
    minimum: 1,
    default: 1,
  }),
  queryParameter('limit', 'Page size; maximum 100 (default 20).', {
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 20,
  }),
];

const paginationResult = (itemSchema: string): OpenAPIV3.SchemaObject => ({
  type: 'object',
  required: ['data', 'page', 'limit', 'total', 'totalPages'],
  properties: {
    data: { type: 'array', items: ref(itemSchema) },
    page: { type: 'integer', minimum: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
    total: { type: 'integer', minimum: 0 },
    totalPages: { type: 'integer', minimum: 0 },
  },
});

const dateTime: OpenAPIV3.SchemaObject = {
  type: 'string',
  format: 'date-time',
};
const uuid: OpenAPIV3.SchemaObject = { type: 'string', format: 'uuid' };

const authorListParameters = [
  ...commonListParameters,
  queryParameter('search', 'Case-insensitive name search.', {
    type: 'string',
    minLength: 1,
    maxLength: 200,
  }),
  queryParameter('sortBy', 'Whitelisted sort field (default name).', {
    type: 'string',
    enum: ['name', 'nationality', 'birthYear', 'createdAt'],
    default: 'name',
  }),
  queryParameter('sortOrder', 'Sort direction (default asc).', {
    type: 'string',
    enum: ['asc', 'desc'],
    default: 'asc',
  }),
];

const categoryListParameters = [
  ...commonListParameters,
  queryParameter('search', 'Case-insensitive name search.', {
    type: 'string',
    minLength: 1,
    maxLength: 200,
  }),
  queryParameter('sortBy', 'Whitelisted sort field (default name).', {
    type: 'string',
    enum: ['name', 'createdAt'],
    default: 'name',
  }),
  queryParameter('sortOrder', 'Sort direction (default asc).', {
    type: 'string',
    enum: ['asc', 'desc'],
    default: 'asc',
  }),
];

const bookListParameters = [
  ...commonListParameters,
  queryParameter('search', 'Case-insensitive title and author-name search.', {
    type: 'string',
    minLength: 1,
    maxLength: 200,
  }),
  queryParameter('sortBy', 'Whitelisted sort field (default title).', {
    type: 'string',
    enum: ['title', 'publishedYear', 'createdAt'],
    default: 'title',
  }),
  queryParameter('sortOrder', 'Sort direction (default asc).', {
    type: 'string',
    enum: ['asc', 'desc'],
    default: 'asc',
  }),
  queryParameter('authorId', 'Filter by author UUID.', uuid),
  queryParameter('categoryId', 'Filter by category UUID.', uuid),
  queryParameter('publishedYearFrom', 'Inclusive minimum publication year.', {
    type: 'integer',
    minimum: 0,
  }),
  queryParameter('publishedYearTo', 'Inclusive maximum publication year.', {
    type: 'integer',
    minimum: 0,
  }),
  queryParameter('availableOnly', 'When true, only books with copies available.', {
    type: 'boolean',
  }),
];

const borrowListParameters = [
  ...commonListParameters,
  queryParameter('status', 'Filter by borrow status.', {
    type: 'string',
    enum: ['active', 'returned'],
  }),
  queryParameter('sortBy', 'Whitelisted sort field.', {
    type: 'string',
    enum: ['borrowedAt', 'dueDate', 'createdAt'],
    default: 'borrowedAt',
  }),
  queryParameter('sortOrder', 'Sort direction.', {
    type: 'string',
    enum: ['asc', 'desc'],
    default: 'asc',
  }),
];

const adminBorrowListParameters = [
  ...borrowListParameters,
  queryParameter('userId', 'Admin filter by borrower UUID.', uuid),
  queryParameter('bookId', 'Admin filter by book UUID.', uuid),
  queryParameter('overdue', 'Admin filter for overdue state.', {
    type: 'boolean',
  }),
];

const activityListParameters = [
  ...commonListParameters,
  queryParameter('action', 'Filter by activity type.', {
    type: 'string',
    enum: [
      'BOOK_CREATED',
      'BOOK_DELETED',
      'BOOK_BORROWED',
      'BOOK_RETURNED',
      'REVIEW_ADDED',
    ],
  }),
  queryParameter('userId', 'Filter by actor UUID.', uuid),
];

const authErrors: ErrorStatus[] = [400, 401, 413, 429, 500];
const validationErrors: ErrorStatus[] = [400, 413, 429, 500];
const readErrors: ErrorStatus[] = [400, 404, 429, 500];
const protectedErrors: ErrorStatus[] = [400, 401, 403, 413, 429, 500];
const adminReadErrors: ErrorStatus[] = [400, 401, 403, 429, 500];
const adminWriteErrors: ErrorStatus[] = [
  400,
  401,
  403,
  404,
  409,
  413,
  429,
  500,
];

export const openApiSpec: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: {
    title: 'Digital Library Management API',
    version: '1.0.0',
    description:
      'REST API for library accounts, catalogue management, borrowing, book details, reviews, and activity logs.',
  },
  servers: [{ url: '/', description: 'Current server' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Authors' },
    { name: 'Categories' },
    { name: 'Books' },
    { name: 'Borrows' },
    { name: 'Activity' },
    { name: 'Health' },
    { name: 'Documentation' },
  ],
  paths: {
    '/api/docs': {
      get: {
        summary: 'Open interactive API documentation',
        tags: ['Documentation'],
        responses: {
          '301': {
            description: 'Redirects to the trailing-slash Swagger UI URL.',
            headers: {
              Location: {
                description: 'The Swagger UI URL ending in a slash.',
                schema: { type: 'string' },
              },
            },
          },
          '200': {
            description: 'Swagger UI HTML page.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/health': {
      get: operation(
        'Check database health',
        'Public',
        '200',
        {
          type: 'object',
          required: ['status', 'databases'],
          properties: {
            status: { type: 'string', enum: ['ok'] },
            databases: {
              type: 'object',
              required: ['postgres', 'mongo'],
              properties: {
                postgres: { type: 'string', enum: ['up', 'down'] },
                mongo: { type: 'string', enum: ['up', 'down'] },
              },
            },
          },
        },
        [500, 503],
      ),
    },
    '/health/live': {
      get: operation(
        'Check process liveness',
        'Public; does not check databases.',
        '200',
        {
          type: 'object',
          required: ['status', 'uptime'],
          properties: {
            status: { type: 'string', enum: ['ok'] },
            uptime: { type: 'number', minimum: 0 },
          },
        },
        [500],
      ),
    },
    '/api/auth/register': {
      post: operation(
        'Register a user',
        'Public',
        '201',
        ref('SafeUser'),
        [400, 409, 413, 429, 500],
        [],
        body('RegisterRequest'),
      ),
    },
    '/api/auth/login': {
      post: operation(
        'Log in',
        'Public',
        '200',
        ref('LoginResult'),
        authErrors,
        [],
        body('LoginRequest'),
      ),
    },
    '/api/auth/me': {
      get: operation(
        'Get current user',
        'Bearer JWT',
        '200',
        ref('SafeUser'),
        [401, 429, 500],
      ),
    },
    '/api/users': {
      get: operation(
        'List users',
        'Bearer JWT; admin role required',
        '200',
        paginationResult('SafeUser'),
        adminReadErrors,
        commonListParameters,
      ),
    },
    '/api/authors': {
      get: operation(
        'List authors',
        'Public',
        '200',
        paginationResult('Author'),
        [400, 429, 500],
        authorListParameters,
      ),
      post: operation(
        'Create author',
        'Bearer JWT; admin role required',
        '201',
        ref('Author'),
        adminWriteErrors,
        [],
        body('AuthorCreateRequest'),
      ),
    },
    '/api/authors/{id}': {
      get: operation(
        'Get author',
        'Public',
        '200',
        ref('Author'),
        readErrors,
        [pathParameter('id', 'Author UUID (UUID v4).')],
      ),
      put: operation(
        'Update author fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Author'),
        adminWriteErrors,
        [pathParameter('id', 'Author UUID (UUID v4).')],
        body('AuthorUpdateRequest'),
      ),
      patch: operation(
        'Update author fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Author'),
        adminWriteErrors,
        [pathParameter('id', 'Author UUID (UUID v4).')],
        body('AuthorUpdateRequest'),
      ),
      delete: operation(
        'Delete author',
        'Bearer JWT; admin role required',
        '200',
        ref('DeletedResult'),
        adminWriteErrors,
        [pathParameter('id', 'Author UUID (UUID v4).')],
      ),
    },
    '/api/categories': {
      get: operation(
        'List categories',
        'Public',
        '200',
        paginationResult('Category'),
        [400, 429, 500],
        categoryListParameters,
      ),
      post: operation(
        'Create category',
        'Bearer JWT; admin role required',
        '201',
        ref('Category'),
        adminWriteErrors,
        [],
        body('CategoryCreateRequest'),
      ),
    },
    '/api/categories/{id}': {
      get: operation(
        'Get category',
        'Public',
        '200',
        ref('Category'),
        readErrors,
        [pathParameter('id', 'Category UUID (UUID v4).')],
      ),
      put: operation(
        'Update category fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Category'),
        adminWriteErrors,
        [pathParameter('id', 'Category UUID (UUID v4).')],
        body('CategoryUpdateRequest'),
      ),
      patch: operation(
        'Update category fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Category'),
        adminWriteErrors,
        [pathParameter('id', 'Category UUID (UUID v4).')],
        body('CategoryUpdateRequest'),
      ),
      delete: operation(
        'Delete category',
        'Bearer JWT; admin role required',
        '200',
        ref('DeletedResult'),
        adminWriteErrors,
        [pathParameter('id', 'Category UUID (UUID v4).')],
      ),
    },
    '/api/books': {
      get: operation(
        'List books',
        'Public',
        '200',
        paginationResult('Book'),
        [400, 429, 500],
        bookListParameters,
      ),
      post: operation(
        'Create book',
        'Bearer JWT; admin role required',
        '201',
        ref('Book'),
        adminWriteErrors,
        [],
        body('BookCreateRequest'),
      ),
    },
    '/api/books/{id}': {
      get: operation(
        'Get book',
        'Public',
        '200',
        ref('Book'),
        readErrors,
        [pathParameter('id', 'Book UUID (UUID v4).')],
      ),
      put: operation(
        'Update book fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Book'),
        adminWriteErrors,
        [pathParameter('id', 'Book UUID (UUID v4).')],
        body('BookUpdateRequest'),
      ),
      patch: operation(
        'Update book fields',
        'Bearer JWT; admin role required',
        '200',
        ref('Book'),
        adminWriteErrors,
        [pathParameter('id', 'Book UUID (UUID v4).')],
        body('BookUpdateRequest'),
      ),
      delete: operation(
        'Delete book',
        'Bearer JWT; admin role required',
        '200',
        ref('DeletedResult'),
        adminWriteErrors,
        [pathParameter('id', 'Book UUID (UUID v4).')],
      ),
    },
    '/api/books/{bookId}/details': {
      get: operation(
        'Get book details',
        'Public',
        '200',
        ref('BookDetails'),
        readErrors,
        [pathParameter('bookId', 'Book UUID (UUID v4).')],
      ),
      put: operation(
        'Upsert book details',
        'Bearer JWT; admin role required',
        '200',
        ref('BookDetails'),
        adminWriteErrors,
        [pathParameter('bookId', 'Book UUID (UUID v4).')],
        body('BookDetailsUpsertRequest'),
      ),
    },
    '/api/books/{bookId}/reviews': {
      post: operation(
        'Create or update a review',
        'Bearer JWT; authenticated user',
        '201',
        ref('BookDetails'),
        [400, 401, 404, 413, 429, 500],
        [pathParameter('bookId', 'Book UUID (UUID v4).')],
        body('ReviewRequest'),
      ),
    },
    '/api/books/{bookId}/reviews/{userId}': {
      delete: operation(
        'Delete a review',
        'Bearer JWT; review author or admin',
        '200',
        ref('BookDetails'),
        [400, 401, 403, 404, 429, 500],
        [
          pathParameter('bookId', 'Book UUID (UUID v4).'),
          pathParameter('userId', 'Review author UUID (UUID v4).'),
        ],
      ),
    },
    '/api/books/{bookId}/borrow': {
      post: operation(
        'Borrow a book',
        'Bearer JWT; authenticated user',
        '201',
        ref('BorrowRecord'),
        [400, 401, 404, 409, 429, 500],
        [pathParameter('bookId', 'Book UUID (UUID v4).')],
      ),
    },
    '/api/borrows/me': {
      get: operation(
        'List current user borrows',
        'Bearer JWT',
        '200',
        paginationResult('BorrowRecord'),
        [400, 401, 429, 500],
        borrowListParameters,
      ),
    },
    '/api/borrows': {
      get: operation(
        'List all borrows',
        'Bearer JWT; admin role required',
        '200',
        paginationResult('BorrowRecord'),
        adminReadErrors,
        adminBorrowListParameters,
      ),
    },
    '/api/borrows/{id}/return': {
      post: operation(
        'Return a borrowed book',
        'Bearer JWT; borrower or admin',
        '200',
        ref('BorrowRecord'),
        [400, 401, 403, 404, 409, 429, 500],
        [pathParameter('id', 'Borrow record UUID (UUID v4).')],
      ),
    },
    '/api/activity-logs': {
      get: operation(
        'List activity logs',
        'Bearer JWT; admin role required',
        '200',
        paginationResult('ActivityLog'),
        adminReadErrors,
        activityListParameters,
      ),
    },
  },
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Send the JWT in the Authorization: Bearer header.',
      },
    },
    schemas: {
      SuccessResponse: {
        type: 'object',
        required: ['success', 'data'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          data: {},
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['success', 'error'],
        properties: {
          success: { type: 'boolean', enum: [false] },
          error: {
            type: 'object',
            required: ['message', 'details'],
            properties: {
              message: { type: 'string' },
              details: { nullable: true },
            },
          },
        },
      },
      SafeUser: {
        type: 'object',
        required: ['id', 'name', 'email', 'role'],
        properties: {
          id: uuid,
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['admin', 'user'] },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          email: { type: 'string', format: 'email', maxLength: 254 },
          password: { type: 'string', minLength: 8, maxLength: 128 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', maxLength: 254 },
          password: { type: 'string', minLength: 8, maxLength: 128 },
        },
      },
      LoginResult: {
        type: 'object',
        required: ['token', 'user'],
        properties: {
          token: { type: 'string' },
          user: ref('SafeUser'),
        },
      },
      Author: {
        type: 'object',
        required: ['id', 'name', 'bio', 'nationality', 'birthYear', 'createdAt', 'updatedAt'],
        properties: {
          id: uuid,
          name: { type: 'string', maxLength: 120 },
          bio: { type: 'string', nullable: true },
          nationality: { type: 'string', nullable: true },
          birthYear: { type: 'integer', nullable: true },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
      },
      AuthorCreateRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          bio: { type: 'string', maxLength: 5000 },
          nationality: { type: 'string', maxLength: 100 },
          birthYear: { type: 'integer', minimum: 0 },
        },
      },
      AuthorUpdateRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          bio: { type: 'string', maxLength: 5000 },
          nationality: { type: 'string', maxLength: 100 },
          birthYear: { type: 'integer', minimum: 0 },
        },
      },
      Category: {
        type: 'object',
        required: ['id', 'name', 'description', 'createdAt', 'updatedAt'],
        properties: {
          id: uuid,
          name: { type: 'string', maxLength: 120 },
          description: { type: 'string', nullable: true },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
      },
      CategoryCreateRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          description: { type: 'string', maxLength: 5000 },
        },
      },
      CategoryUpdateRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          description: { type: 'string', maxLength: 5000 },
        },
      },
      Book: {
        type: 'object',
        required: [
          'id',
          'title',
          'isbn',
          'publishedYear',
          'totalCopies',
          'availableCopies',
          'authorId',
          'author',
          'categories',
          'createdAt',
          'updatedAt',
        ],
        properties: {
          id: uuid,
          title: { type: 'string', maxLength: 255 },
          isbn: { type: 'string', maxLength: 20 },
          publishedYear: { type: 'integer', nullable: true },
          totalCopies: { type: 'integer', minimum: 0 },
          availableCopies: { type: 'integer', minimum: 0 },
          authorId: uuid,
          author: { allOf: [ref('Author')], nullable: true },
          categories: { type: 'array', items: ref('Category') },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
      },
      BookCreateRequest: {
        type: 'object',
        required: ['title', 'isbn', 'totalCopies', 'authorId'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 255 },
          isbn: {
            type: 'string',
            description: 'ISBN-10 or ISBN-13; hyphens are accepted.',
            pattern: '^(?:\\d-?){9}[\\dX]$|^(?:\\d-?){12}\\d$',
          },
          publishedYear: { type: 'integer', minimum: 0 },
          totalCopies: { type: 'integer', minimum: 0 },
          authorId: uuid,
          categoryIds: {
            type: 'array',
            maxItems: 100,
            uniqueItems: true,
            items: uuid,
          },
        },
      },
      BookUpdateRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 255 },
          isbn: {
            type: 'string',
            description: 'ISBN-10 or ISBN-13; hyphens are accepted.',
            pattern: '^(?:\\d-?){9}[\\dX]$|^(?:\\d-?){12}\\d$',
          },
          publishedYear: { type: 'integer', minimum: 0 },
          totalCopies: { type: 'integer', minimum: 0 },
          authorId: uuid,
          categoryIds: {
            type: 'array',
            maxItems: 100,
            uniqueItems: true,
            items: uuid,
          },
        },
      },
      DeletedResult: {
        type: 'object',
        required: ['deleted'],
        properties: { deleted: { type: 'boolean', enum: [true] } },
      },
      BorrowRecord: {
        type: 'object',
        required: [
          'id',
          'userId',
          'bookId',
          'borrowedAt',
          'dueDate',
          'returnedAt',
          'status',
          'createdAt',
          'updatedAt',
          'overdue',
        ],
        properties: {
          id: uuid,
          userId: uuid,
          bookId: uuid,
          borrowedAt: dateTime,
          dueDate: dateTime,
          returnedAt: { ...dateTime, nullable: true },
          status: { type: 'string', enum: ['active', 'returned'] },
          createdAt: dateTime,
          updatedAt: dateTime,
          overdue: { type: 'boolean', description: 'Computed; not stored.' },
        },
      },
      BookDetails: {
        type: 'object',
        required: [
          'bookId',
          'description',
          'tags',
          'language',
          'pageCount',
          'publisher',
          'reviews',
          'averageRating',
          'reviewCount',
        ],
        properties: {
          bookId: uuid,
          description: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          language: { type: 'string' },
          pageCount: { type: 'integer', nullable: true },
          publisher: { type: 'string' },
          reviews: { type: 'array', items: ref('Review') },
          averageRating: { type: 'number', minimum: 0, maximum: 5 },
          reviewCount: { type: 'integer', minimum: 0 },
        },
      },
      Review: {
        type: 'object',
        required: ['userId', 'rating', 'comment', 'createdAt'],
        properties: {
          userId: uuid,
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string', minLength: 1, maxLength: 2000 },
          createdAt: dateTime,
        },
      },
      BookDetailsUpsertRequest: {
        type: 'object',
        required: ['description', 'tags', 'language', 'pageCount', 'publisher'],
        properties: {
          description: { type: 'string', minLength: 1, maxLength: 5000 },
          tags: {
            type: 'array',
            maxItems: 50,
            uniqueItems: true,
            items: { type: 'string', minLength: 1, maxLength: 50 },
          },
          language: { type: 'string', minLength: 1, maxLength: 50 },
          pageCount: { type: 'integer', minimum: 1, maximum: 10000 },
          publisher: { type: 'string', minLength: 1, maxLength: 200 },
        },
      },
      ReviewRequest: {
        type: 'object',
        required: ['rating', 'comment'],
        properties: {
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string', minLength: 1, maxLength: 2000 },
        },
      },
      ActivityLog: {
        type: 'object',
        required: ['id', 'action', 'userId', 'bookId', 'meta', 'createdAt'],
        properties: {
          id: { type: 'string' },
          action: {
            type: 'string',
            enum: [
              'BOOK_CREATED',
              'BOOK_DELETED',
              'BOOK_BORROWED',
              'BOOK_RETURNED',
              'REVIEW_ADDED',
            ],
          },
          userId: uuid,
          bookId: { ...uuid, nullable: true },
          meta: { type: 'object', additionalProperties: true },
          createdAt: dateTime,
        },
      },
    },
  },
};
