/** One numbered section of a legal document. */
export interface LegalSection {
  /** Anchor id, used by the table of contents (`#id`). */
  id: string;
  title: string;
  paragraphs: readonly string[];
  /** Optional bullet list rendered after the paragraphs. */
  items?: readonly string[];
}

export interface LegalDocument {
  title: string;
  /** One-paragraph plain-language summary shown before the sections. */
  summary: string;
  sections: readonly LegalSection[];
}
