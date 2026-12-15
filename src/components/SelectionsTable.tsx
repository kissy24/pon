import { RotateCcw } from 'lucide-react'
import type { Selection } from '../protocol'

type Props = {
  username: string
  activeUsers: string[]
  selections: Selection[]
  onClear: () => void
}

export function SelectionsTable({ username, activeUsers, selections, onClear }: Props) {
  const votes = new Map(selections.map(({ username, value }) => [username, value]))
  return (
    <section aria-labelledby="players" className="players">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="players" className="text-lg font-extrabold">
          Players{' '}
          <span className="ml-1 text-sm font-semibold text-muted" aria-live="polite">
            {votes.size} of {activeUsers.length} voted
          </span>
        </h2>
        <button className="small-action" type="button" disabled={votes.size === 0} onClick={onClear}>
          <RotateCcw size={15} aria-hidden="true" /> Clear votes
        </button>
      </div>
      <table className="mt-4 w-full table-fixed text-left" aria-labelledby="players">
        <colgroup>
          <col />
          <col className="w-19" />
        </colgroup>
        <thead className="sr-only">
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Estimate</th>
          </tr>
        </thead>
        <tbody>
          {activeUsers.map((user) => (
            <tr key={user} className="border-t border-line">
              <th scope="row" className="py-4 text-sm font-bold">
                <span className="flex items-center gap-2.5">
                  <span className="avatar" aria-hidden="true">
                    {Array.from(user)[0]}
                  </span>
                  <bdi className="min-w-0 wrap-anywhere">{user}</bdi>
                  {user === username && <span className="text-xs font-semibold text-muted">(you)</span>}
                </span>
              </th>
              <td className="pl-2 text-right">
                {votes.has(user) ? (
                  <span className="score">{votes.get(user)}</span>
                ) : (
                  <span className="text-sm text-muted">Waiting</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
