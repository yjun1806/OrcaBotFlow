// worker.mjs와 index.html을 만든다. 화면은 스크립트와 모양까지 한 파일에 담아, 파일을 따로 내주지 않는 환경에서도 열린다.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url), at = (path: string) => new URL(path, root)
const bun = (...args: string[]) => execFileSync('bun', ['build', ...args], { cwd: root, encoding: 'utf8', maxBuffer: 32 << 20 })
const page = readFileSync(at('panel/index.html'), 'utf8')

/** 태그 하나를 내용으로 바꾼다. 태그가 없으면 반쪽짜리 화면이 나가지 않게 멈춘다. */
const inline = (html: string, tag: RegExp, content: (path: string) => string) => {
  if (!tag.test(html)) throw new Error(`panel/index.html에 ${tag}가 없습니다`)
  return html.replace(new RegExp(tag, 'g'), (_, path: string) => content(path))
}
const styled = inline(page, /<link rel="stylesheet" href="\.\/([\w.-]+)"\s*\/?>/, (path) => `<style>${bun(`panel/${path}`, '--minify').trim()}</style>`)
const whole = inline(styled, /<script type="module" src="\.\/([\w.-]+)"><\/script>/, (path) => `<script type="module">${bun(`panel/${path}`, '--target=browser', '--format=esm', '--minify').trim().replaceAll('</script', '<\\/script')}</script>`)

// 위에서 찾지 못한 모양의 태그가 남으면 그 파일이 빠진 채로 나간다.
const left = /<link\b[^>]*rel="stylesheet"[^>]*>|<script\b[^>]*\bsrc=[^>]*>/.exec(whole.replaceAll(/<(style|script type="module")>[^]*?<\/(style|script)>/g, ''))
if (left) throw new Error(`panel/index.html의 ${left[0]}를 담지 못했습니다`)

bun('src/index.ts', '--target=node', '--format=esm', '--outfile=worker.mjs')
writeFileSync(at('index.html'), whole)
console.log(`worker.mjs ${(readFileSync(at('worker.mjs')).length / 1024).toFixed(0)}KB, index.html ${(whole.length / 1024).toFixed(0)}KB`)
