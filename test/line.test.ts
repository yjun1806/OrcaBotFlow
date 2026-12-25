import test from 'node:test'
import assert from 'node:assert/strict'
import { dial, type Parts } from '../src/orca/line.ts'

const LIMIT = 3 // 연결 모듈은 512개다
type Listener = (...args: unknown[]) => void

/** 연결 모듈 흉내. 요청마다 자리를 하나 잡고, 돌려받지 못한 자리가 LIMIT개면 새 요청을 거절한다. */
const fake = () => {
  const taken = new Set<string>(), sent: string[] = [], listeners = new Map<string, Listener>()
  let made = 0
  class Socket {
    on(event: string, listener: Listener) { listeners.set(event, listener) }
    send(data: unknown) { sent.push(String(data)) }
    terminate() {}
  }
  const parts = {
    Socket, abilities: null, REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES: 1, remoteRuntimeConnectOptions: () => ({}),
    remoteRuntimeUnavailableError: (message = '끊김') => new Error(message), invalidRemoteRuntimeResponseError: (message: string) => new Error(message),
    acceptSealedReady: () => null, remoteRuntimeReadyError: () => null, readSealedFrame: (data: unknown) => data,
    openSealedText: (_handshake: unknown, text: string) => ({ kind: 'text', text }), parseRemoteRuntimeReplyText: (text: string) => { if (text === '아직') return { _keepalive: true }; const [id, ok, result] = text.split(' '); return { id, ...(ok && { ok: ok === 'ok', result }) } },
    prepareRuntimeSocketRequest: () => {
      if (taken.size >= LIMIT) throw new Error('자리가 없습니다')
      const requestId = `요청${made += 1}`
      taken.add(requestId)
      return { requestId, pendingRequest: requestId }
    },
    takeRemoteRuntimePreparedRequest: (id: string) => id, releaseRemoteRuntimePreparedRequest: (id: string) => { taken.delete(id) }
  } as unknown as Parts
  const handshake = { helloText: () => '인사', sealAuth: () => '인증', classifyAuthReply: () => ({ kind: 'authenticated' }), channel: { sealText: (text: string) => text } }
  const emit = (event: string, ...args: unknown[]) => listeners.get(event)?.(...args)
  const open = async () => {
    const opening = dial(parts, { endpoint: '', hostPublicKeyB64: '', credential: null }, handshake, () => {})
    emit('open'); emit('message', '준비'); await Promise.resolve(); emit('message', '인증됨')
    return opening
  }
  return { taken, sent, emit, open }
}

test('답을 받은 요청은 자리를 돌려주어, 연결 하나로 제한보다 많이 물을 수 있다', async () => {
  const { taken, sent, emit, open } = fake(), { request } = await open()
  for (let i = 0; i < LIMIT * 4; i += 1) {
    const asked = request('읽기', null, 1_000, null), id = sent.at(-1)
    emit('message', id)
    assert.deepEqual(await asked, { id })
  }
  assert.equal(taken.size, 0)
  emit('close')
})
test('연결이 끊기면 기다리던 요청의 자리를 모두 돌려준다', async () => {
  const { taken, emit, open } = fake(), { request } = await open(), asked = [1, 2, 3].map(() => request('읽기', null, 1_000, null))
  assert.equal(taken.size, 3)
  emit('close')
  assert.deepEqual((await Promise.allSettled(asked)).map((item) => item.status), ['rejected', 'rejected', 'rejected'])
  assert.equal(taken.size, 0)
})
test('보내지 못한 요청은 자리를 돌려주고, 연결은 그대로 쓴다', async () => {
  const { taken, sent, emit, open } = fake(), { request } = await open()
  await assert.rejects(request('읽기', null, 20, null, undefined, { beforeSend: () => { throw new Error('바뀜') } }), { message: '바뀜' })
  assert.equal(taken.size, 0)
  await new Promise((done) => setTimeout(done, 40))
  const asked = request('읽기', null, 1_000, null)
  emit('message', sent.at(-1))
  await asked
  emit('close')
})
test('소식은 한 번 물어 여러 번 받고, 더 오지 않으면 한 번만 알린다', async () => {
  const { taken, sent, emit, open } = fake(), { request, listen } = await open(), news: unknown[] = []
  let ended = 0
  listen('소식', { on: (item) => { news.push(item) }, off: () => { ended += 1 } })
  const id = sent.at(-1)
  assert.equal(taken.size, 0, '끝나지 않는 요청이 자리를 쥐고 있지 않는다')
  emit('message', `${id} ok 하나`)
  const asked = request('읽기', null, 1_000, null)
  emit('message', sent.at(-1))
  await asked
  emit('message', `${id} ok 둘`)
  assert.deepEqual([news, ended], [['하나', '둘'], 0])
  emit('message', `${id} no`); emit('message', `${id} ok 셋`); emit('close')
  assert.deepEqual([news, ended], [['하나', '둘'], 1])
})
test('연결이 끊기면 소식을 받던 쪽에 알리고, 끊긴 연결로는 받기 시작하지 않는다', async () => {
  const { emit, open } = fake(), { listen } = await open()
  let ended = 0
  const listener = { on: () => {}, off: () => { ended += 1 } }
  listen('소식', listener); emit('close')
  assert.equal(ended, 1)
  listen('소식', listener)
  assert.equal(ended, 2)
})
test('늦은 요청은 그것만 실패하고, 다른 요청과 연결은 그대로다', async () => {
  const { taken, sent, emit, open } = fake(), { request } = await open()
  const slow = request('느린 읽기', null, 30, null), quick = request('읽기', null, 1_000, null), id = sent.at(-1)
  await assert.rejects(slow)
  emit('message', id)
  assert.deepEqual([await quick, taken.size], [{ id }, 0])
  emit('close')
})
test('상대가 아직 하는 중이라고 알리면 더 기다리고, 아무것도 오지 않으면 연결을 버린다', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const { sent, emit, open } = fake(), { request } = await open(), slow = request('느린 읽기', null, 9_000, null), id = sent.at(-1)
  for (let i = 0; i < 8; i += 1) { t.mock.timers.tick(2_000); emit('message', '아직') }
  emit('message', id)
  assert.deepEqual(await slow, { id })
  const lost = assert.rejects(request('읽기', null, 9_000, null))
  t.mock.timers.tick(5_000)
  await lost
  await assert.rejects(request('읽기', null, 9_000, null))
})
