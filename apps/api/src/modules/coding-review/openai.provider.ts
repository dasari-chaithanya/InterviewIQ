import { aiClient } from '../../lib/ai/ai.client';
import { OllamaCodeReviewProvider } from './ollama.provider';

/** The same review, with the OpenAI-compatible API as the model. */
export class OpenAICodeReviewProvider extends OllamaCodeReviewProvider {
  constructor() {
    super(aiClient);
  }
}
