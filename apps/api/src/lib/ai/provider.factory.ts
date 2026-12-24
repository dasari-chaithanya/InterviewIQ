import { ResumeAnalysisProvider } from '../../modules/resume-analysis/resume-analysis.provider';
import { InterviewQuestionProvider } from '../../modules/interviews/question.provider';
import { InterviewEvaluationProvider } from '../../modules/interview-evaluation/evaluation.provider';
import { CodeReviewProvider } from '../../modules/coding-review/review.provider';

import { OpenAIResumeAnalysisProvider } from '../../modules/resume-analysis/openai.provider';
import { OpenAIInterviewQuestionProvider } from '../../modules/interviews/openai.provider';
import { OpenAIInterviewEvaluationProvider } from '../../modules/interview-evaluation/openai.provider';
import { OpenAICodeReviewProvider } from '../../modules/coding-review/openai.provider';
import { OllamaResumeAnalysisProvider } from '../../modules/resume-analysis/ollama.provider';
import { OllamaCodeReviewProvider } from '../../modules/coding-review/ollama.provider';
import { OllamaInterviewQuestionProvider } from '../../modules/interviews/ollama.provider';
import { OllamaInterviewEvaluationProvider } from '../../modules/interview-evaluation/ollama.provider';

function configuredProvider(): string {
  return (process.env.AI_PROVIDER || 'ollama').toLowerCase();
}

function isOpenAI(): boolean {
  return configuredProvider() === 'openai';
}

export class AIProviderFactory {
  static resume(): ResumeAnalysisProvider {
    return isOpenAI() ? new OpenAIResumeAnalysisProvider() : new OllamaResumeAnalysisProvider();
  }

  static interviewQuestions(): InterviewQuestionProvider {
    if (isOpenAI()) {
      return new OpenAIInterviewQuestionProvider();
    }
    return new OllamaInterviewQuestionProvider();
  }

  static interviewEvaluation(): InterviewEvaluationProvider {
    if (isOpenAI()) {
      return new OpenAIInterviewEvaluationProvider();
    }
    return new OllamaInterviewEvaluationProvider();
  }

  static codeReview(): CodeReviewProvider {
    return isOpenAI() ? new OpenAICodeReviewProvider() : new OllamaCodeReviewProvider();
  }
}
