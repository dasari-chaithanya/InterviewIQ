import { z } from 'zod';
import { ExternalProviderError } from './retry.policy';

export class ResponseParser {
  static parse<T>(rawJson: string, schema: z.ZodType<T>): T {
    try {
      // Sometimes OpenAI wraps JSON in markdown blocks
      let cleanJson = rawJson.trim();
      if (cleanJson.startsWith('```json')) {
        cleanJson = cleanJson.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (cleanJson.startsWith('```')) {
        cleanJson = cleanJson.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const parsed = JSON.parse(cleanJson);
      
      const result = schema.safeParse(parsed);
      
      if (!result.success) {
        throw new ExternalProviderError(`Invalid structured response: ${result.error.message}`);
      }
      
      return result.data;
    } catch (error: any) {
      if (error instanceof ExternalProviderError) throw error;
      throw new ExternalProviderError(`Failed to parse AI response: ${error.message}`);
    }
  }
}
