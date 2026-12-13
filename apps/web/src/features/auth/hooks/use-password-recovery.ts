'use client';

import { useEffect, useRef, useState } from 'react';

import { api } from '@/lib/api';

import { parseRecoveryLink } from '../services/recovery-link';

export type RecoveryStatus = 'checking' | 'ready' | 'invalid';

/**
 * Turns the recovery link in the URL into a session that may set a new
 * password, then removes the tokens from the address bar. Without a link, an
 * already signed-in user may still change their password here.
 */
export function usePasswordRecovery(): RecoveryStatus {
  const [status, setStatus] = useState<RecoveryStatus>('checking');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const link = parseRecoveryLink(window.location.search, window.location.hash);
    window.history.replaceState(null, '', window.location.pathname);

    const run = async (): Promise<void> => {
      if (link.kind === 'error') {
        setStatus('invalid');
        return;
      }
      try {
        if (link.kind === 'params') await api.auth.startPasswordRecovery(link.params);
        else await api.auth.me();
        setStatus('ready');
      } catch {
        setStatus('invalid');
      }
    };
    void run();
  }, []);

  return status;
}
