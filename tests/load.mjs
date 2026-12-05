import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/* بيحمّل سكربت من جذر الموقع جوه بيئة الاختبار زي ما المتصفح بيحمّله */
export function loadScript(rel) {
  const src = readFileSync(path.join(ROOT, rel), 'utf8')
  new Function(src)()
  return window
}
