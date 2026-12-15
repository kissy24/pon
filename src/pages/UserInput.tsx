import { useState, type SubmitEvent } from 'react'
import { ArrowRight, Eye, Sparkle, UserRound } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Brand } from '../components/Navbar'
import { NAME_LIMIT, normalizeName } from '../protocol'

function Illustration() {
  return (
    <div className="illustration" aria-hidden="true">
      <Sparkle className="absolute left-[14%] top-[14%] size-4 fill-gold text-gold md:size-6" />
      <Sparkle className="absolute bottom-[15%] right-[16%] size-3 fill-white text-white md:size-4" />
      <div className="fan">
        {[3, 5, 8].map((point) => (
          <div className="face" key={point}>
            <span>{point}</span>
            <img src="/mark.svg" alt="" />
            <span>{point}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function UserInput() {
  const { state } = useLocation()
  const [name, setName] = useState(normalizeName(state?.username) ?? '')
  const [error, setError] = useState(
    state?.error === 'duplicate'
      ? 'That name is in use. Try a different one.'
      : state?.error === 'rejected'
        ? 'Could not join. Check your name and try again.'
        : '',
  )
  const navigate = useNavigate()

  function join(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const username = normalizeName(name)
    if (!username) {
      setError(`Enter a visible name of up to ${NAME_LIMIT} characters.`)
      event.currentTarget.querySelector('input')?.focus()
      return
    }
    navigate('/poker', { state: { username } })
  }

  return (
    <main className="login">
      <div className="join-panel">
        <Illustration />
        <div className="join-content">
          <Brand />
          <h1 className="mb-3 mt-8 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Planning poker
          </h1>
          <p className="text-pretty text-muted">Choose a name your team will recognize.</p>
          <form className="mt-8" onSubmit={join} noValidate>
            <label htmlFor="name" className="mb-2 block text-sm font-bold">
              Your name
            </label>
            <div className="relative">
              <UserRound
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="name"
                name="name"
                autoComplete="nickname"
                placeholder="Enter your name"
                value={name}
                required
                maxLength={NAME_LIMIT}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'name-error' : undefined}
                onChange={(event) => {
                  setName(event.target.value)
                  setError('')
                }}
                className="h-13 w-full rounded-xl border border-slate-300 pl-11 pr-4 placeholder:text-muted aria-invalid:border-red-700"
              />
            </div>
            {error && (
              <p role="alert" id="name-error" className="mt-2 text-sm font-semibold text-red-800">
                {error}
              </p>
            )}
            <button type="submit" className="join-button mt-4">
              Join table <ArrowRight size={19} aria-hidden="true" />
            </button>
          </form>
          <p className="mt-6 flex items-center gap-2 text-xs font-medium leading-relaxed text-muted">
            <Eye size={16} className="shrink-0" aria-hidden="true" /> Votes are visible to everyone at
            the table.
          </p>
        </div>
      </div>
    </main>
  )
}
