// Origem de um contato (UTMs). Campos ausentes ficam null.
export type UtmOrigem = {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
};
