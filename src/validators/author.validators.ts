import Joi from 'joi';
import { createPaginationQuery } from '../utils/query';

const authorFields = {
  name: Joi.string().trim().min(1).max(120),
  bio: Joi.string().trim().max(5000).allow(''),
  nationality: Joi.string().trim().max(100).allow(''),
  birthYear: Joi.number().integer().min(0).max(new Date().getFullYear()),
};

export const createAuthorSchema = Joi.object({
  ...authorFields,
  name: authorFields.name.required(),
})
  .unknown(false)
  .required();

export const updateAuthorSchema = Joi.object(authorFields)
  .min(1)
  .unknown(false)
  .required();

export const authorParamsSchema = Joi.object({
  id: Joi.string().guid({ version: ['uuidv4'] }).required(),
})
  .unknown(false)
  .required();

export const authorListQuery = createPaginationQuery(
  ['name', 'nationality', 'birthYear', 'createdAt'],
  'name',
);
