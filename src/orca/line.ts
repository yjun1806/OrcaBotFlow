import { createRequire } from 'node:module'
import { join } from 'node:path'
import { drop as forget, put } from '../util/maps.ts'
import { messageOf } from '../util/run.ts'

// 다른 컴퓨터에 요청할 때마다 암호화 연결을 새로 맺으면 CPU를 가장 많이 쓴다. 연결 하나를 열어 두고 여러 요청을 보낸다.
// Orca의 연결 모듈에 있는 「함께 쓰는 연결」 자리에 넣으므로, 이 연결이 없거나 끊기면 모듈이 원래 방식으로 보낸다.
const IDLE_MS = 20_000 // 화면을 닫으면 연결도 닫는다
const OPEN_MS = 1_000 // 여는 중이면 이만큼까지 기다린다. 요청이 몰릴 때 저마다 새로 연결하지 않게 한다
const AGAIN_MS = 30_000 // 열지 못했으면 이만큼 지난 뒤에 다시 연다. 그동안은 요청마다 새로 연결한다
const GREET_MS = 8_000 // 연결은 받았는데 인사에 답하지 않는 컴퓨터가 있다. 이만큼 기다리고 버린다
const REPLY_MS = 5_000 // 잠자기에서 깨면 끊긴 줄 모르는 연결이 남는다. 답을 기다리는데 이만큼 아무것도 오지 않으면 버린다
const LONG_MS = 45_000 // 상대가 아직 하는 중이라고 알리면 이만큼까지 더 기다린다

/** 연결에 쓰는 주소와 열쇠. 연결 모듈에 그대로 넘기기만 하고, 읽거나 적지 않는다. */
export type Connection = { endpoint: string; hostPublicKeyB64: string; credential: unknown }
type Reply = { id?: string; ok?: boolean; result?: unknown; _keepalive?: unknown }
type Send = (method: string, params: unknown, timeoutMs: number, envelope: unknown, signal?: AbortSignal, options?: { prepareRequest?: unknown; beforeSend?: () => void }) => Promise<Reply>
type Socket = { send(data: unknown): void; terminate(): void; on(event: string, listener: (...args: never[]) => void): void }
type Handshake = { helloText(): string; sealAuth(credential: unknown, options: { clientCapabilities: unknown }): unknown; classifyAuthReply(text: string): { kind: string }; channel: { sealText(text: string): unknown } }
type Opened = { kind: 'failed'; message: string } | { kind: 'text'; text: string }
type Shared = { request: Send; socketGeneration: { peek(): number } }
/** 답이 여러 번 오는 요청. 새 소식마다 on을, 더 오지 않게 되면 off를 한 번 부른다. */
type Listener = { on: (news: unknown) => void; off: () => void }
type Listen = (method: string, listener: Listener) => void
type Open = { request: Send; listen: Listen; rest: () => void }
export type Parts = {
  Socket: new (endpoint: string, options: unknown) => Socket
  abilities: unknown
  REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES: number
  remoteRuntimeConnectOptions(options: { maxPayload: number }): unknown
  remoteRuntimeUnavailableError(message?: string): Error
  remoteRuntimeTimeoutError?(): Error
  invalidRemoteRuntimeResponseError(message: string): Error
  remoteRuntimeReadyError(ready: unknown, context: { pairingStage: string }): Error | null
  acceptSealedReady(handshake: Handshake, frame: unknown): unknown
  openSealedText(handshake: Handshake, frame: unknown): Opened
  readSealedFrame(data: unknown, binary: boolean): unknown
  parseRemoteRuntimeReplyText(text: string): Reply | null
  prepareRuntimeSocketRequest(connection: Connection, method: string, params: unknown, envelope: unknown, prepare: unknown): { requestId: string; pendingRequest: unknown }
  takeRemoteRuntimePreparedRequest(pending: unknown): string
  releaseRemoteRuntimePreparedRequest(pending: unknown): void
  withRemoteRuntimeFramingFallback<T>(key: string, ways: { attempt(handshake: Handshake): Promise<T>; readStatus(handshake: Handshake): unknown }): Promise<T>
  sendRemoteRuntimeRequestOnOwnSocket(...args: unknown[]): unknown
  setRemoteRuntimeOneLink(host: string, connection: Connection, find: () => Shared | null): void
  clearRemoteRuntimeOneLink?(host: string): void
}

/** 연결 모듈에서 쓸 부품. 하나라도 없으면 불러오다 실패하고, 연결을 유지하지 않을 뿐 나머지는 그대로 된다. */
export const partsOf = (from: string): Parts => {
  const use = createRequire(join(from, 'cli', 'index.js')), shared = (...path: string[]) => use(join(from, 'shared', ...path)), remote = (...path: string[]) => shared('remote-runtime', ...path)
  const surface = shared('agent-session', 'capabilities', 'structured-agent-session-surface-capabilities.js'), session = shared('agent-session', 'capabilities', 'agent-session-runtime-capabilities.js')
  const abilities = [
    ...use(join(from, 'cli', 'runtime', 'connection', 'websocket-transport.js')).CLI_CLIENT_CAPABILITIES, session.STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY, session.CLAUDE_STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    surface.STRUCTURED_AGENT_SESSION_REGISTERED_AGENTS_RUNTIME_CAPABILITY, surface.PI_STRUCTURED_DIALOGS_RUNTIME_CAPABILITY
  ]
  if (abilities.some((ability) => !ability)) throw new Error('연결 모듈이 달라졌습니다')
  const ws = use('ws'), admission = remote('requests', 'remote-runtime-prepared-request-admission.js')
  if (typeof admission.releaseRemoteRuntimePreparedRequest !== 'function') throw new Error('연결 모듈이 달라졌습니다') // 자리를 돌려주지 못하면 곧 모든 요청이 막힌다
  return {
    Socket: ws.default ?? ws, abilities: remote('remote-runtime-client-capabilities.js').remoteRuntimeClientCapabilities(abilities),
    ...remote('control', 'remote-runtime-one-link.js'), ...remote('remote-runtime-client-framing.js'), ...remote('remote-runtime-sealed-frame.js'), ...remote('remote-runtime-connect-bound.js'), ...remote('remote-runtime-memory-limits.js'),
    ...remote('requests', 'remote-runtime-request-frames.js'), ...remote('requests', 'remote-runtime-request-preparation.js'), ...admission, ...remote('requests', 'remote-runtime-request-own-socket.js')
  }
}

/** free는 요청이 차지한 자리를 돌려준다. 연결 모듈은 한 프로세스에서 답을 기다리는 요청을 512개까지만 받으므로, 끝난 요청이 자리를 쥐고 있으면 그 뒤로는 모두 거절된다. */
type Waiting = { at: number; resolve: (reply: Reply) => void; reject: (error: Error) => void; free: () => void; timer: NodeJS.Timeout }
/** 암호화 연결을 맺고, 준비되면 요청을 보내는 함수를 돌려준다. */
export const dial = (parts: Parts, connection: Connection, handshake: Handshake, onEnd: () => void) => new Promise<Open>((ready, fail) => {
  const socket = new parts.Socket(connection.endpoint, parts.remoteRuntimeConnectOptions({ maxPayload: parts.REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES }))
  let stage: 'hello' | 'auth' | 'open' | 'ended' = 'hello', waiting: ReadonlyMap<string, Waiting> = new Map(), listeners: ReadonlyMap<string, Listener> = new Map(), idle: NodeJS.Timeout | undefined, silence: NodeJS.Timeout | undefined
  let last = 0, working = 0 // 무엇이든 마지막으로 받은 때와, 상대가 아직 하는 중이라고 마지막으로 알린 때
  const end = (error: Error) => {
    if (stage === 'ended') return
    stage = 'ended'
    clearTimeout(idle)
    clearTimeout(silence)
    clearTimeout(greeting)
    for (const { reject, free, timer } of waiting.values()) { clearTimeout(timer); free(); reject(error) }
    waiting = new Map()
    for (const { off } of listeners.values()) off()
    listeners = new Map()
    socket.terminate()
    onEnd()
    fail(error)
  }
  const greeting = setTimeout(() => end(parts.remoteRuntimeUnavailableError('인사에 답이 없습니다')), GREET_MS)
  const rest = () => { clearTimeout(idle); idle = setTimeout(() => end(parts.remoteRuntimeUnavailableError()), IDLE_MS); idle.unref() }
  const alive = () => { last = Date.now() }
  /** 느린 요청 하나 때문에 함께 나간 요청까지 끊지 않도록, 요청이 아니라 연결이 조용한지를 본다. */
  const watch = () => {
    clearTimeout(silence)
    const left = last + REPLY_MS - Date.now()
    if (!waiting.size || stage === 'ended') return
    if (left <= 0) return end(parts.remoteRuntimeUnavailableError())
    silence = setTimeout(watch, left)
  }
  const settle = (id: string) => { const item = waiting.get(id); clearTimeout(item?.timer); item?.free(); waiting = forget(waiting, id); return item }
  const late = (id: string, timeoutMs: number) => {
    const item = waiting.get(id), left = item ? Math.min(working, item.at + LONG_MS) + timeoutMs - Date.now() : 0
    if (item && left > 0) waiting = put(waiting, id, { ...item, timer: setTimeout(late, left, id, timeoutMs) })
    else settle(id)?.reject(parts.remoteRuntimeTimeoutError?.() ?? parts.remoteRuntimeUnavailableError())
  }
  const request: Send = (method, params, timeoutMs, envelope, signal, options = {}) => new Promise((resolve, reject) => {
    if (stage !== 'open') throw parts.remoteRuntimeUnavailableError()
    signal?.throwIfAborted()
    const { requestId, pendingRequest } = parts.prepareRuntimeSocketRequest(connection, method, params, envelope, options.prepareRequest)
    const first = !waiting.size
    waiting = put(waiting, requestId, { at: Date.now(), resolve, reject, free: () => parts.releaseRemoteRuntimePreparedRequest(pendingRequest), timer: setTimeout(late, timeoutMs, requestId, timeoutMs) })
    if (first) { alive(); watch() }
    try {
      options.beforeSend?.()
      socket.send(handshake.channel.sealText(parts.takeRemoteRuntimePreparedRequest(pendingRequest)))
    } catch (error) {
      settle(requestId) // 보내지 못한 요청의 답을 기다리다 멀쩡한 연결까지 끊지 않게 한다
      throw error
    }
    rest()
  })
  const listen: Listen = (method, listener) => {
    if (stage !== 'open') return listener.off()
    const { requestId, pendingRequest } = parts.prepareRuntimeSocketRequest(connection, method, undefined, undefined, undefined)
    listeners = put(listeners, requestId, listener)
    try {
      socket.send(handshake.channel.sealText(parts.takeRemoteRuntimePreparedRequest(pendingRequest)))
    } catch (error) {
      listeners = forget(listeners, requestId)
      throw error
    } finally {
      parts.releaseRemoteRuntimePreparedRequest(pendingRequest) // 끝나지 않는 요청이 자리를 계속 쥐고 있지 않게 한다
    }
  }
  const hear = (listener: Listener, { id = '', ok, result }: Reply) => {
    if (ok !== false) return listener.on(result)
    listeners = forget(listeners, id)
    listener.off()
  }
  const receive = (frame: unknown): void => {
    if (stage === 'hello') {
      const refused = parts.remoteRuntimeReadyError(parts.acceptSealedReady(handshake, frame), { pairingStage: 'host-identity' })
      if (refused) return end(refused)
      stage = 'auth'
      return void Promise.resolve(handshake.sealAuth(connection.credential, { clientCapabilities: parts.abilities })).then((sealed) => socket.send(sealed)).catch(end)
    }
    const opened = parts.openSealedText(handshake, frame)
    if (opened.kind === 'failed') return end(parts.invalidRemoteRuntimeResponseError(opened.message))
    if (stage === 'auth') {
      if (handshake.classifyAuthReply(opened.text).kind !== 'authenticated') return end(parts.invalidRemoteRuntimeResponseError('인증되지 않았습니다'))
      stage = 'open'
      clearTimeout(greeting)
      rest()
      return ready({ request, listen, rest })
    }
    const reply = parts.parseRemoteRuntimeReplyText(opened.text)
    if (reply?._keepalive === true) return void (working = Date.now())
    const listener = reply?.id ? listeners.get(reply.id) : undefined
    if (reply && listener) hear(listener, reply)
    else if (reply?.id) settle(reply.id)?.resolve(reply)
  }
  socket.on('open', () => socket.send(handshake.helloText()))
  socket.on('upgrade', ({ socket: wire }: { socket?: { on(event: 'data', listener: () => void): void } }) => wire?.on('data', alive)) // 큰 답은 다 받은 뒤에야 message로 온다. 그동안 조금씩 오는 것도 살아 있는 것이다
  socket.on('message', (data: unknown, binary: boolean) => { alive(); try { receive(parts.readSealedFrame(data, binary)) } catch (error) { end(error instanceof Error ? error : new Error(messageOf(error))) } })
  socket.on('error', (error: Error) => end(parts.remoteRuntimeUnavailableError(error.message)))
  socket.on('close', () => end(parts.remoteRuntimeUnavailableError()))
})

type Line = { opening: Promise<void>; request?: undefined } | (Shared & Pick<Open, 'listen' | 'rest'> & { opening?: undefined })
let parts: Parts | null = null
let lines: ReadonlyMap<string, Line> = new Map()
let failed: ReadonlyMap<string, number> = new Map()
let made = 0
/** 열어 둔 연결이 있는지. */
export const held = (host: string): boolean => !!lines.get(host)?.request
/** 열어 둔 연결로 소식을 받기 시작한다. 연결이 없으면 하지 않는다. */
export const subscribe = (host: string, method: string, listener: Listener): boolean => {
  const line = lines.get(host)
  if (!line?.request) return false
  line.listen(method, listener)
  return true
}
/** 화면이 아직 보고 있으니 연결을 더 열어 둔다. */
export const stay = (host: string): void => { const line = lines.get(host); if (line?.request) line.rest() }
/** 여는 중이면 열리거나 실패할 때까지 잠깐 기다린다. */
export const settled = (host: string): Promise<void> => Promise.race([lines.get(host)?.opening, new Promise<void>((done) => { setTimeout(done, OPEN_MS).unref() })])
/** 이 컴퓨터로 가는 연결을 열어 둔다. */
export const hold = (from: string, host: string, connection: Connection): void => {
  if (lines.has(host) || Date.now() - (failed.get(host) ?? 0) < AGAIN_MS) return
  const drop = () => { lines = forget(lines, host); parts?.clearRemoteRuntimeOneLink?.(host) }
  const open = async () => {
    const kit = parts ??= partsOf(from)
    const number = made += 1
    const { request, listen, rest } = await kit.withRemoteRuntimeFramingFallback(connection.hostPublicKeyB64, {
      attempt: (handshake) => dial(kit, connection, handshake, drop),
      readStatus: (handshake) => kit.sendRemoteRuntimeRequestOnOwnSocket(connection, 'status.get', undefined, 9_000, undefined, undefined, undefined, kit.abilities, undefined, undefined, handshake)
    })
    const line = { request, listen, rest, socketGeneration: { peek: () => number } }
    lines = put(lines, host, line)
    kit.setRemoteRuntimeOneLink(host, connection, () => (lines.get(host) === line ? line : null))
  }
  const opening = Promise.resolve().then(open).catch((error: unknown) => { drop(); failed = put(failed, host, Date.now()); console.error('연결을 열어 두지 못해 요청마다 새로 연결합니다:', messageOf(error)) })
  lines = put(lines, host, { opening })
}
