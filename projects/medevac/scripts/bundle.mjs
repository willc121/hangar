import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Inline the production output, not a second compilation with different behavior.
let html = await readFile('dist/index.html', 'utf8')
html = await replaceAsync(html, /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, async (_, path) => {
  const js = await readFile(resolve('dist', path), 'utf8')
  return `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`
})
html = await replaceAsync(html, /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, async (_, path) =>
  `<style>${await readFile(resolve('dist', path), 'utf8')}</style>`)
if (/<(?:script|link|img)\b[^>]+(?:src|href)="(?!data:)/i.test(html)) throw new Error('Unbundled dependency remains')
if (/url\((?!["']?data:)/i.test(html.match(/<style>[\s\S]*?<\/style>/i)?.[0] ?? '')) {
  throw new Error('External stylesheet dependency remains')
}
await writeFile('dist/medevac-c2.html', html)
console.log('Portable preview: dist/medevac-c2.html')

async function replaceAsync(input, pattern, replacer) {
  const matches = [...input.matchAll(pattern)]
  for (const match of matches) {
    const replacement = await replacer(...match)
    input = input.replace(match[0], () => replacement)
  }
  return input
}
