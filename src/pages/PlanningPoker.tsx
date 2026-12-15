import { Navigate, useLocation } from 'react-router-dom'
import { useWebSocket } from '../hooks/useWebSocket'
import { AverageDisplay } from '../components/AverageDisplay'
import { NumberSelection } from '../components/NumberSelection'
import { SelectionsTable } from '../components/SelectionsTable'
import { Navbar } from '../components/Navbar'
import { normalizeName } from '../protocol'

function Table({ username }: { username: string }) {
  const { status, selections, activeUsers, select, clear } = useWebSocket(username)
  if (status === 'duplicate' || status === 'rejected') {
    return <Navigate replace to="/" state={{ error: status, username }} />
  }

  return (
    <>
      <Navbar status={status} />
      <main className="container-pon py-8 sm:py-14">
        <NumberSelection
          value={selections.find((selection) => selection.username === username)?.value}
          disabled={status !== 'connected'}
          onSelect={select}
        />
        {status === 'connected' ? (
          <div className="results">
            <AverageDisplay selections={selections} />
            <SelectionsTable
              username={username}
              activeUsers={activeUsers}
              selections={selections}
              onClear={clear}
            />
          </div>
        ) : (
          <p className="mt-8 text-muted">
            {status === 'connecting'
              ? 'Joining the table…'
              : 'Connection lost. Voting will resume when you reconnect.'}
          </p>
        )}
      </main>
    </>
  )
}

export default function PlanningPoker() {
  const { state } = useLocation()
  const username = normalizeName(state?.username)
  return username ? <Table key={username} username={username} /> : <Navigate replace to="/" />
}
