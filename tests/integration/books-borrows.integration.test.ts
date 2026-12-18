import request from 'supertest';
import {
  createApiHarness,
  createRegularUser,
  type ApiHarness,
} from '../helpers/api-harness';

async function createAuthor(harness: ApiHarness, name: string): Promise<string> {
  const response = await request(harness.container.app)
    .post('/api/authors')
    .set('Authorization', `Bearer ${harness.adminToken}`)
    .send({ name });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function createCategory(
  harness: ApiHarness,
  name: string,
): Promise<string> {
  const response = await request(harness.container.app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${harness.adminToken}`)
    .send({ name });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function createBook(
  harness: ApiHarness,
  authorId: string,
  title: string,
  isbn: string,
  totalCopies: number,
  options: { publishedYear?: number; categoryIds?: string[] } = {},
): Promise<string> {
  const response = await request(harness.container.app)
    .post('/api/books')
    .set('Authorization', `Bearer ${harness.adminToken}`)
    .send({
      title,
      isbn,
      totalCopies,
      authorId,
      ...options,
    });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

describe('books and borrow records API', () => {
  let harness: ApiHarness;

  beforeEach(async () => {
    harness = await createApiHarness();
  });

  it('supports book CRUD, filters, search, sorting, pagination, stock rules, and delete conflicts', async () => {
    const authorA = await createAuthor(harness, 'Ada Systems');
    const authorB = await createAuthor(harness, 'Grace Writer');
    const systems = await createCategory(harness, 'Systems');
    const fiction = await createCategory(harness, 'Fiction');
    const zebraBook = await createBook(
      harness,
      authorA,
      'Zebra Databases',
      '9780306406157',
      2,
      { publishedYear: 2021, categoryIds: [systems] },
    );
    const alphaBook = await createBook(
      harness,
      authorA,
      'Alpha Databases',
      '9780306406158',
      0,
      { publishedYear: 2020, categoryIds: [systems] },
    );
    await createBook(
      harness,
      authorB,
      'History of Trees',
      '9780306406159',
      1,
      { publishedYear: 2022, categoryIds: [fiction] },
    );

    const byAuthor = await request(harness.container.app).get(
      `/api/books?authorId=${authorA}`,
    );
    const byCategory = await request(harness.container.app).get(
      `/api/books?categoryId=${systems}`,
    );
    const byYearRange = await request(harness.container.app).get(
      '/api/books?publishedYearFrom=2021&publishedYearTo=2022',
    );
    const available = await request(harness.container.app).get(
      '/api/books?availableOnly=true',
    );
    const byAuthorSearch = await request(harness.container.app).get(
      '/api/books?search=Grace',
    );
    const byTitleSearch = await request(harness.container.app).get(
      '/api/books?search=Databases',
    );
    const sortedPage = await request(harness.container.app).get(
      '/api/books?page=1&limit=1&sortBy=title&sortOrder=desc',
    );
    expect(byAuthor.body.data.total).toBe(2);
    expect(byCategory.body.data.total).toBe(2);
    expect(byYearRange.body.data.total).toBe(2);
    expect(available.body.data.total).toBe(2);
    expect(byAuthorSearch.body.data.total).toBe(1);
    expect(byTitleSearch.body.data.total).toBe(2);
    expect(sortedPage.body.data).toMatchObject({
      page: 1,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
    expect(sortedPage.body.data.data[0].id).toBe(zebraBook);

    const byId = await request(harness.container.app).get(
      `/api/books/${zebraBook}`,
    );
    expect(byId.status).toBe(200);
    expect(byId.body.data.author.name).toBe('Ada Systems');
    const invalidSort = await request(harness.container.app).get(
      '/api/books?sortBy=password',
    );
    const invalidIsbn = await request(harness.container.app)
      .post('/api/books')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        title: 'Bad ISBN',
        isbn: 'not-an-isbn',
        totalCopies: 1,
        authorId: authorA,
      });
    const invalidId = await request(harness.container.app).get(
      '/api/books/not-a-uuid',
    );
    expect(invalidSort.status).toBe(400);
    expect(invalidIsbn.status).toBe(400);
    expect(invalidId.status).toBe(400);

    const borrower = await createRegularUser(harness.container);
    const borrow = await request(harness.container.app)
      .post(`/api/books/${zebraBook}/borrow`)
      .set('Authorization', `Bearer ${borrower.token}`);
    expect(borrow.status).toBe(201);
    const stockConflict = await request(harness.container.app)
      .patch(`/api/books/${zebraBook}`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ totalCopies: 0 });
    expect(stockConflict.status).toBe(409);

    const increaseStock = await request(harness.container.app)
      .patch(`/api/books/${zebraBook}`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ totalCopies: 3 });
    expect(increaseStock.status).toBe(200);
    expect(increaseStock.body.data).toMatchObject({
      totalCopies: 3,
      availableCopies: 2,
    });
    const updateBook = await request(harness.container.app)
      .put(`/api/books/${zebraBook}`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ title: 'Updated Zebra Databases' });
    expect(updateBook.status).toBe(200);

    const authorConflict = await request(harness.container.app)
      .delete(`/api/authors/${authorA}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const categoryConflict = await request(harness.container.app)
      .delete(`/api/categories/${systems}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(authorConflict.status).toBe(409);
    expect(categoryConflict.status).toBe(409);

    const deleteZebra = await request(harness.container.app)
      .delete(`/api/books/${zebraBook}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const deleteAlpha = await request(harness.container.app)
      .delete(`/api/books/${alphaBook}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(deleteZebra.status).toBe(200);
    expect(deleteAlpha.status).toBe(200);
    const deleteAuthor = await request(harness.container.app)
      .delete(`/api/authors/${authorA}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const deleteCategory = await request(harness.container.app)
      .delete(`/api/categories/${systems}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(deleteAuthor.status).toBe(200);
    expect(deleteCategory.status).toBe(200);
  });

  it('enforces duplicate, no-copy, three-active-borrow, ownership, and double-return rules', async () => {
    const authorId = await createAuthor(harness, 'Borrow Rules Author');
    const duplicateUser = await createRegularUser(
      harness.container,
      'Duplicate borrower',
    );
    const otherUser = await createRegularUser(
      harness.container,
      'Other borrower',
    );
    const duplicateBook = await createBook(
      harness,
      authorId,
      'Duplicate Borrow Book',
      '9780306406160',
      2,
    );
    const emptyBook = await createBook(
      harness,
      authorId,
      'No Copies Book',
      '9780306406161',
      0,
    );

    const firstBorrow = await request(harness.container.app)
      .post(`/api/books/${duplicateBook}/borrow`)
      .set('Authorization', `Bearer ${duplicateUser.token}`);
    const duplicateBorrow = await request(harness.container.app)
      .post(`/api/books/${duplicateBook}/borrow`)
      .set('Authorization', `Bearer ${duplicateUser.token}`);
    const noCopies = await request(harness.container.app)
      .post(`/api/books/${emptyBook}/borrow`)
      .set('Authorization', `Bearer ${duplicateUser.token}`);
    expect(firstBorrow.status).toBe(201);
    expect(duplicateBorrow.status).toBe(409);
    expect(duplicateBorrow.body.error.message).toBe(
      'You already have an active borrow for this book',
    );
    expect(noCopies.status).toBe(409);
    expect(noCopies.body.error.message).toBe('No copies are currently available');

    const limitBookIds = await Promise.all(
      [0, 1, 2, 3].map((index) =>
        createBook(
          harness,
          authorId,
          `Limit Book ${index}`,
          `9780306406${String(index).padStart(3, '0')}`,
          1,
        ),
      ),
    );
    const firstThree = await Promise.all(
      limitBookIds.slice(0, 3).map((bookId) =>
        request(harness.container.app)
          .post(`/api/books/${bookId}/borrow`)
          .set('Authorization', `Bearer ${otherUser.token}`),
      ),
    );
    expect(firstThree.map((response) => response.status)).toEqual([
      201,
      201,
      201,
    ]);
    const fourthBorrow = await request(harness.container.app)
      .post(`/api/books/${limitBookIds[3]}/borrow`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(fourthBorrow.status).toBe(409);
    expect(fourthBorrow.body.error.message).toBe(
      'You cannot have more than 3 active borrows',
    );

    const borrowRecordId = firstThree[0].body.data.id as string;
    const returnByOther = await request(harness.container.app)
      .post(`/api/borrows/${borrowRecordId}/return`)
      .set('Authorization', `Bearer ${duplicateUser.token}`);
    expect(returnByOther.status).toBe(403);
    const myBorrows = await request(harness.container.app)
      .get('/api/borrows/me?status=active&page=1&limit=2')
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(myBorrows.status).toBe(200);
    expect(myBorrows.body.data.total).toBe(3);

    const adminBorrows = await request(harness.container.app)
      .get(`/api/borrows?status=active&userId=${otherUser.user.id}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(adminBorrows.status).toBe(200);
    expect(adminBorrows.body.data.total).toBe(3);
    const returnByOwner = await request(harness.container.app)
      .post(`/api/borrows/${borrowRecordId}/return`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    const doubleReturn = await request(harness.container.app)
      .post(`/api/borrows/${borrowRecordId}/return`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(returnByOwner.status).toBe(200);
    expect(doubleReturn.status).toBe(409);
  });
});
