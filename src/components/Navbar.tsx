import { LogOut } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" width="31" height="31" alt="" />
      <span>PON!</span>
    </div>
  )
}

type Props = { status: 'connecting' | 'connected' | 'reconnecting' }

export function Navbar({ status }: Props) {
  return (
    <header className="border-b border-line bg-white">
      <div className="container-pon flex min-h-19 flex-wrap items-center gap-3 py-3 sm:gap-5">
        <Brand />
        <span className="hidden border-l border-line pl-5 text-sm font-bold text-muted sm:block">
          Planning poker
        </span>
        <div
          role="status"
          className="ml-auto flex items-center gap-2 text-xs font-semibold text-muted sm:text-sm"
        >
          <span
            className={`size-2 rounded-full ${status === 'connected' ? 'bg-emerald-600' : 'bg-amber-500'}`}
          />
          {{ connected: 'Connected', connecting: 'Connecting…', reconnecting: 'Reconnecting…' }[status]}
        </div>
        <Link className="small-action" to="/" replace>
          <LogOut size={16} aria-hidden="true" /> Leave
        </Link>
      </div>
    </header>
  )
}
