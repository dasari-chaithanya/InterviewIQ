import { InterviewEvaluationProvider } from './evaluation.provider';
import { EvaluationResult } from './types';

export class MockInterviewEvaluationProvider implements InterviewEvaluationProvider {
  async evaluateInterview(session: any, questions: any[], answers: any[]): Promise<EvaluationResult> {
    // Deterministic mock generation based on session properties and answer count
    const seed = session.id.length + questions.length + answers.length;
    
    // Simulate generation time
    await new Promise(resolve => setTimeout(resolve, 3000));

    const overallScore = 65 + (seed % 30);
    const communicationScore = 70 + ((seed + 1) % 25);
    const technicalScore = 60 + ((seed + 2) % 35);
    const problemSolvingScore = 65 + ((seed + 3) % 30);
    const confidenceScore = 75 + ((seed + 4) % 20);
    const timeManagementScore = 80 + ((seed + 5) % 15);

    const questionBreakdown = questions.map((q, index) => {
      const answer = answers.find(a => a.questionId === q.id);
      
      if (!answer) {
        return {
          questionId: q.id,
          score: 0,
          feedback: 'Question was not answered.',
          strengths: [],
          weaknesses: ['Missing response']
        };
      }

      const qSeed = seed + index;
      const qScore = 60 + (qSeed % 40);

      return {
        questionId: q.id,
        score: qScore,
        feedback: qScore > 80 ? 'Excellent response demonstrating deep understanding.' : 'Good response, but could be structured better.',
        strengths: qScore > 75 ? ['Clear articulation', 'Relevant examples'] : ['Attempted to answer'],
        weaknesses: qScore < 70 ? ['Lacked specific technical details'] : []
      };
    });

    return {
      overallScore,
      communicationScore,
      technicalScore,
      problemSolvingScore,
      confidenceScore,
      timeManagementScore,
      summary: `The candidate demonstrated a solid foundation for the ${session.role} position at ${session.company}. They performed well in communication but have room for growth in technical depth.`,
      strengths: [
        'Clear and confident communication',
        'Good understanding of core concepts',
        'Structured problem solving approach'
      ],
      weaknesses: [
        'Some answers lacked deep technical specificity',
        'Time management could be improved on harder questions'
      ],
      recommendations: [
        'Practice STAR method for behavioral questions',
        'Dive deeper into system design scalability concepts',
        'Focus on being more concise with technical explanations'
      ],
      questionBreakdown
    };
  }
}
