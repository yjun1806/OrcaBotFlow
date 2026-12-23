import { realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { CLI } from './cli.js'
import { held, hold, settled } from './line.js'

// orca 명령이 쓰는 연결 모듈을 이 프로세스에서 바로 쓴다. 명령을 하나 띄울 때마다 드는 시작 비용이 없다.
// 공개된 약속이 아니므로, Orca가 바뀌어 이 길이 막히면 부르는 쪽이 orca 명령으로 돌아간다.
const TIMEOUT_MS = 9_000

/** 설치된 Orca의 프로그램 폴더. */
export const app = async () => join(dirname(await realpath(CLI)), '..', 'app.asar.unpacked', 'out')
/** 다른 컴퓨터의 연결 정보는 orca 명령처럼 이 프로세스에서 바로 읽는다. 따로 띄우는 방식은 플러그인 안에서 파일 위치를 찾지 못한다. */
const load = async () => {
  const from = await app(), use = createRequire(import.meta.url)
  use(join(from, 'shared', 'remote-runtime', 'host-store', 'runtime-environment-store-execution.js')).useInlineEnvironmentStoreForCli()
  return use(join(from, 'cli', 'runtime', 'client.js')).RuntimeClient
}
let module = null
let clients = new Map()
const connect = async (host) => {
  module ??= load()
  const RuntimeClient = await module
  if (!clients.has(host)) clients = new Map([...clients, [host, new RuntimeClient(undefined, TIMEOUT_MS, null, host || null)]])
  return clients.get(host)
}

/** 다른 컴퓨터에는 연결 하나를 열어 두고 보낸다. 주소를 찾지 못하면 요청이 스스로 실패하게 둔다. */
const ready = async (host) => {
  if (held(host)) return
  const client = await connect(host).catch(() => null), connection = await Promise.resolve(client?.remote ?? client?.resolveRemote?.()).catch(() => null)
  if (connection?.endpoint) hold(await app(), host, connection)
  await settled(host)
}
const send = async (method, params, host) => {
  try {
    return (await (await connect(host)).call(method, params)).result
  } catch (error) {
    clients = new Map([...clients].filter(([key]) => key !== host))
    throw error
  }
}
/** 읽기 요청 하나를 보낸다. 실패하면 그 컴퓨터의 주소를 다음에 새로 찾고, 열어 둔 연결이 끊긴 것이면 새 연결로 한 번 더 보낸다. */
export const call = async (method, params, host = '') => {
  if (host) await ready(host)
  const kept = held(host)
  return send(method, params, host).catch((error) => {
    if (kept && error?.code === 'remote_runtime_unavailable') return send(method, params, host)
    throw error
  })
}
