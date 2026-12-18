import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import type { BookServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type { BookListQuery, BookRecord, CreateBookInput, UpdateBookInput } from '../types/book';
import type { PaginatedResult } from '../types/pagination';
import { bookListQuery } from '../validators/book.validators';
import { AppError } from '../utils/app-error';

type BookResponse = ApiSuccess<BookRecord>;
type BookListResponse = ApiSuccess<PaginatedResult<BookRecord>>;
type DeleteResponse = ApiSuccess<{ deleted: true }>;

export class BookController {
  constructor(private readonly bookService: BookServiceContract) {}

  readonly list: RequestHandler<
    ParamsDictionary,
    BookListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      const query: BookListQuery = bookListQuery.parse(req.query);
      const result = await this.bookService.list(query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly getById: RequestHandler<
    ParamsDictionary,
    BookResponse
  > = async (req, res, next): Promise<void> => {
    try {
      const book = await this.bookService.getById(req.params.id);
      res.json({ success: true, data: book });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly create: RequestHandler<
    ParamsDictionary,
    BookResponse,
    CreateBookInput
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const book = await this.bookService.create(req.body, req.user.id);
      res.status(201).json({ success: true, data: book });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly update: RequestHandler<
    ParamsDictionary,
    BookResponse,
    UpdateBookInput
  > = async (req, res, next): Promise<void> => {
    try {
      const book = await this.bookService.update(req.params.id, req.body);
      res.json({ success: true, data: book });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly delete: RequestHandler<
    ParamsDictionary,
    DeleteResponse
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      await this.bookService.delete(req.params.id, req.user.id);
      res.json({ success: true, data: { deleted: true } });
    } catch (error: unknown) {
      next(error);
    }
  };
}
