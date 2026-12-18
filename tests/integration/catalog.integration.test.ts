import request from 'supertest';
import {
  createApiHarness,
  type ApiHarness,
} from '../helpers/api-harness';

describe('authors and categories API', () => {
  let harness: ApiHarness;

  beforeEach(async () => {
    harness = await createApiHarness();
  });

  it('creates, searches, reads, updates, and deletes authors and categories', async () => {
    const authorCreate = await request(harness.container.app)
      .post('/api/authors')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        name: '  Ada Example  ',
        nationality: 'British',
        birthYear: 1980,
      });
    expect(authorCreate.status).toBe(201);
    const authorId = authorCreate.body.data.id as string;
    expect(authorCreate.body.data.name).toBe('Ada Example');

    const authorGet = await request(harness.container.app).get(
      `/api/authors/${authorId}`,
    );
    expect(authorGet.status).toBe(200);
    const authorSearch = await request(harness.container.app).get(
      '/api/authors?search=ada&page=1&limit=1',
    );
    expect(authorSearch.status).toBe(200);
    expect(authorSearch.body.data).toMatchObject({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
    });

    const authorUpdate = await request(harness.container.app)
      .patch(`/api/authors/${authorId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ nationality: 'Canadian' });
    expect(authorUpdate.status).toBe(200);
    expect(authorUpdate.body.data.nationality).toBe('Canadian');

    const categoryCreate = await request(harness.container.app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ name: 'Databases', description: 'Data storage' });
    expect(categoryCreate.status).toBe(201);
    const categoryId = categoryCreate.body.data.id as string;
    const categoryDuplicate = await request(harness.container.app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ name: '  DATABASES ' });
    expect(categoryDuplicate.status).toBe(409);

    const categorySearch = await request(harness.container.app).get(
      '/api/categories?search=database',
    );
    expect(categorySearch.status).toBe(200);
    expect(categorySearch.body.data.total).toBe(1);
    const categoryGet = await request(harness.container.app).get(
      `/api/categories/${categoryId}`,
    );
    expect(categoryGet.status).toBe(200);
    const categoryUpdate = await request(harness.container.app)
      .put(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ description: 'Relational data storage' });
    expect(categoryUpdate.status).toBe(200);
    expect(categoryUpdate.body.data.description).toBe(
      'Relational data storage',
    );

    const bookCreate = await request(harness.container.app)
      .post('/api/books')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({
        title: 'Linked catalog book',
        isbn: '9780306406157',
        totalCopies: 1,
        authorId,
        categoryIds: [categoryId],
      });
    expect(bookCreate.status).toBe(201);
    const bookId = bookCreate.body.data.id as string;

    const authorConflict = await request(harness.container.app)
      .delete(`/api/authors/${authorId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const categoryConflict = await request(harness.container.app)
      .delete(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(authorConflict.status).toBe(409);
    expect(categoryConflict.status).toBe(409);

    const bookDelete = await request(harness.container.app)
      .delete(`/api/books/${bookId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(bookDelete.status).toBe(200);
    const authorDelete = await request(harness.container.app)
      .delete(`/api/authors/${authorId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    const categoryDelete = await request(harness.container.app)
      .delete(`/api/categories/${categoryId}`)
      .set('Authorization', `Bearer ${harness.adminToken}`);
    expect(authorDelete.status).toBe(200);
    expect(categoryDelete.status).toBe(200);
  });

  it('returns 400 for invalid UUIDs and invalid author/category inputs', async () => {
    const invalidAuthorId = await request(harness.container.app).get(
      '/api/authors/not-a-uuid',
    );
    const invalidCategoryId = await request(harness.container.app).get(
      '/api/categories/not-a-uuid',
    );
    const invalidAuthor = await request(harness.container.app)
      .post('/api/authors')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ name: '' });
    const invalidCategory = await request(harness.container.app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${harness.adminToken}`)
      .send({ description: 'missing name' });

    expect(invalidAuthorId.status).toBe(400);
    expect(invalidCategoryId.status).toBe(400);
    expect(invalidAuthor.status).toBe(400);
    expect(invalidCategory.status).toBe(400);
  });
});
