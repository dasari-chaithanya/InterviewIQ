import { aiClient } from '../../lib/ai/ai.client';
import { OllamaResumeAnalysisProvider } from './ollama.provider';

/** The same analysis, with the OpenAI-compatible API as the model. */
export class OpenAIResumeAnalysisProvider extends OllamaResumeAnalysisProvider {
  constructor() {
    super(aiClient);
  }
}
