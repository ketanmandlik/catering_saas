import { HttpException } from '@nestjs/common';
import type { ZodType } from 'zod';

export class ApiError extends HttpException {
  constructor(status: number, code: string, message: string, details?: unknown) {
    super({ success: false, error: { code, message, ...(details === undefined ? {} : { details }) } }, status);
  }
}

export function validate<T>(schema: ZodType<T, unknown>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(422, 'VALIDATION_FAILED', 'Check the request fields.',
      result.error.issues.map(({ path, code }) => ({ field: path.join('.'), code })));
  }
  return result.data;
}

export function success<T>(data: T): { success: true; data: T } {
  return { success: true, data };
}
