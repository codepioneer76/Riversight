import { NextResponse } from 'next/server';

export type ApiErrorCode = 'INVALID_PARAMETER' | 'NOT_FOUND' | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  success: false;
  error: { code: ApiErrorCode; message: string; parameter?: string };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly parameter?: string,
  ) {
    super(message);
  }
}

/** Every payload says that it is simulated, so a consumer cannot mistake it for observations. */
export const SIMULATED_META = { simulated: true, notice: 'Demonstration data. Not observations.' } as const;

export function ok<T extends object>(body: T) {
  return NextResponse.json({ success: true as const, meta: SIMULATED_META, ...body });
}

/** Runs a handler and turns failures into one error shape. Unexpected details are logged, never returned. */
export async function handle(fn: () => Response | Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) {
      const body: ApiErrorBody = { success: false, error: { code: e.code, message: e.message, ...(e.parameter && { parameter: e.parameter }) } };
      return NextResponse.json(body, { status: e.status });
    }
    console.error('Unhandled API error', e);
    const body: ApiErrorBody = { success: false, error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' } };
    return NextResponse.json(body, { status: 500 });
  }
}
