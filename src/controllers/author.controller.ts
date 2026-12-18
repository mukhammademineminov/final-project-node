import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import type { AuthorServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { PaginatedResult } from '../types/pagination';
import type {
  AuthorRecord,
  CreateAuthorInput,
  UpdateAuthorInput,
} from '../types/author';
import { authorListQuery } from '../validators/author.validators';

type AuthorListResponse = ApiSuccess<PaginatedResult<AuthorRecord>>;
type AuthorResponse = ApiSuccess<AuthorRecord>;
type DeleteResponse = ApiSuccess<{ deleted: true }>;

export class AuthorController {
  constructor(private readonly authorService: AuthorServiceContract) {}

  readonly list: RequestHandler<
    ParamsDictionary,
    AuthorListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      const query = authorListQuery.parse(req.query);
      const result = await this.authorService.list(query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly getById: RequestHandler<
    ParamsDictionary,
    AuthorResponse
  > = async (req, res, next): Promise<void> => {
    try {
      const author = await this.authorService.getById(req.params.id);
      res.json({ success: true, data: author });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly create: RequestHandler<
    ParamsDictionary,
    AuthorResponse,
    CreateAuthorInput
  > = async (req, res, next): Promise<void> => {
    try {
      const author = await this.authorService.create(req.body);
      res.status(201).json({ success: true, data: author });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly update: RequestHandler<
    ParamsDictionary,
    AuthorResponse,
    UpdateAuthorInput
  > = async (req, res, next): Promise<void> => {
    try {
      const author = await this.authorService.update(req.params.id, req.body);
      res.json({ success: true, data: author });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly delete: RequestHandler<
    ParamsDictionary,
    DeleteResponse
  > = async (req, res, next): Promise<void> => {
    try {
      await this.authorService.delete(req.params.id);
      res.json({ success: true, data: { deleted: true } });
    } catch (error: unknown) {
      next(error);
    }
  };
}
