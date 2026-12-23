import { createRequire } from 'node:module'
import { join } from 'node:path'

// 다른 컴퓨터에 요청할 때마다 암호화 연결을 새로 맺으면 CPU를 가장 많이 쓴다. 연결 하나를 열어 두고 여러 요청을 보낸다.
// Orca의 연결 모듈에 있는 「함께 쓰는 연결」 자리에 넣으므로, 이 연결이 없거나 끊기면 모듈이 원래 방식으로 보낸다.
const IDLE_MS = 20_000 // 화면을 닫으면 연결도 닫는다
const OPEN_MS = 1_000 // 여는 중이면 이만큼까지 기다린다. 요청이 몰릴 때 저마다 새로 연결하지 않게 한다
const AGAIN_MS = 30_000 // 열지 못했으면 이만큼 지난 뒤에 다시 연다. 그동안은 요청마다 새로 연결한다
const REPLY_MS = 5_000 // 잠자기에서 깨면 끊긴 줄 모르는 연결이 남는다. 이만큼 답이 없으면 버린다

/** 연결 모듈에서 쓸 부품. 하나라도 없으면 불러오다 실패하고, 연결을 유지하지 않을 뿐 나머지는 그대로 된다. */
const partsOf = (from) => {
  const use = createRequire(join(from, 'cli', 'index.js')), shared = (...path) => use(join(from, 'shared', ...path)), remote = (...path) => shared('remote-runtime', ...path)
  const surface = shared('agent-session', 'capabilities', 'structured-agent-session-surface-capabilities.js'), session = shared('agent-session', 'capabilities', 'agent-session-runtime-capabilities.js')
  const abilities = [
    ...use(join(from, 'cli', 'runtime', 'connection', 'websocket-transport.js')).CLI_CLIENT_CAPABILITIES, session.STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY, session.CLAUDE_STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    surface.STRUCTURED_AGENT_SESSION_REGISTERED_AGENTS_RUNTIME_CAPABILITY, surface.PI_STRUCTURED_DIALOGS_RUNTIME_CAPABILITY
  ]
  if (abilities.some((ability) => !ability)) throw new Error('연결 모듈이 달라졌습니다')
  const ws = use('ws')
  return {
    Socket: ws.default ?? ws, abilities: remote('remote-runtime-client-capabilities.js').remoteRuntimeClientCapabilities(abilities),
    ...remote('control', 'remote-runtime-one-link.js'), ...remote('remote-runtime-client-framing.js'), ...remote('remote-runtime-sealed-frame.js'), ...remote('remote-runtime-connect-bound.js'), ...remote('remote-runtime-memory-limits.js'),
    ...remote('requests', 'remote-runtime-request-frames.js'), ...remote('requests', 'remote-runtime-request-preparation.js'), ...remote('requests', 'remote-runtime-prepared-request-admission.js'), ...remote('requests', 'remote-runtime-request-own-socket.js')
  }
}

/** 암호화 연결을 맺고, 준비되면 요청을 보내는 함수를 돌려준다. */
const dial = (parts, connection, handshake, onEnd) => new Promise((ready, fail) => {
  const socket = new parts.Socket(connection.endpoint, parts.remoteRuntimeConnectOptions({ maxPayload: parts.REMOTE_RUNTIME_MAX_WEBSOCKET_FRAME_BYTES }))
  let stage = 'hello', waiting = new Map(), idle = null
  const end = (error) => {
    if (stage === 'ended') return
    stage = 'ended'
    clearTimeout(idle)
    for (const { reject, timer } of waiting.values()) { clearTimeout(timer); reject(error) }
    waiting = new Map()
    socket.terminate()
    onEnd()
    fail(error)
  }
  const rest = () => { clearTimeout(idle); idle = setTimeout(() => end(parts.remoteRuntimeUnavailableError()), IDLE_MS); idle.unref?.() }
  const settle = (id) => { const item = waiting.get(id); clearTimeout(item?.timer); waiting = new Map([...waiting].filter(([key]) => key !== id)); return item }
  const request = (method, params, timeoutMs, envelope, signal, options = {}) => new Promise((resolve, reject) => {
    if (stage !== 'open') throw parts.remoteRuntimeUnavailableError()
    signal?.throwIfAborted()
    const { requestId, pendingRequest } = parts.prepareRuntimeSocketRequest(connection, method, params, envelope, options.prepareRequest)
    waiting = new Map([...waiting, [requestId, { resolve, reject, timer: setTimeout(() => end(parts.remoteRuntimeUnavailableError()), Math.min(timeoutMs, REPLY_MS)) }]])
    options.beforeSend?.()
    socket.send(handshake.channel.sealText(parts.takeRemoteRuntimePreparedRequest(pendingRequest)))
    rest()
  })
  const receive = (frame) => {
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
      rest()
      return ready(request)
    }
    const reply = parts.parseRemoteRuntimeReplyText(opened.text)
    if (reply?.id) settle(reply.id)?.resolve(reply)
  }
  socket.on('open', () => socket.send(handshake.helloText()))
  socket.on('message', (data, binary) => { try { receive(parts.readSealedFrame(data, binary)) } catch (error) { end(error) } })
  socket.on('error', (error) => end(parts.remoteRuntimeUnavailableError(error?.message)))
  socket.on('close', () => end(parts.remoteRuntimeUnavailableError()))
})

let parts = null
let lines = new Map() // 컴퓨터마다 { opening } 이거나 { request }
let failed = new Map()
let made = 0
/** 열어 둔 연결이 있는지. */
export const held = (host) => !!lines.get(host)?.request
/** 여는 중이면 열리거나 실패할 때까지 잠깐 기다린다. */
export const settled = (host) => Promise.race([lines.get(host)?.opening, new Promise((done) => setTimeout(done, OPEN_MS).unref?.())])
/** 이 컴퓨터로 가는 연결을 열어 둔다. */
export const hold = (from, host, connection) => {
  if (lines.has(host) || Date.now() - (failed.get(host) ?? -AGAIN_MS) < AGAIN_MS) return
  const drop = () => { lines = new Map([...lines].filter(([key]) => key !== host)); parts?.clearRemoteRuntimeOneLink?.(host) }
  const open = async () => {
    parts ??= partsOf(from)
    const number = made += 1
    const request = await parts.withRemoteRuntimeFramingFallback(connection.hostPublicKeyB64, {
      attempt: (handshake) => dial(parts, connection, handshake, drop),
      readStatus: (handshake) => parts.sendRemoteRuntimeRequestOnOwnSocket(connection, 'status.get', undefined, 9_000, undefined, undefined, undefined, parts.abilities, undefined, undefined, handshake)
    })
    const line = { request, socketGeneration: { peek: () => number } }
    lines = new Map([...lines, [host, line]])
    parts.setRemoteRuntimeOneLink(host, connection, () => (lines.get(host) === line ? line : null))
  }
  const opening = Promise.resolve().then(open).catch((error) => { drop(); failed = new Map([...failed, [host, Date.now()]]); console.error('연결을 열어 두지 못해 요청마다 새로 연결합니다:', error?.message) })
  lines = new Map([...lines, [host, { opening }]])
}
