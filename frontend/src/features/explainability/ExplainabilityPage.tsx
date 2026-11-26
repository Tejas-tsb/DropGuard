import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { EmptyState, ErrorState, LoadingState, Panel, PanelHeading } from '../../components/States'
import { useApiQuery } from '../../hooks/useApiQuery'
import { humanize, percent } from '../../lib/format'
import { api } from '../../services/api'

const descriptions: Record<string, string> = {
  school: 'School attended in the source records.',
  sex: 'Sex value recorded in the source dataset.',
  age: 'Student age in years.',
  address: 'Urban or rural home-area category.',
  famsize: 'Family-size category.',
  Pstatus: 'Parents’ cohabitation-status category.',
  Medu: 'Mother’s education-level category.',
  Fedu: 'Father’s education-level category.',
  Mjob: 'Mother’s job category.',
  Fjob: 'Father’s job category.',
  reason: 'Reported reason for choosing the school.',
  guardian: 'Primary guardian category.',
  traveltime: 'Travel-time category to school.',
  studytime: 'Study-time category in the source data.',
  failures: 'Number of previous class failures recorded.',
  schoolsup: 'Extra educational support from the school.',
  famsup: 'Family educational support indicator.',
  paid: 'Paid extra-class indicator.',
  activities: 'Extracurricular-activity indicator.',
  nursery: 'Prior nursery attendance indicator.',
  higher: 'Interest in higher education indicator.',
  internet: 'Internet access at home indicator.',
  romantic: 'Relationship indicator recorded in the source data.',
  famrel: 'Self-reported family-relationship rating.',
  freetime: 'Self-reported free-time rating.',
  goout: 'Self-reported going-out rating.',
  Dalc: 'Self-reported weekday alcohol-use rating.',
  Walc: 'Self-reported weekend alcohol-use rating.',
  health: 'Self-reported health rating in the source records.',
  absences: 'Number of school absences recorded.',
  G1: 'First-period grade; never used as a proxy target.',
  G2: 'Second-period grade used at prediction time.',
}

export function ExplainabilityPage({ onOpenPrediction }: { onOpenPrediction: () => void }) {
  const query = useApiQuery(api.featureImportance)
  if (query.error) return <ErrorState message={query.error} onRetry={query.reload} />
  if (query.loading || !query.data) return <LoadingState label="Loading fitted-model feature importance…" />

  const data = query.data
  const topFeatures = data.input_feature_importance.slice(0, 12)
  const highest = data.input_feature_importance[0]

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Explainability"
        title="What matters most to the model"
        description="Global feature rankings for the academic-risk model."
        action={<button className="button-secondary" onClick={onOpenPrediction} type="button">Explain one student <Icon name="arrow" className="h-4 w-4" /></button>}
      />

      {highest && (
        <Panel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-mint/10 text-mint"><Icon name="spark" className="h-5 w-5" /></span>
              <div>
                <p className="eyebrow">Top feature</p>
                <h2 className="mt-1 text-lg font-semibold text-white">{humanize(highest.feature)}</h2>
                <p className="mt-1 max-w-2xl text-sm leading-5 text-muted">{descriptions[highest.feature] ?? 'A student input used by the model.'}</p>
              </div>
            </div>
            <p className="text-2xl font-semibold tabular-nums text-mint">{percent(highest.importance, 2)}</p>
          </div>
        </Panel>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.9fr]">
        <Panel className="p-5 sm:p-6">
          <PanelHeading eyebrow="Global ranking" title="Top features" description="Higher bars mean greater influence on the fitted model." />
          {topFeatures.length ? (
            <div className="h-[350px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topFeatures} layout="vertical" margin={{ top: 4, right: 28, left: 14, bottom: 4 }}>
                  <CartesianGrid stroke="var(--color-chart-grid)" strokeDasharray="3 5" horizontal={false} />
                  <XAxis type="number" domain={[0, (maximum: number) => Math.max(maximum, 0.08)]} tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} tick={{ fill: 'var(--color-chart-tick)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="feature" width={100} tickFormatter={(value) => humanize(String(value))} tick={{ fill: 'var(--color-chart-tick)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => [percent(Number(value), 2), 'Importance']} contentStyle={{ background: 'var(--color-tooltip)', border: '1px solid rgb(var(--color-line))', borderRadius: 10 }} />
                  <Bar dataKey="importance" fill="var(--color-chart-accent)" radius={[0, 4, 4, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No feature importances returned" detail="The model response did not include ranked input features." />}
        </Panel>

        <Panel className="p-5 sm:p-6">
          <PanelHeading eyebrow="In plain language" title="Leading features" />
          <div className="space-y-1">
            {topFeatures.slice(0, 5).map((item, index) => (
              <div className="flex gap-3 border-b border-line/70 py-3 last:border-b-0" key={item.feature}>
                <span className="mt-0.5 w-6 shrink-0 text-xs tabular-nums text-muted">{String(index + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-slate-100">{humanize(item.feature)}</p>
                    <span className="text-xs tabular-nums text-mint">{percent(item.importance, 2)}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{descriptions[item.feature] ?? 'Input feature supplied to the fitted model.'}</p>
                </div>
              </div>
            ))}
          </div>
          {topFeatures.length > 5 && (
            <details className="learn-more mt-3 border-t border-line pt-3">
              <summary>More feature descriptions</summary>
              <div className="mt-2 space-y-3">
                {topFeatures.slice(5).map((item) => (
                  <div className="flex items-baseline justify-between gap-3 text-xs" key={item.feature}>
                    <span className="text-slate-200">{humanize(item.feature)} <span className="text-muted">· {descriptions[item.feature] ?? 'Student input used by the model.'}</span></span>
                    <span className="shrink-0 tabular-nums text-mint">{percent(item.importance, 2)}</span>
                  </div>
                ))}
              </div>
            </details>
          )}
        </Panel>
      </div>

      <details className="learn-more rounded-xl border border-line bg-surface/70 p-4">
        <summary>How to read these rankings</summary>
        <p className="mt-2 text-xs leading-5 text-muted">{data.interpretation} These global rankings describe how the model uses inputs; they do not explain an individual result or show cause. The target is an academic-risk proxy, not actual dropout.</p>
      </details>
    </div>
  )
}
