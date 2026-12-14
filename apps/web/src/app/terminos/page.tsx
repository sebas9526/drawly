import type { Metadata } from 'next';

import { LegalPage, TERMS_OF_SERVICE } from '@/features/legal';

export const metadata: Metadata = {
  title: 'Términos y condiciones · Drawly',
  description: 'Condiciones de uso de Drawly para organizadores y participantes de rifas.',
};

export default function TermsRoute(): React.JSX.Element {
  return <LegalPage document={TERMS_OF_SERVICE} />;
}
