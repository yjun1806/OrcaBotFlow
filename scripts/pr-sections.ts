// PR 설명의 항목이 채워졌는지 본다. 내용이 맞는지는 사람이 읽고 판단한다.

/** 채워야 하는 항목. bare는 이유 없이 「N/A」나 「None」만 적어도 되는 곳이다. */
const SECTIONS = [
  { name: 'ELI5' }, { name: 'Problem' }, { name: 'What changed' }, { name: 'Why this way' }, { name: 'Linked issue', bare: true }, { name: 'Visual proof' },
  { name: 'Testing' }, { name: 'Privacy and access' }, { name: 'Performance' }, { name: 'Risk' }, { name: 'AI disclosure', bare: true }
] as const

/** 주석을 지우고, 코드 상자 안의 #이 제목으로 읽히지 않게 한다. */
const visible = (body: string) => body.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/^(`{3,}|~{3,})[\s\S]*?(?:^\1|$(?![\s\S]))/gm, (block) => block.replace(/^#/gm, ' #'))
const TICK = /^[-*] \[[ xX]\]/ // 네모 칸은 설명이 아니다
const LEFT = /^(?:fixes #|none, because|\*\*level:\*\*)$/i // 템플릿에 처음부터 적혀 있던 말
const BARE = /^(?:n\/a|none|no|nothing|tbd|todo|-+)$/i
const linesIn = (text: string) => text.split('\n').map((line) => line.trim()).filter((line) => line && !TICK.test(line)).map((line) => line.replace(/^[-*]\s+/, '').replace(/[\s.…:]+$/, ''))

/** 비어 있거나 처음 그대로인 항목의 이름. */
export const unanswered = (body: string): string[] => {
  const [, ...parts] = visible(body).split(/^##[ \t]+(.+?)[ \t#]*$/m)
  const answers = new Map(parts.flatMap((part, i) => (i % 2 ? [] : [[part.toLowerCase(), linesIn(parts[i + 1] ?? '')] as const])))
  return SECTIONS.filter((section) => !(answers.get(section.name.toLowerCase()) ?? []).some((line) => !LEFT.test(line) && ('bare' in section || !BARE.test(line)))).map(({ name }) => name)
}

if (import.meta.main) {
  const missing = unanswered(process.env.PR_BODY ?? '')
  for (const name of missing) console.error(`::error::The "${name}" section of the PR description needs an answer. If it does not apply, say why.`)
  if (missing.length) console.error('Fill these in by editing the description. The check then runs again. See .github/pull_request_template.md for what each one asks.')
  else console.log('Every section has an answer.')
  process.exitCode = missing.length ? 1 : 0
}
