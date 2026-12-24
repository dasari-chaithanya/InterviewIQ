import { z } from 'zod';
import { PromptDefinition } from '../../src/lib/ai/ai.types';
import { ollamaClient } from '../../src/lib/ai/ollama.client';
import { buildEvaluationQaPairs } from '../../src/modules/interview-evaluation/ollama.provider';

const score = z.number().min(0).max(100);

const OldEvaluationSchema = z.object({
  overallScore: score,
  communicationScore: score,
  technicalScore: score,
  problemSolvingScore: score,
  confidenceScore: score,
  timeManagementScore: score,
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  recommendations: z.array(z.string()),
});
const breakdownEntry = z.object({ questionId: z.string(), score, feedback: z.string() });

/**
 * The scorer that InterviewIQ used before: one call for the whole interview, with no
 * reference answers. It is kept only so that the benchmark can compare against it.
 */
const PROMPT: PromptDefinition = {
    version: '1.1',
    system: `You are a deterministic technical interview evaluator.
Score every rubric dimension from 0 to 100 using only the evidence in the provided answers:
- overallScore: weighted overall impression.
- communicationScore: clarity, structure, and precision of explanations.
- technicalScore: factual correctness and depth of technical content.
- problemSolvingScore: reasoning approach, trade-off awareness, edge-case handling.
- confidenceScore: decisiveness and ownership shown in the answers (not verbosity).
- timeManagementScore: completeness relative to the time spent on each answer.
Evidence rules: judge each answer strictly on its own text. Distinguish the main answer from any follow-up question and follow-up answer lines, which belong to the same question and never count as separate questions. A question marked "No answer provided" has insufficient evidence: score its breakdown entry low (0-20) and say so explicitly instead of inventing an answer. Never fabricate candidate responses, facts, or scores unsupported by the text.
Write summary as 2-3 factual sentences. List concrete strengths, concrete weaknesses, and actionable recommendations as short strings.
Provide one questionBreakdown entry per question, in the same order, with its score and one-sentence feedback.
Return strictly a JSON object matching the requested schema. No prose outside the JSON object.`,
    user: `Evaluate the following technical interview session.
Questions and Answers:
{{qaPairs}}

Generate the structured evaluation strictly as JSON.`
  };

export async function gradeWholeInterview(items: { question: string; answer: string }[]): Promise<number[]> {
  const questions = items.map((item, i) => ({ id: String(i), title: item.question, type: 'TECHNICAL' }));
  const answers = items.map((item, i) => ({ questionId: String(i), answer: item.answer }));
  const result = await ollamaClient.generateStructured({
    prompt: PROMPT,
    // The app did not fix the number of entries, and the model sometimes wrote too many.
    schema: OldEvaluationSchema.extend({ questionBreakdown: z.array(breakdownEntry).length(items.length) }),
    temperature: 0.2,
    variables: { qaPairs: buildEvaluationQaPairs(questions, answers) },
  });
  return result.questionBreakdown.map((entry) => entry.score);
}
