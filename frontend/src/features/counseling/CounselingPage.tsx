import { PageIntro } from '../../components/PageIntro'
import { DataFootnote, Panel, PanelHeading } from '../../components/States'
import { percent } from '../../lib/format'
import type { PredictionSession } from '../../types/api'
import { buildStudentGuidance } from './guidance'

const conversationSteps = [
  { title: 'Hear the student’s view', detail: 'Ask what is going well and what support would help.' },
  { title: 'Choose one small goal', detail: 'Agree on one next step and when to review it.' },
  { title: 'Connect to school support', detail: 'Consider a teacher check-in, tutoring or make-up work.' },
]

export function CounselingPage({
  session,
  onOpenPrediction,
}: {
  session: PredictionSession | null
  onOpenPrediction: () => void
}) {
  const recommendations = session ? buildStudentGuidance(session.input) : []
  const isElevated = session?.result.predicted_class === 1

  return (
    <div className="space-y-5">
      <PageIntro
        eyebrow="Counseling Center"
        title="Supportive Next Steps"
      />

      {session ? (
        <Panel className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div>
            <p className="eyebrow">Recent Result</p>
            <h2 className={`mt-1 text-base font-semibold ${isElevated ? 'text-amber-200' : 'text-mint'}`}>{session.result.risk_category}</h2>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums text-white">{percent(session.result.academic_risk_probability)}</p>
            <p className="text-xs text-muted">Academic-risk proxy</p>
          </div>
          <p className="w-full border-t border-line pt-3 text-xs text-muted">Recorded grades: G1 {session.input.G1} · G2 {session.input.G2}</p>
        </Panel>
      ) : (
        <Panel className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <p className="text-sm text-slate-200">Run a prediction for student-specific prompts.</p>
          <button className="button-secondary" onClick={onOpenPrediction} type="button">Go to prediction</button>
        </Panel>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel className="p-4 sm:p-5">
          <PanelHeading
            eyebrow={session ? 'For This Student' : 'Conversation Starters'}
            title={session ? 'Suggested Next Steps' : 'General Suggestions'}
          />
          {recommendations.length ? (
            <div className="space-y-2">
              {recommendations.map((item, index) => (
                <div className="flex gap-3 rounded-lg border border-line bg-panel/45 p-3" key={item.title}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-mint/10 text-mint"><span className="text-xs font-semibold">{index + 1}</span></span>
                  <div>
                    <h3 className="text-sm font-medium text-white">{item.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-panel/45 p-4">
                <h3 className="text-sm font-medium text-white">Study Planning</h3>
                <p className="mt-1 text-xs leading-5 text-muted">Agree on a manageable weekly study routine.</p>
              </div>
              <div className="rounded-lg border border-line bg-panel/45 p-4">
                <h3 className="text-sm font-medium text-white">Academic Check-In</h3>
                <p className="mt-1 text-xs leading-5 text-muted">Ask what needs review and plan a short follow-up.</p>
              </div>
            </div>
          )}
        </Panel>

        <details className="learn-more rounded-xl border border-line bg-surface/85 p-4 sm:p-5">
          <summary>Conversation Guide · 3 Short Steps</summary>
          <div className="mt-4 space-y-3">
            {conversationSteps.map((step, index) => (
              <div className="flex gap-3" key={step.title}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-mint/30 bg-mint/[0.06] text-xs font-semibold text-mint">{index + 1}</span>
                <div>
                  <h3 className="text-sm font-medium text-white">{step.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>

      <DataFootnote>Conversation prompts only—not diagnoses or decisions. The risk proxy is G3 &lt; 10, not actual dropout; use the student’s perspective and professional judgment.</DataFootnote>
    </div>
  )
}
