import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { licenseBundle } from './licenses.mjs'

const root = path.resolve('dist')
async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in release')
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) result.push(...(await files(file)))
    else result.push(file)
  }
  return result
}
const findings = []
const output = await files(root)
const secrets =
  /(?:sk-(?:proj-|svcacct-)?[a-zA-Z0-9_-]{24,}|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/
const localPaths =
  /(?:[a-z]:[\\/](?:Users|X5|workspace|home)[\\/]|\/(?:Users|home|workspace)\/[a-zA-Z0-9_.-]+\/)/i
for (const file of output) {
  const relative = path.relative(root, file).replaceAll('\\', '/')
  if (
    !/^(?:index\.html|favicon\.svg|third-party-notices\.txt|assets\/[a-zA-Z0-9_-]+\.(?:js|css))$/.test(
      relative,
    )
  )
    findings.push(`Unexpected public asset: ${relative}`)
  const source = await readFile(file, 'utf8')
  if (secrets.test(source)) findings.push(`Potential secret: ${relative}`)
  if (localPaths.test(source)) findings.push(`Local absolute path: ${relative}`)
  if (relative.endsWith('.html')) {
    for (const [, reference] of source.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (!reference.startsWith('./assets/') && reference !== './favicon.svg') {
        findings.push(`Non-relative asset: ${relative}`)
        continue
      }
      const asset = path.resolve(root, reference)
      if (!asset.startsWith(root + path.sep) || !(await stat(asset).catch(() => null))?.isFile())
        findings.push(`Missing asset: ${relative}`)
    }
  }
  if (relative.endsWith('.css') && /(?:@import\b|url\(\s*["']?(?:https?:|\/\/|\/))/.test(source))
    findings.push(`External CSS resource: ${relative}`)
}
const licences = await licenseBundle()
if ((await readFile(path.join(root, 'third-party-notices.txt'), 'utf8')) !== licences.text)
  findings.push('Runtime notices differ from the installed lockfile')
if (findings.length) {
  console.error(findings.join('\n'))
  process.exitCode = 1
} else
  console.log(
    `Release assets passed: ${output.length} files; relative entry assets; no detected secrets/local paths; ${licences.packages.length} runtime licences + bundled QR notice. This is a bounded static scan, not a secret-scanning or legal guarantee.`,
  )
