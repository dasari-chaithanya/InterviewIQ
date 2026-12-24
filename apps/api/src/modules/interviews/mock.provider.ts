import { InterviewQuestionProvider } from './question.provider';
import { InterviewQuestionInput } from './types';

export class MockInterviewQuestionProvider implements InterviewQuestionProvider {
  async generateQuestions(session: any): Promise<InterviewQuestionInput[]> {
    // Generate deterministic questions based on the session details
    const seed = session.title.length + session.role.length + session.company.length + session.questionCount;
    
    // Simulate generation time
    await new Promise(resolve => setTimeout(resolve, 2000));

    const questions: InterviewQuestionInput[] = [];
    
    for (let i = 1; i <= session.questionCount; i++) {
      let type = 'Behavioral';
      let title = 'Tell me about a time you faced a challenge.';
      let description = 'Describe a specific situation, the actions you took, and the results you achieved.';
      
      if (session.interviewType === 'TECHNICAL' || (session.interviewType === 'MIXED' && (i + seed) % 2 === 0)) {
        type = 'Technical';
        title = `Explain how you would architect a scalable system for ${session.company}.`;
        description = 'Focus on data modeling, API design, and handling high concurrency.';
      }

      questions.push({
        order: i,
        type,
        title: `${title} (Variant ${((seed * i) % 100) + 1})`,
        description,
        difficulty: session.difficulty,
        expectedDurationSeconds: Math.floor((session.durationMinutes * 60) / session.questionCount),
        metadata: { generatedVariant: seed + i },
      });
    }

    return questions;
  }
}
