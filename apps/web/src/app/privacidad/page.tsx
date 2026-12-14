import type { Metadata } from 'next';

import { LegalPage, PRIVACY_POLICY } from '@/features/legal';

export const metadata: Metadata = {
  title: 'Política de privacidad · Drawly',
  description: 'Cómo Drawly trata los datos personales de organizadores y participantes.',
};

export default function PrivacyRoute(): React.JSX.Element {
  return <LegalPage document={PRIVACY_POLICY} />;
}
