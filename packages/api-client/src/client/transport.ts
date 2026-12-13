import type { SupabaseClient } from '@supabase/supabase-js';

import type { PaginationMeta } from '@drawly/types';

import type { Database, Json } from '../types/database';
import { ApiError, ApiNetworkError, toApiError, type BackendErrorLike } from './errors';
import type { PaginatedResult } from './response';

export type DrawlySupabaseClient = SupabaseClient<Database>;

type Functions = Database['public']['Functions'];
export type RpcName = keyof Functions;
export type RpcArgs<TName extends RpcName> = Functions[TName]['Args'];

/** `{ items, total }`, the envelope every paginated RPC returns. */
interface PageEnvelope {
  items: Json;
  total: number;
}

/**
 * Turns `{ a: string | undefined }` into `{ a?: string }`: optional RPC
 * arguments are omitted (so the SQL default applies) instead of sent as
 * `undefined`, which `exactOptionalPropertyTypes` rightly rejects.
 */
type OptionalKeys<T> = { [K in keyof T]-?: undefined extends T[K] ? K : never }[keyof T];
type RequiredKeys<T> = Exclude<keyof T, OptionalKeys<T>>;
export type Compact<T> = { [K in RequiredKeys<T>]: T[K] } & {
  [K in OptionalKeys<T>]?: Exclude<T[K], undefined>;
};

export function compact<T extends Record<string, unknown>>(args: T): Compact<T> {
  const entries = Object.entries(args).filter(([, value]) => value !== undefined);
  // Object.fromEntries loses key types; the filter above is exactly what
  // Compact<T> describes.
  return Object.fromEntries(entries) as Compact<T>;
}

export interface TransportConfig {
  supabase: DrawlySupabaseClient;
  /** Called whenever the backend answers 401 (expired or missing session). */
  onUnauthorized?: () => void;
}

export function buildPaginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  return {
    page,
    page_size: pageSize,
    total,
    total_pages: pageSize > 0 && total > 0 ? Math.ceil(total / pageSize) : 0,
  };
}

/**
 * Wire boundary: RPCs return `jsonb`, typed `Json` by the generated schema.
 * Each endpoint names the DTO the SQL function builds (see
 * supabase/migrations/*); this is the one place that trusts that contract,
 * the same way the old REST client trusted its JSON envelope.
 */
function fromJson<TData>(value: Json | null): TData {
  return value as TData;
}

function isPageEnvelope(value: Json | null): value is Json & PageEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'items' in value &&
    typeof value.total === 'number'
  );
}

function isNetworkFailure(error: BackendErrorLike): boolean {
  // supabase-js reports a fetch that never reached the server with an empty
  // code and a TypeError-style message.
  return !error.code && /fetch|network|load failed/i.test(error.message);
}

/**
 * The only object that talks to Supabase. Endpoints describe *what* to ask
 * for; this turns every failure into ApiError / ApiNetworkError and every
 * paginated answer into the same PaginatedResult shape the app already uses.
 */
export class Transport {
  constructor(private readonly config: TransportConfig) {}

  get supabase(): DrawlySupabaseClient {
    return this.config.supabase;
  }

  async rpc<TData, TName extends RpcName = RpcName>(
    name: TName,
    args?: RpcArgs<TName>,
  ): Promise<TData> {
    const { data, error } = await this.config.supabase.rpc(name, args);
    if (error) throw this.fail(error);
    return fromJson<TData>(data);
  }

  async rpcPage<TItem, TName extends RpcName = RpcName>(
    name: TName,
    page: number,
    pageSize: number,
    args?: RpcArgs<TName>,
  ): Promise<PaginatedResult<TItem>> {
    const { data, error } = await this.config.supabase.rpc(name, args);
    if (error) throw this.fail(error);
    if (!isPageEnvelope(data)) {
      throw new ApiError('Unexpected response from the server.', 500);
    }
    return {
      data: fromJson<TItem[]>(data.items),
      pagination: buildPaginationMeta(page, pageSize, data.total),
    };
  }

  /** Normalizes any backend error, notifying the app on 401. */
  fail(error: BackendErrorLike): Error {
    if (isNetworkFailure(error)) {
      return new ApiNetworkError('Could not reach the server.', error);
    }
    const apiError = toApiError(error);
    if (apiError.status === 401) this.config.onUnauthorized?.();
    return apiError;
  }

  /** For callers that already hold an ApiError (e.g. auth flows). */
  unauthorized(message: string): ApiError {
    this.config.onUnauthorized?.();
    return new ApiError(message, 401);
  }
}
