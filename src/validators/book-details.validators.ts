import Joi from 'joi';

const uuidV4 = Joi.string().guid({ version: ['uuidv4'] });

export const bookDetailsParamsSchema = Joi.object({
  bookId: uuidV4.required(),
})
  .unknown(false)
  .required();

export const reviewParamsSchema = Joi.object({
  bookId: uuidV4.required(),
  userId: uuidV4.required(),
})
  .unknown(false)
  .required();

export const upsertBookDetailsSchema = Joi.object({
  description: Joi.string().trim().min(1).max(5000).required(),
  tags: Joi.array()
    .items(Joi.string().trim().min(1).max(50))
    .unique()
    .max(50)
    .required(),
  language: Joi.string().trim().min(1).max(50).required(),
  pageCount: Joi.number().integer().min(1).max(10000).required(),
  publisher: Joi.string().trim().min(1).max(200).required(),
})
  .unknown(false)
  .required();

export const addBookReviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().min(1).max(2000).required(),
})
  .unknown(false)
  .required();
