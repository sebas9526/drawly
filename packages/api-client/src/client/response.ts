import type { PaginationMeta } from '@drawly/types';

export interface PaginatedResult<TItem> {
  data: TItem[];
  pagination: PaginationMeta;
}
