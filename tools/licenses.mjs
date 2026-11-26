import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export async function licenseBundle(root = process.cwd()) {
  const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'))
  const entries = Object.entries(lock.packages)
    .filter(([name, info]) => name && !info.dev && !info.devOptional)
    .sort(([a], [b]) => a.localeCompare(b))
  const packages = [],
    sections = [
      'Third-party runtime notices — Друг для друга',
      'Generated from package-lock.json and installed package licence files. No external assets or fonts are loaded.',
    ]
  for (const [location, info] of entries) {
    const directory = path.join(root, location)
    const installed = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'))
    if (installed.version !== info.version || !['MIT', 'ISC', '0BSD'].includes(info.license))
      throw new Error('RUNTIME_LICENSE_REVIEW_REQUIRED')
    const names = (await readdir(directory))
      .filter((name) => /^(?:licen[cs]e|copying|copyright|notice)(?:[.-]|$)/i.test(name))
      .sort()
    const texts = []
    if (!names.length) {
      if (installed.name !== 'react-remove-scroll-bar' || installed.version !== '2.3.8')
        throw new Error('MISSING_RUNTIME_LICENSE')
      texts.push(
        `Upstream LICENSE (npm tarball omits the file)\n${await readFile(path.join(root, 'tools/license-overrides/react-remove-scroll-bar-2.3.8.LICENSE.txt'), 'utf8')}`,
      )
      names.push('upstream LICENSE (pinned override)')
    }
    for (const name of names.filter((name) => !name.startsWith('upstream LICENSE')))
      texts.push(`${name}\n${await readFile(path.join(directory, name), 'utf8')}`)
    packages.push({
      name: installed.name,
      version: installed.version,
      license: info.license,
      files: names,
    })
    sections.push(
      `\n${'='.repeat(72)}\n${installed.name} ${installed.version} — ${info.license}\n${texts.join('\n\n')}`,
    )
  }
  const existing = await readFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')
  const nayuki = existing.indexOf('## Bundled QR Code Generator')
  if (nayuki < 0) throw new Error('MISSING_BUNDLED_QR_NOTICE')
  sections.push(existing.slice(nayuki))
  return { text: sections.join('\n\n').replaceAll('\r\n', '\n').trimEnd() + '\n', packages }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bundle = await licenseBundle()
  await mkdir('public', { recursive: true })
  await writeFile('public/third-party-notices.txt', bundle.text)
  console.log(
    `Runtime licence notices generated: ${bundle.packages.length} packages plus bundled QR generator.`,
  )
}
