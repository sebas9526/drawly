import { Ticket } from 'lucide-react';
import Link from 'next/link';

import { ROUTES } from '@drawly/constants';
import { ThemeToggle } from '@drawly/ui/ThemeToggle';

import { LEGAL_UPDATED_AT_LABEL, legalContactEmail } from '../services/legal-info';
import type { LegalDocument } from '../types/legal-document';

import { LegalLinks } from './legal-links';
import { LegalSection } from './legal-section';

interface LegalPageProps {
  document: LegalDocument;
}

function ContactSection({ number }: { number: number }): React.JSX.Element {
  const email = legalContactEmail();
  return (
    <section id="contacto" aria-labelledby="contacto-title" className="scroll-mt-20">
      <h2 id="contacto-title" className="text-lg font-semibold">
        {number}. Contacto
      </h2>
      <p className="text-text-secondary mt-2 leading-relaxed">
        Para preguntas, solicitudes sobre tus datos o reclamos escríbenos a{' '}
        <a href={`mailto:${email}`} className="text-primary font-medium hover:underline">
          {email}
        </a>
        . Si tu solicitud es sobre una rifa en particular, incluye el enlace de la rifa.
      </p>
    </section>
  );
}

/** Shared layout for the terms of service and the privacy policy. */
export function LegalPage({ document }: LegalPageProps): React.JSX.Element {
  const contactNumber = document.sections.length + 1;
  return (
    <div className="bg-background text-text-primary min-h-screen">
      <header className="border-border/60 bg-background/80 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-6">
          <Link href={ROUTES.HOME} className="flex items-center gap-2 font-semibold">
            <span className="bg-primary text-primary-fg flex h-7 w-7 items-center justify-center rounded-lg">
              <Ticket size={16} />
            </span>
            Drawly
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">{document.title}</h1>
          <p className="text-text-muted text-sm">Última actualización: {LEGAL_UPDATED_AT_LABEL}</p>
        </div>

        <p className="border-border bg-surface text-text-secondary rounded-2xl border p-5 leading-relaxed">
          {document.summary}
        </p>

        <nav aria-label="Contenido" className="border-border rounded-2xl border p-5">
          <h2 className="text-sm font-semibold">Contenido</h2>
          <ol className="text-text-secondary mt-3 grid list-decimal gap-1.5 pl-5 text-sm sm:grid-cols-2">
            {document.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:text-text-primary hover:underline">
                  {section.title}
                </a>
              </li>
            ))}
            <li>
              <a href="#contacto" className="hover:text-text-primary hover:underline">
                Contacto
              </a>
            </li>
          </ol>
        </nav>

        {document.sections.map((section, index) => (
          <LegalSection key={section.id} section={section} number={index + 1} />
        ))}
        <ContactSection number={contactNumber} />
      </main>

      <footer className="border-border/60 border-t">
        <div className="text-text-secondary mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Drawly</p>
          <LegalLinks />
        </div>
      </footer>
    </div>
  );
}
