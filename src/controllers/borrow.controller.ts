import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { ParsedQs } from 'qs';
import type { BorrowServiceContract } from '../services/contracts';
import type { ApiSuccess } from '../types/api';
import type {
  BorrowListQuery,
  BorrowRecordView,
} from '../types/borrow-record';
import type { PaginatedResult } from '../types/pagination';
import { AppError } from '../utils/app-error';
import {
  adminBorrowListQuery,
  myBorrowListQuery,
} from '../validators/borrow.validators';

type BorrowResponse = ApiSuccess<BorrowRecordView>;
type BorrowListResponse = ApiSuccess<PaginatedResult<BorrowRecordView>>;

export class BorrowController {
  constructor(private readonly borrowService: BorrowServiceContract) {}

  readonly borrow: RequestHandler<
    { bookId: string },
    BorrowResponse
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const record = await this.borrowService.borrow(
        req.user.id,
        req.params.bookId,
      );
      res.status(201).json({ success: true, data: record });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly returnBook: RequestHandler<
    ParamsDictionary,
    BorrowResponse
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const record = await this.borrowService.returnBorrow(req.params.id, {
        id: req.user.id,
        role: req.user.role,
      });
      res.json({ success: true, data: record });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly listMine: RequestHandler<
    ParamsDictionary,
    BorrowListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required');
      }
      const query: BorrowListQuery = myBorrowListQuery.parse(req.query);
      const result = await this.borrowService.listMine(req.user.id, query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };

  readonly listAll: RequestHandler<
    ParamsDictionary,
    BorrowListResponse,
    unknown,
    ParsedQs
  > = async (req, res, next): Promise<void> => {
    try {
      const query: BorrowListQuery = adminBorrowListQuery.parse(req.query);
      const result = await this.borrowService.listAll(query);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  };
}
