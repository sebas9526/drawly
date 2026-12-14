import Link from 'next/link';

import { ROUTES } from '@drawly/constants';

interface LegalLinksProps {
  className?: string;
}

/** "Términos · Privacidad" links for footers. */
export function LegalLinks({ className }: LegalLinksProps): React.JSX.Element {
  return (
    <nav aria-label="Información legal" className={className}>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <li>
          <Link href={ROUTES.TERMS} className="hover:text-text-primary hover:underline">
            Términos y condiciones
          </Link>
        </li>
        <li>
          <Link href={ROUTES.PRIVACY} className="hover:text-text-primary hover:underline">
            Política de privacidad
          </Link>
        </li>
      </ul>
    </nav>
  );
}
