// =============================================================
// API Helpers — Consistent response formatting and error handling
// =============================================================

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AuthError } from './auth';
import { ApiError } from './api-error';

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data?: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: Record<string, string[]>;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export function successResponse<T>(
  data?: T,
  message?: string,
  status = 200
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    { success: true as const, data, message },
    { status }
  );
}

export function errorResponse(
  error: string,
  status = 400,
  details?: Record<string, string[]>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    { success: false as const, error, details },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse<ApiErrorResponse> {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { success: false as const, error: err.message, code: err.code, ...(err.extra ?? {}) },
      {
        status: err.status,
        headers: err.code === 'RATE_LIMITED' && err.extra?.retryAfterSec
          ? { 'Retry-After': String(err.extra.retryAfterSec) }
          : undefined,
      }
    ) as NextResponse<ApiErrorResponse>;
  }

  if (err instanceof AuthError) {
    return errorResponse(err.message, err.statusCode);
  }

  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const path = issue.path.join('.') || '_root';
      if (!details[path]) details[path] = [];
      details[path].push(issue.message);
    }
    return errorResponse('Validation failed', 422, details);
  }

  // Log unexpected errors in development
  if (process.env.NODE_ENV === 'development') {
    console.error('Unhandled API error:', err);
  }

  return errorResponse('Internal server error', 500);
}
