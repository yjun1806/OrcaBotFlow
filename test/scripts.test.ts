import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unanswered } from '../scripts/pr-sections.ts'
import { nextOf } from '../scripts/version.ts'

const template = readFileSync(new URL('../.github/pull_request_template.md', import.meta.url), 'utf8')
const ALL = ['ELI5', 'Problem', 'What changed', 'Why this way', 'Linked issue', 'Visual proof', 'Testing', 'Privacy and access', 'Performance', 'Risk', 'AI disclosure']
const filled = (change: Record<string, string> = {}) => ALL.map((name) => `## ${name}\n\n${change[name] ?? 'Something a reviewer can read.'}\n`).join('\n')

test('손대지 않은 템플릿은 모든 항목이 비어 있는 것으로 본다', () => {
  assert.deepEqual(unanswered(template), ALL)
  assert.deepEqual(unanswered(template.replaceAll('- [ ]', '- [x]')), ALL, '네모 칸만 채운 것은 설명이 아니다')
  assert.deepEqual(unanswered(template.replaceAll('\n', '\r\n')), ALL, 'GitHub는 줄 끝을 CRLF로 보낸다')
  assert.deepEqual(unanswered(''), ALL)
})
test('템플릿의 안내를 남겨 둔 채 답만 적어도 된다', () => {
  const answered = ALL.reduce((text, name) => text.replace(new RegExp(`(## ${name}\n)`), '$1\nAn answer.\n'), template)
  assert.deepEqual(unanswered(answered), [])
  assert.deepEqual(unanswered(template.replace('None, because', 'None, because it only changes a label.')).includes('Privacy and access'), false)
})
test('이유 없는 N/A는 이슈와 AI 항목에서만 받는다', () => {
  assert.deepEqual(unanswered(filled({ 'Linked issue': 'N/A', 'AI disclosure': 'None.' })), [])
  assert.deepEqual(unanswered(filled({ 'Visual proof': 'N/A', Performance: 'None, because...', Risk: '**Level:**', Testing: '- [x] I ran it' })), ['Visual proof', 'Testing', 'Performance', 'Risk'])
  assert.deepEqual(unanswered(filled({ 'Visual proof': 'N/A: only the release script changes', Risk: '**Level:** Low' })), [])
})
test('주석과 코드 상자 안의 제목은 항목으로 보지 않는다', () => {
  assert.deepEqual(unanswered(filled({ Testing: '```sh\n## Risk\nbun run test\n```' })), [])
  assert.deepEqual(unanswered(filled({ Problem: '<!-- ## Problem\nhidden -->' })), ['Problem'])
  assert.deepEqual(unanswered(filled({ Problem: '<!-- 닫지 않은 주석' })), ALL.slice(1))
})
test('버전은 끝자리를 1 올리고, 큰 기능을 더할 때만 가운뎃자리를 올린다', () => {
  assert.deepEqual([nextOf('0.0.9'), nextOf('0.1.0')], ['0.0.10', '0.1.1'])
  assert.deepEqual([nextOf('0.0.22', 'minor'), nextOf('0.1.4', 'minor')], ['0.1.0', '0.2.0'])
  for (const wrong of ['1.0', '0.0.9-beta', '']) assert.throws(() => nextOf(wrong))
})
