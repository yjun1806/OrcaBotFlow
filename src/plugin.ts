// Orca가 작업자에게 주는 것 가운데 이 플러그인이 쓰는 부분. 전체 정의는 `orca plugin types`가 만든다.
export type Dispose = { dispose(): void }
export type Host = { call(method: string, params?: unknown): Promise<unknown> }
export type Orca = {
  panels: { handle(name: string, handler: (input: unknown) => unknown): Dispose }
  commands: { register(id: string, handler: () => unknown): Dispose }
  storage: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<unknown>; onDidChange(listener: (change: { key: string }) => void): Dispose }
  host: Host
}
