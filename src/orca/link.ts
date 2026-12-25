import { createRequire } from 'node:module'
import { join } from 'node:path'
import { drop, put } from '../util/maps.ts'
import { codeOf } from '../util/run.ts'
import { app } from './app.ts'
import { type Connection, held, hold, settled } from './line.ts'

// orca 명령이 쓰는 연결 모듈을 이 프로세스에서 바로 쓴다. 명령을 하나 띄울 때마다 드는 시작 비용이 없다.
// 공개된 약속이 아니므로, Orca가 바뀌어 이 길이 막히면 부르는 쪽이 orca 명령으로 돌아간다.
const TIMEOUT_MS = 9_000

type Client = { call(method: string, params: unknown): Promise<{ result: unknown }>; remote?: Promise<Connection | null> | Connection | null; resolveRemote?(): Promise<Connection | null> }
type ClientClass = new (userData: undefined, timeoutMs: number, pairing: null, host: string | null) => Client

/** 다른 컴퓨터의 연결 정보는 orca 명령처럼 이 프로세스에서 바로 읽는다. 따로 띄우는 방식은 플러그인 안에서 파일 위치를 찾지 못한다. */
export const load = async (): Promise<ClientClass> => {
  const from = app(), use = createRequire(import.meta.url)
  use(join(from, 'shared', 'remote-runtime', 'host-store', 'runtime-environment-store-execution.js')).useInlineEnvironmentStoreForCli()
  return use(join(from, 'cli', 'runtime', 'client.js')).RuntimeClient
}
let module: Promise<ClientClass> | null = null
let clients: ReadonlyMap<string, Client> = new Map()
const connect = async (host: string): Promise<Client> => {
  module ??= load()
  const RuntimeClient = await module, old = clients.get(host)
  if (old) return old
  const client = new RuntimeClient(undefined, TIMEOUT_MS, null, host || null)
  clients = put(clients, host, client)
  return client
}

/** 다른 컴퓨터에는 연결 하나를 열어 두고 보낸다. 주소를 찾지 못하면 요청이 스스로 실패하게 둔다. */
const ready = async (host: string) => {
  if (held(host)) return
  const client = await connect(host).catch(() => null), connection = await Promise.resolve(client?.remote ?? client?.resolveRemote?.()).catch(() => null)
  if (connection?.endpoint) hold(app(), host, connection)
  await settled(host)
}
const send = async (method: string, params: unknown, host: string): Promise<unknown> => {
  try {
    return (await (await connect(host)).call(method, params)).result
  } catch (error) {
    clients = drop(clients, host)
    throw error
  }
}
/** 읽기 요청 하나를 보낸다. 실패하면 그 컴퓨터의 주소를 다음에 새로 찾고, 열어 둔 연결이 끊긴 것이면 새 연결로 한 번 더 보낸다. */
export const call = async (method: string, params: unknown, host = ''): Promise<unknown> => {
  if (host) await ready(host)
  const kept = held(host)
  return send(method, params, host).catch((error: unknown) => {
    if (kept && codeOf(error) === 'remote_runtime_unavailable') return send(method, params, host)
    throw error
  })
}
