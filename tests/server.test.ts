import { afterEach, beforeEach, expect, test } from 'bun:test'
import { startPokerServer } from '../server'

const origin = 'http://localhost:5173'
let server: ReturnType<typeof startPokerServer>
let peers: WebSocket[]

beforeEach(() => {
  server = startPokerServer({ port: 0 })
  peers = []
})

afterEach(async () => {
  for (const peer of peers) {
    if (peer.readyState < WebSocket.CLOSING) peer.close()
  }
  await server.stop(true)
})

async function connect() {
  const url = new URL('/ws', server.url)
  url.protocol = 'ws:'
  // Bun can set the Origin header here; browsers set it themselves.
  const socket = new WebSocket(url, { headers: { Origin: origin } })
  peers.push(socket)
  const closed = new Promise<number>((resolve) => {
    socket.addEventListener('close', (event) => resolve(event.code), { once: true })
  })

  const messages: unknown[] = []
  socket.addEventListener('message', (event) => {
    messages.push(JSON.parse(event.data))
  })
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve(), { once: true })
    socket.addEventListener('error', () => reject(new Error('Socket did not open')), { once: true })
    socket.addEventListener('close', () => reject(new Error('Socket closed before opening')), {
      once: true,
    })
  })

  let offset = 0
  return {
    closed,
    send: (message: unknown) => socket.send(JSON.stringify(message)),
    sendText: (text: string) => socket.send(text),
    leave: () => socket.close(1000, 'Leaving'),
    async next(count: number) {
      const deadline = performance.now() + 1_500
      while (messages.length < offset + count && performance.now() < deadline) {
        if (socket.readyState === WebSocket.CLOSED) break
        await Bun.sleep(5)
      }
      const batch = messages.slice(offset, offset + count)
      expect(batch).toHaveLength(count)
      offset += count
      return batch
    },
  }
}

type Client = Awaited<ReturnType<typeof connect>>

const users = (...names: string[]) => ({ type: 'active-users', data: names })
const points = (...data: { username: string; value: number }[]) => ({ type: 'update-selections', data })
const vote = (username: string, value: number) => ({ username, value })

function join(client: Client, username: string) {
  client.send({ type: 'login', data: { username } })
}

test('keeps late joiners current and synchronizes selection, replacement, clear, and disconnect', async () => {
  const alice = await connect()
  const bob = await connect()
  join(alice, ' Alice ')
  expect(await alice.next(2)).toEqual([users('Alice'), points()])
  alice.send({ type: 'select-number', data: { value: 5 } })
  expect(await alice.next(1)).toEqual([points(vote('Alice', 5))])

  join(bob, 'Bob')
  const joined = [users('Alice', 'Bob'), points(vote('Alice', 5))]
  expect(await bob.next(2)).toEqual(joined) // No updates before logging in.
  expect(await alice.next(2)).toEqual(joined)

  bob.send({ type: 'select-number', data: { value: 13 } })
  const voted = points(vote('Alice', 5), vote('Bob', 13))
  expect(await bob.next(1)).toEqual([voted])
  expect(await alice.next(1)).toEqual([voted])

  // Legacy clients supplied a name in addition to the point. Membership owns attribution.
  bob.send({ type: 'select-number', data: { username: 'Alice', value: 8 } })
  const replaced = points(vote('Alice', 5), vote('Bob', 8))
  expect(await bob.next(1)).toEqual([replaced])
  expect(await alice.next(1)).toEqual([replaced])

  bob.send({ type: 'clear-selections' })
  expect(await bob.next(1)).toEqual([points()])
  expect(await alice.next(1)).toEqual([points()])

  bob.send({ type: 'select-number', data: { value: 3 } })
  expect(await alice.next(1)).toEqual([points(vote('Bob', 3))])
  bob.leave()
  expect(await bob.closed).toBe(1000)
  expect(await alice.next(2)).toEqual([users('Alice'), points()])

  const replacement = await connect()
  join(replacement, 'Bob')
  expect(await replacement.next(2)).toEqual([users('Alice', 'Bob'), points()])
})

test("a duplicate name is rejected without clearing the current participant's estimate", async () => {
  const participant = await connect()
  join(participant, 'Alex')
  await participant.next(2)
  participant.send({ type: 'select-number', data: { value: 5 } })
  await participant.next(1)

  const duplicate = await connect()
  join(duplicate, ' Alex ')
  expect(await duplicate.closed).toBe(4409)

  const other = await connect()
  join(other, 'Taylor')
  expect(await other.next(2)).toEqual([users('Alex', 'Taylor'), points(vote('Alex', 5))])
})

test('invalid JSON and out-of-deck estimates are rejected without interrupting the room', async () => {
  const first = await connect()
  join(first, 'First')
  await first.next(2)
  const malformed = await connect()
  malformed.sendText('{')
  expect(await malformed.closed).toBe(4400)

  const invalid = await connect()
  join(invalid, 'Second')
  await invalid.next(2)
  await first.next(2)
  invalid.send({ type: 'select-number', data: { value: 4 } })
  expect(await invalid.closed).toBe(4400)
  expect(await first.next(2)).toEqual([users('First'), points()])
  first.send({ type: 'select-number', data: { value: 8 } })
  expect(await first.next(1)).toEqual([points(vote('First', 8))])
})

test('the upgrade boundary requires the configured exact Origin and /ws path', async () => {
  const originThatIsNotAllowed = 'https://example.test'
  const wsHeaders = {
    Upgrade: 'websocket',
    Connection: 'Upgrade',
    'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
    'Sec-WebSocket-Version': '13',
  }
  const request = (path: string, headers: Record<string, string>) =>
    fetch(new URL(path, server.url), { headers })
  expect((await request('/ws', wsHeaders)).status).toBe(403)
  expect((await request('/ws', { ...wsHeaders, Origin: originThatIsNotAllowed })).status).toBe(403)
  expect((await request('/ws', { Origin: origin })).status).toBe(426)
  expect((await request('/other', { ...wsHeaders, Origin: origin })).status).toBe(404)
})
