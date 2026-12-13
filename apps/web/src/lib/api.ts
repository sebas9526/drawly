import { createDrawlyApiClient } from '@drawly/api-client';

import { supabase } from './supabase';

/**
 * Single shared client instance for the web app.
 * Components/hooks must go through this — never call Supabase directly
 * (see @drawly/api-client's README for why).
 */
export const api = createDrawlyApiClient({ supabase });
