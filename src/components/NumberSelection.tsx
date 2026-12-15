import { Check } from 'lucide-react'
import { POINTS } from '../protocol'

type Props = {
  value?: number
  disabled: boolean
  onSelect: (value: number) => void
}

export function NumberSelection({ value, disabled, onSelect }: Props) {
  return (
    <section aria-labelledby="deck-title">
      <h1 id="deck-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        Pick your estimate
      </h1>
      <p className="mb-6 mt-2 text-sm text-muted sm:text-base">
        Select a card to vote. Pick another to change it.
      </p>
      <div className="deck">
        {POINTS.map((point) => (
          <button
            key={point}
            className="point"
            type="button"
            aria-pressed={value === point}
            disabled={disabled}
            onClick={() => onSelect(point)}
          >
            {point}
            {value === point && (
              <Check className="point-check" strokeWidth={3} size={15} aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
    </section>
  )
}
