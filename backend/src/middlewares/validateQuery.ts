import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';

export const validateQuery =
  (schema: ZodType) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req.query);
    (req as Request & { validatedQuery: unknown }).validatedQuery = parsed;
    next();
  };
