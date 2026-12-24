import { aiClient } from '../../lib/ai/ai.client';
import { OllamaInterviewEvaluationProvider } from './ollama.provider';

/** The same evaluation, with the OpenAI-compatible API as the model. */
export class OpenAIInterviewEvaluationProvider extends OllamaInterviewEvaluationProvider {
  constructor() {
    super(aiClient);
  }
}
