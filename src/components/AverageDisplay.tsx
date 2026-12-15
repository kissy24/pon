import { ChartNoAxesColumn } from 'lucide-react'
import { summarize } from '../estimates'
import type { Selection } from '../protocol'

export function AverageDisplay({ selections }: { selections: Selection[] }) {
  const result = summarize(selections)
  return (
    <section aria-labelledby="average" className="average">
      <h2 id="average" className="flex items-center gap-2 font-bold">
        <ChartNoAxesColumn size={20} className="text-gold" aria-hidden="true" /> Average
      </h2>
      <div className="average-result" aria-live="polite" aria-atomic="true">
        {result ? (
          <>
            <strong>{result.average}</strong>
            <span className="size-badge">
              <span className="sr-only">Size </span>
              {result.size}
            </span>
          </>
        ) : (
          <p className="text-sm font-medium text-slate-200">
            {selections.length === 1 ? 'Waiting for one more vote.' : 'Waiting for two votes.'}
          </p>
        )}
      </div>
    </section>
  )
}
