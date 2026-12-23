// Checks on what the browser sends to Maia's API routes, so that anything
// unexpected is refused before it reaches OpenAI, MongoDB or email.

export const MAX_REQUIREMENTS_LENGTH = 1000; // the free-text box in the custom view
export const MAX_FIELD_LENGTH = 200; // each box in the guided view
const MAX_EMAIL_LENGTH = 254;

const GUIDED_FIELDS = [
  'number',
  'ingredients',
  'dietary',
  'cookingTime',
  'flavorProfile',
  'otherRequirements',
] as const;

type GuidedField = (typeof GUIDED_FIELDS)[number];

export type RecipeRequest =
  | { selectedView: 'custom'; inputValue: string }
  | ({ selectedView: 'guided' } & Record<GuidedField, string>);

export const isShortText = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.length <= maxLength;

export const isEmail = (value: unknown): value is string =>
  isShortText(value, MAX_EMAIL_LENGTH) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/**
 * Returns the recipe request in `body`, or null if it isn't a valid one.
 * Matches the form's own checks: the custom view needs some text, and the
 * guided view needs at least one field filled in. A guided field that is
 * missing counts as empty.
 */
export function parseRecipeRequest(body: unknown): RecipeRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const fields = body as Record<string, unknown>;

  if (fields.selectedView === 'custom') {
    const { inputValue } = fields;
    if (!isShortText(inputValue, MAX_REQUIREMENTS_LENGTH) || !inputValue.trim()) return null;
    return { selectedView: 'custom', inputValue };
  }

  if (fields.selectedView === 'guided') {
    const guided = {} as Record<GuidedField, string>;
    for (const name of GUIDED_FIELDS) {
      const value = fields[name] ?? '';
      if (!isShortText(value, MAX_FIELD_LENGTH)) return null;
      guided[name] = value;
    }
    if (!GUIDED_FIELDS.some((name) => guided[name].trim())) return null;
    return { selectedView: 'guided', ...guided };
  }

  return null;
}
