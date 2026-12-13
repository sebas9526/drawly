'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { ROUTES } from '@drawly/constants';

import { isRecoveryFragment } from '../services/recovery-link';

/**
 * Recovery emails sent from the Supabase dashboard land on the Site URL ("/")
 * with the tokens in the fragment. Forward them to the reset-password page.
 */
export function RecoveryLinkRedirect(): null {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === ROUTES.RESET_PASSWORD) return;
    if (isRecoveryFragment(window.location.hash)) {
      router.replace(`${ROUTES.RESET_PASSWORD}${window.location.hash}`);
    }
  }, [pathname, router]);

  return null;
}
