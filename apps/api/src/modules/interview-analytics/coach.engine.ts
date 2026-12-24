import { averageOf } from './average';
import { CoachRecommendation } from './types';

export class CoachEngine {
  generateRecommendations(sessions: any[]): CoachRecommendation[] {
    const recommendations: CoachRecommendation[] = [];

    if (sessions.length === 0) {
      recommendations.push({
        category: 'General',
        recommendation: 'Complete your first mock interview to get personalized coaching recommendations.',
        priority: 'HIGH',
        basedOn: 'No interview history found.'
      });
      return recommendations;
    }

    // Sort by most recent first
    const sorted = [...sessions].sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
    const recentEvaluations = sorted.slice(0, 3).map(s => s.evaluation).filter(Boolean);

    if (recentEvaluations.length === 0) {
      return recommendations;
    }

    // Calculate averages over recent evaluations
    const avgComm = averageOf(recentEvaluations.map((ev) => ev.communicationScore));
    const avgTech = averageOf(recentEvaluations.map((ev) => ev.technicalScore));
    const avgProb = averageOf(recentEvaluations.map((ev) => ev.problemSolvingScore));
    const avgConf = averageOf(recentEvaluations.map((ev) => ev.confidenceScore));
    const avgTime = averageOf(recentEvaluations.map((ev) => ev.timeManagementScore));

    // Generate rules based on averages
    if (avgComm !== null && avgComm < 75) {
      recommendations.push({
        category: 'Communication',
        recommendation: 'Practice structuring your answers using the STAR (Situation, Task, Action, Result) method.',
        priority: avgComm < 60 ? 'HIGH' : 'MEDIUM',
        basedOn: `Your recent communication average is ${Math.round(avgComm)}/100.`
      });
    }

    if (avgTech !== null && avgTech < 75) {
      recommendations.push({
        category: 'Technical',
        recommendation: 'Focus on understanding underlying system design patterns and space/time complexity.',
        priority: avgTech < 60 ? 'HIGH' : 'MEDIUM',
        basedOn: `Your recent technical average is ${Math.round(avgTech)}/100.`
      });
    }

    if (avgTime !== null && avgTime < 75) {
      recommendations.push({
        category: 'Time Management',
        recommendation: 'Keep an eye on the clock. Practice delivering concise technical explanations.',
        priority: avgTime < 60 ? 'HIGH' : 'MEDIUM',
        basedOn: `Your recent time management average is ${Math.round(avgTime)}/100.`
      });
    }

    if (avgConf !== null && avgConf < 75) {
      recommendations.push({
        category: 'Confidence',
        recommendation: 'Reduce filler words (um, like) and maintain a steady speaking pace.',
        priority: 'MEDIUM',
        basedOn: `Your recent confidence average is ${Math.round(avgConf)}/100.`
      });
    }

    // Default positive recommendation if doing great
    if (recommendations.length === 0) {
      recommendations.push({
        category: 'General',
        recommendation: 'You are performing exceptionally well across all categories. Try increasing the difficulty or practicing for a specific target company.',
        priority: 'LOW',
        basedOn: 'Consistently high scores across recent interviews.'
      });
    }

    return recommendations;
  }
}
