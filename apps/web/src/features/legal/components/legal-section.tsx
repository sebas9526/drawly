import type { LegalSection as LegalSectionData } from '../types/legal-document';

interface LegalSectionProps {
  section: LegalSectionData;
  number: number;
}

export function LegalSection({ section, number }: LegalSectionProps): React.JSX.Element {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-20">
      <h2 id={`${section.id}-title`} className="text-lg font-semibold">
        {number}. {section.title}
      </h2>
      <div className="text-text-secondary mt-2 flex flex-col gap-3 leading-relaxed">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        {section.items && (
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
