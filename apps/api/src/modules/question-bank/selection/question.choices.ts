export interface Choices {
  options: string[];
  correctOption: number;
}

/** The options and the index of the right one, or null when the data is incomplete. */
export function readChoices(metadata: unknown): Choices | null {
  const { options, correctOption } = (metadata ?? {}) as Record<string, unknown>;
  if (!Array.isArray(options) || !options.every((o): o is string => typeof o === 'string')) return null;
  const index = typeof correctOption === 'string' ? options.indexOf(correctOption) : correctOption;
  return typeof index === 'number' && options[index] !== undefined ? { options, correctOption: index } : null;
}

/** The options as a candidate may see them, without the right one. */
export function candidateOptions(snapshotMetadata: unknown): string[] {
  return readChoices(snapshotMetadata)?.options ?? [];
}
