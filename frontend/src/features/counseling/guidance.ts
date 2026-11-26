import type { PredictionInput, PredictionResponse } from '../../types/api'

export interface GuidanceItem {
  title: string
  detail: string
}

export function buildStudentGuidance(input: PredictionInput): GuidanceItem[] {
  const guidance: GuidanceItem[] = [
    {
      title: 'Start with the student’s perspective',
      detail: 'Ask what is going well, what feels difficult, and what support would help.',
    },
    {
      title: 'Agree on one practical next step',
      detail: `Plan a realistic weekly routine around the recorded study-time level (${input.studytime}/4).`,
    },
  ]

  if (input.failures > 0) {
    guidance.push({
      title: 'Plan a focused catch-up',
      detail: `Review topics linked to ${input.failures} previous class failure${input.failures === 1 ? '' : 's'} with teacher support.`,
    })
  }

  if (input.absences > 0) {
    guidance.push({
      title: 'Reconnect missed learning',
      detail: `Check what was missed during ${input.absences} absence${input.absences === 1 ? '' : 's'}, then plan a catch-up.`,
    })
  }

  const gradeChange = input.G2 - input.G1
  guidance.push({
    title: gradeChange >= 0 ? 'Build on recent progress' : 'Explore what changed',
    detail: gradeChange >= 0
      ? `G1 was ${input.G1} and G2 was ${input.G2}. Ask which approaches have helped.`
      : `G1 was ${input.G1} and G2 was ${input.G2}. Ask what changed and where support may help.`,
  })

  return guidance
}

export function resultSummary(result: PredictionResponse): string {
  if (result.predicted_class === 1) {
    return 'The model placed this record in the academic-risk proxy class. Use the result as a prompt for a supportive conversation and review the underlying information with care.'
  }
  return 'The model did not place this record in the academic-risk proxy class. Continue regular check-ins and respond to the student’s needs as they arise.'
}
