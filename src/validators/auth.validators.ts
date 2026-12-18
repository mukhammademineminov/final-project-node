import Joi from 'joi';

export const registerSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  email: Joi.string().trim().email().lowercase().max(254).required(),
  password: Joi.string().min(8).max(128).required(),
})
  .unknown(true)
  .required();

export const loginSchema = Joi.object({
  email: Joi.string().trim().email().lowercase().max(254).required(),
  password: Joi.string().min(8).max(128).required(),
}).required();
