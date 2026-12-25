// 플러그인이 쓰는 Orca의 내부 모듈이 그 버전에 모두 있는지 불러 본다. 공개된 약속이 아니라서, 빠지면 출시 전에 알아야 한다.
// ORCA_APP_RESOURCES_PATH에 Orca의 resources 폴더를 적는다. Orca를 켜거나 연결하지 않는다.
import { app, CLI } from '../src/orca/app.ts'
import { partsOf } from '../src/orca/line.ts'
import { load } from '../src/orca/link.ts'

const from = app(), Client = await load(), parts = partsOf(from)
const missing = [typeof Client !== 'function' && 'RuntimeClient', typeof parts.Socket !== 'function' && 'ws', !parts.abilities && 'abilities', !CLI.includes('orca') && 'orca command'].filter(Boolean)
if (missing.length) throw new Error(`Orca no longer has: ${missing.join(', ')}`)
console.log(`Found the Orca modules Bot Flow uses, and the command ${CLI.split(/[\\/]/).at(-1)}`)
process.exit(0)
