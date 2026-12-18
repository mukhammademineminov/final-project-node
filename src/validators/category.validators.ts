import Joi from 'joi';
import { createPaginationQuery } from '../utils/query';

const categoryFields = {
  name: Joi.string().trim().min(1).max(120),
  description: Joi.string().trim().max(5000).allow(''),
};

export const createCategorySchema = Joi.object({
  ...categoryFields,
  name: categoryFields.name.required(),
})
  .unknown(false)
  .required();

export const updateCategorySchema = Joi.object(categoryFields)
  .min(1)
  .unknown(false)
  .required();

export const categoryParamsSchema = Joi.object({
  id: Joi.string().guid({ version: ['uuidv4'] }).required(),
})
  .unknown(false)
  .required();

export const categoryListQuery = createPaginationQuery(
  ['name', 'createdAt'],
  'name',
);
