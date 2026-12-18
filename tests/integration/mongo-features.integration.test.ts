import request from 'supertest';
import {
  createApiHarness,
  createRegularUser,
  type ApiHarness,
} from '../helpers/api-harness';

describe('book details, reviews, and activity-log API', () => {
  let harness: ApiHarness;

  beforeEach(async () => {
    harness = await createApiHarness();
  });

  it('upserts and reads details, updates a user review, and enforces review deletion permissions', async () => {
    const author = await request(harness.container.app)
      .post('/api/authors')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ name: 'Mongo Features Author' });
    const book = await request(harness.container.app)
      .post('/api/books')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        title: 'Details and Reviews',
        isbn: '9780306406171',
        totalCopies: 2,
        authorId: author.body.data.id,
      });
    const bookId = book.body.data.id as string;
    const emptyDetails = await request(harness.container.app).get(
      `/api/books/${bookId}/details`,
    );
    expect(emptyDetails.status).toBe(200);
    expect(emptyDetails.body.data).toMatchObject({
      bookId,
      description: '',
      tags: [],
      reviews: [],
      averageRating: 0,
      reviewCount: 0,
    });

    const detailsUpdate = await request(harness.container.app)
      .put(`/api/books/${bookId}/details`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        description: 'A practical integration fixture',
        tags: ['testing', 'api'],
        language: 'en',
        pageCount: 240,
        publisher: 'Example Press',
      });
    expect(detailsUpdate.status).toBe(200);
    const detailsGet = await request(harness.container.app).get(
      `/api/books/${bookId}/details`,
    );
    expect(detailsGet.body.data).toMatchObject({
      description: 'A practical integration fixture',
      tags: ['testing', 'api'],
      language: 'en',
      pageCount: 240,
      publisher: 'Example Press',
    });

    const reviewer = await createRegularUser(harness.container, 'First reviewer');
    const secondReviewer = await createRegularUser(
      harness.container,
      'Second reviewer',
    );
    const firstReview = await request(harness.container.app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${reviewer.token}`)
      .send({ rating: 5, comment: 'Initial comment' });
    const updatedReview = await request(harness.container.app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${reviewer.token}`)
      .send({ rating: 4, comment: 'Updated comment' });
    expect(firstReview.status).toBe(201);
    expect(updatedReview.status).toBe(201);
    expect(updatedReview.body.data).toMatchObject({
      reviewCount: 1,
      averageRating: 4,
      reviews: [{ userId: reviewer.user.id, rating: 4, comment: 'Updated comment' }],
    });

    const secondReview = await request(harness.container.app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${secondReviewer.token}`)
      .send({ rating: 2, comment: 'Another view' });
    expect(secondReview.status).toBe(201);
    expect(secondReview.body.data.reviewCount).toBe(2);
    expect(secondReview.body.data.averageRating).toBe(3);

    const forbiddenDelete = await request(harness.container.app)
      .delete(`/api/books/${bookId}/reviews/${secondReviewer.user.id}`)
      .set('Authorization', `Bearer ${reviewer.token}`);
    expect(forbiddenDelete.status).toBe(403);
    const ownReviewDelete = await request(harness.container.app)
      .delete(`/api/books/${bookId}/reviews/${reviewer.user.id}`)
      .set('Authorization', `Bearer ${reviewer.token}`);
    expect(ownReviewDelete.status).toBe(200);
    const adminReviewDelete = await request(harness.container.app)
      .delete(`/api/books/${bookId}/reviews/${secondReviewer.user.id}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(adminReviewDelete.status).toBe(200);
    expect(adminReviewDelete.body.data.reviewCount).toBe(0);

    const missingBookDetails = await request(harness.container.app).get(
      '/api/books/00000000-0000-4000-8000-000000000000/details',
    );
    const missingBookDetailsWrite = await request(harness.container.app)
      .put('/api/books/00000000-0000-4000-8000-000000000000/details')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        description: 'Should not persist',
        tags: [],
        language: 'en',
        pageCount: 1,
        publisher: 'Example Press',
      });
    const invalidRating = await request(harness.container.app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${reviewer.token}`)
      .send({ rating: 6, comment: 'Out of range' });
    expect(missingBookDetails.status).toBe(404);
    expect(missingBookDetailsWrite.status).toBe(404);
    expect(invalidRating.status).toBe(400);

    const deleteBook = await request(harness.container.app)
      .delete(`/api/books/${bookId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const deletedDetails = await request(harness.container.app).get(
      `/api/books/${bookId}/details`,
    );
    expect(deleteBook.status).toBe(200);
    expect(deletedDetails.status).toBe(404);
  });

  it('logs book creation, borrow, return, and deletion and restricts log access', async () => {
    const author = await request(harness.container.app)
      .post('/api/authors')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ name: 'Activity Author' });
    const book = await request(harness.container.app)
      .post('/api/books')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        title: 'Activity Log Book',
        isbn: '9780306406188',
        totalCopies: 1,
        authorId: author.body.data.id,
      });
    const bookId = book.body.data.id as string;
    const borrower = await createRegularUser(harness.container, 'Activity User');
    const borrow = await request(harness.container.app)
      .post(`/api/books/${bookId}/borrow`)
      .set('Authorization', `Bearer ${borrower.token}`);
    const returnRecord = await request(harness.container.app)
      .post(`/api/borrows/${borrow.body.data.id}/return`)
      .set('Authorization', `Bearer ${borrower.token}`);

    expect(borrow.status).toBe(201);
    expect(returnRecord.status).toBe(200);

    const anonymousLogs = await request(harness.container.app).get(
      '/api/activity-logs',
    );
    const userLogs = await request(harness.container.app)
      .get('/api/activity-logs')
      .set('Authorization', `Bearer ${borrower.token}`);
    const adminLogs = await request(harness.container.app)
      .get(
        `/api/activity-logs?action=BOOK_BORROWED&userId=${borrower.user.id}&page=1&limit=5`,
      )
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const allLogs = await request(harness.container.app)
      .get('/api/activity-logs?page=1&limit=20')
      .set('Authorization', `Bearer ${harness.adminToken}`);

    expect(anonymousLogs.status).toBe(401);
    expect(userLogs.status).toBe(403);
    expect(adminLogs.status).toBe(200);
    expect(adminLogs.body.data.total).toBe(1);
    expect(adminLogs.body.data.data[0].action).toBe('BOOK_BORROWED');
    expect(allLogs.body.data.data.map((log: { action: string }) => log.action)).toEqual(
      expect.arrayContaining([
        'BOOK_CREATED',
        'BOOK_BORROWED',
        'BOOK_RETURNED',
      ]),
    );

    const deleteBook = await request(harness.container.app)
      .delete(`/api/books/${bookId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(deleteBook.status).toBe(200);
    const logsAfterDelete = await request(harness.container.app)
      .get('/api/activity-logs?action=BOOK_DELETED')
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(logsAfterDelete.body.data.total).toBe(1);
  });
});
