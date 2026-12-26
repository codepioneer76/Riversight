import { NextResponse } from 'next/server';

export type ApiErrorCode = 'INVALID_PARAMETER' | 'INVALID_BODY' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'TOO_MANY_TRIES' | 'TOO_MANY_REQUESTS' | 'CONFLICT' | 'STORAGE_OFF' | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  success: false;
  error: { code: ApiErrorCode; message: string; parameter?: string; /** Every fault found in what was sent. */ problems?: Array<{ at: string; message: string }> };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly parameter?: string,
    readonly problems?: Array<{ at: string; message: string }>,
  ) {
    super(message);
  }
}

/** Every payload says that it is simulated, so a consumer cannot mistake it for observations. */
export const SIMULATED_META = { simulated: true, notice: 'Demonstration data. Not observations.' } as const;

/** For what was sent to this server. It is as the sender described it, and nothing has checked it. */
export const STORED_META = { simulated: false, notice: 'Stored as sent. Not checked by RIVERSIGHT.' } as const;
export const okStored = <T extends object>(body: T, init?: ResponseInit) => NextResponse.json({ success: true as const, meta: STORED_META, ...body }, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } });

export function ok<T extends object>(body: T) {
  return NextResponse.json({ success: true as const, meta: SIMULATED_META, ...body });
}

/** Runs a handler and turns failures into one error shape. Unexpected details are logged, never returned. */
export async function handle(fn: () => Response | Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) {
      const body: ApiErrorBody = { success: false, error: { code: e.code, message: e.message, ...(e.parameter && { parameter: e.parameter }), ...(e.problems && { problems: e.problems }) } };
      return NextResponse.json(body, { status: e.status, headers: { 'Cache-Control': 'no-store', ...(e.status === 429 && { 'Retry-After': '60' }) } });
    }
    console.error('Unhandled API error', e);
    const body: ApiErrorBody = { success: false, error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' } };
    return NextResponse.json(body, { status: 500 });
  }
}
