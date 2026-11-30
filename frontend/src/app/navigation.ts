import type { IconName } from '../components/Icon'

export type PageId =
  | 'overview'
  | 'prediction'
  | 'analytics'
  | 'performance'
  | 'explainability'
  | 'counseling'

export interface NavigationItem {
  id: PageId
  label: string
  icon: IconName
  title: string
  description: string
}

export const navigationItems: NavigationItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'overview',
    title: 'Academic Overview',
    description: 'Summary of the student performance dataset.',
  },
  {
    id: 'prediction',
    label: 'Student Prediction',
    icon: 'prediction',
    title: 'Student Prediction',
    description: 'Review an academic-risk estimate from student inputs.',
  },
  {
    id: 'analytics',
    label: 'Student Analytics',
    icon: 'analytics',
    title: 'Student Analytics',
    description: 'Explore grade distributions and risk-group patterns.',
  },
  {
    id: 'performance',
    label: 'Model Performance',
    icon: 'performance',
    title: 'Model Performance',
    description: 'Compare all five classifiers on held-out evaluation results.',
  },
  {
    id: 'explainability',
    label: 'Explainability',
    icon: 'explainability',
    title: 'Model Explainability',
    description: 'See which inputs the Random Forest model relies on most.',
  },
  {
    id: 'counseling',
    label: 'Counseling Center',
    icon: 'counseling',
    title: 'Counseling Center',
    description: 'Turn academic signals into a practical, student-led conversation.',
  },
]
