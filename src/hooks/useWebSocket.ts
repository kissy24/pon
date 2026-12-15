import { useEffect, useRef, useState } from 'react'
import { readSnapshot, type Selection } from '../protocol'

type Table = {
  status: 'connecting' | 'connected' | 'reconnecting' | 'duplicate' | 'rejected'
  activeUsers: string[]
  selections: Selection[]
}

const emptyTable: Table = { status: 'connecting', activeUsers: [], selections: [] }

export function useWebSocket(username: string) {
  const [table, setTable] = useState(emptyTable)
  const connection = useRef<WebSocket | null>(null)

  useEffect(() => {
    let delay = 500
    let nameGraceUntil = 0
    let retry: number
    let timeout: number

    function connect() {
      const url = new URL('/ws', window.location.href)
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
      const socket = new WebSocket(url)
      connection.current = socket
      let activeUsers: string[] | undefined
      let selections: Selection[] | undefined

      timeout = window.setTimeout(() => socket.close(), 10_000)
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'login', data: { username } }))
      }
      socket.onmessage = ({ data }) => {
        const update = readSnapshot(data)
        if (!update) return
        if (update.type === 'active-users') activeUsers = update.data
        else selections = update.data
        // Nothing is actionable until both snapshots of this session arrive.
        if (activeUsers && selections) {
          window.clearTimeout(timeout)
          delay = 500
          setTable({ status: 'connected', activeUsers, selections })
        }
      }
      socket.onclose = ({ code }) => {
        window.clearTimeout(timeout)
        connection.current = null
        // A dropped connection can still hold the name until the server's
        // idle timeout. Never give a first-time duplicate this grace period.
        if (activeUsers && selections) nameGraceUntil = Date.now() + 75_000
        if (code === 4400 || (code === 4409 && Date.now() >= nameGraceUntil)) {
          setTable({ ...emptyTable, status: code === 4409 ? 'duplicate' : 'rejected' })
          return
        }
        setTable({ ...emptyTable, status: 'reconnecting' })
        retry = window.setTimeout(connect, delay)
        delay = Math.min(15_000, delay * 2)
      }
    }

    // Defer opening so a discarded StrictMode mount never joins the room.
    retry = window.setTimeout(connect, 0)
    return () => {
      window.clearTimeout(timeout)
      window.clearTimeout(retry)
      const socket = connection.current
      if (socket) {
        socket.onopen = socket.onmessage = socket.onclose = null
        socket.close()
        connection.current = null
      }
    }
  }, [username])

  function send(
    message: { type: 'select-number'; data: { value: number } } | { type: 'clear-selections' },
  ) {
    const socket = connection.current
    if (socket?.readyState === WebSocket.OPEN && table.status === 'connected') {
      socket.send(JSON.stringify(message))
    }
  }

  return {
    ...table,
    select: (value: number) => send({ type: 'select-number', data: { value } }),
    clear: () => send({ type: 'clear-selections' }),
  }
}
