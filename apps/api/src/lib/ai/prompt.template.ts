/**
 * Fills {{name}} placeholders in one pass. Values are inserted as they are:
 * `$` sequences and {{braces}} inside a candidate's text or code stay literal.
 */
export function fillTemplate(template: string, variables: Record<string, string> = {}): string {
  return template.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) => variables[name] ?? placeholder);
}
