#!/usr/bin/env node
/* tools/version.mjs — خطوة بناء واحدة بتخلّي أرقام الإصدار (?v=) في index.html
   وقائمة SHELL بتاعة الـ service worker متطابقة دايمًا مع الملفات اللي على القرص.

   الخطوات:
     1. بيجمع كل الملفات المحلية اللي التطبيق بيحمّلها (مراجع index.html +
        أيقونات المانيفست + ملف pdf.js worker).
     2. بيحسب hash لكل ملف (sha256، أول 8 خانات) ويكتبه في الـ URL جوه
        index.html على شكل ?v=<hash>. الملفات اللي اسمها نفسه فيه hash
        (index-B7ciIj_4.css و pdf.worker.min-*.mjs) بتتغير لوحدها، فمش بتاخد ?v=.
     3. بيولّد مصفوفة SHELL جوه sw.js من نفس القائمة، وبيطلع اسم الكاش من نفس
        الـ hashes، فأي نشر بيغيّر أي ملف في الـ shell بياخد كاش جديد ويمسح القديم.

   الاستخدام:
     node tools/version.mjs           بيكتب index.html و sw.js
     node tools/version.mjs --check   بيرجع 1 لو أي ملف منهم قديم (للـ CI) */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE = '/StudyFlow/'
const INDEX = path.join(ROOT, 'index.html')
const SW = path.join(ROOT, 'sw.js')
const MANIFEST = path.join(ROOT, 'manifest.webmanifest')

/* أسماء الملفات اللي الباندل نفسه بيطلّعها وفيها hash (index-B7ciIj_4.css،
   pdf.worker.min-yatZIOMy.mjs): بتتغير مع كل بناء، فمش محتاجة ?v=. */
const HASHED_NAME = /^(?:index|pdf\.worker\.[a-z]+)-[A-Za-z0-9_-]{6,}\.(?:css|js|mjs)$/

const has = (rel) => existsSync(path.join(ROOT, rel))
const hashOf = (rel) =>
  createHash('sha256').update(readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 8)

function localRefs(html) {
  const out = new Set()
  const re = /(?:src|href)="\/StudyFlow\/([^"?#]+)(?:[?#][^"]*)?"/g
  let m
  while ((m = re.exec(html))) {
    const rel = m[1]
    if (rel.endsWith('/') || !has(rel)) continue
    out.add(rel)
  }
  return out
}

function manifestIcons() {
  const out = new Set()
  let json
  try { json = JSON.parse(readFileSync(MANIFEST, 'utf8')) } catch { return out }
  for (const icon of json.icons || []) {
    const rel = String(icon.src || '').replace(/^\.?\//, '')
    if (rel && has(rel)) out.add(rel)
  }
  return out
}

function workerFiles() {
  return readdirSync(ROOT).filter((f) => /^pdf\.worker.*\.mjs$/.test(f))
}

function collect() {
  const html = readFileSync(INDEX, 'utf8')
  const refs = new Set([...localRefs(html), ...manifestIcons(), ...workerFiles()])
  refs.add('assets/icon-180.png') /* apple-touch-icon */
  const hashes = new Map()
  for (const rel of [...refs].sort()) {
    if (!has(rel)) continue
    hashes.set(rel, hashOf(rel))
  }
  return hashes
}

/* المانيفست بيفضل من غير ?v= (قائمة الـ shell فيها سطر ثابت ليه) */
const urlFor = (rel, hash) =>
  BASE + rel + (rel === 'manifest.webmanifest' || HASHED_NAME.test(rel) ? '' : '?v=' + hash)

function stampIndex(html, hashes) {
  let out = html
  /* الأطول الأول عشان اسم ملف ميقطعش اسم ملف تاني */
  const rels = [...hashes.keys()].sort((a, b) => b.length - a.length)
  for (const rel of rels) {
    const esc = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(BASE + esc + '(?:\\?[^"\\s>]*)?', 'g')
    out = out.replace(re, urlFor(rel, hashes.get(rel)))
  }
  return out
}

function shellLines(hashes) {
  const rank = (rel) => {
    if (rel.endsWith('.css')) return 1
    if (rel.endsWith('.js')) return 2
    if (rel.endsWith('.mjs')) return 3
    if (/\.(png|jpg|jpeg|webp|ico)$/.test(rel)) return 4
    return 5
  }
  const files = [...hashes.keys()]
    .filter((rel) => rel !== 'manifest.webmanifest')
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0))
  return [BASE, BASE + 'index.html', BASE + 'manifest.webmanifest', ...files.map((rel) => urlFor(rel, hashes.get(rel)))]
}

function cacheTag(hashes) {
  const joined = [...hashes.entries()].sort().map(([rel, h]) => rel + ':' + h).join('\n')
  return createHash('sha256').update(joined).digest('hex').slice(0, 8)
}

function stampSw(src, hashes) {
  const lines = shellLines(hashes)
  const block = 'const SHELL = [\n' + lines.map((l) => "  '" + l + "'").join(',\n') + '\n]'
  if (!/const SHELL = \[[\s\S]*?\n\]/.test(src)) throw new Error('sw.js: SHELL block not found')
  let out = src.replace(/const SHELL = \[[\s\S]*?\n\]/, block)
  if (!/const CACHE = '[^']*'/.test(out)) throw new Error('sw.js: CACHE const not found')
  out = out.replace(/const CACHE = '[^']*'/, "const CACHE = 'studyflow-v" + cacheTag(hashes) + "'")
  return out
}

const check = process.argv.includes('--check')
const hashes = collect()
const before = { index: readFileSync(INDEX, 'utf8'), sw: readFileSync(SW, 'utf8') }
const after = { index: stampIndex(before.index, hashes), sw: stampSw(before.sw, hashes) }

if (check) {
  const stale = []
  if (after.index !== before.index) stale.push('index.html')
  if (after.sw !== before.sw) stale.push('sw.js')
  if (stale.length) {
    console.error('stale versions in: ' + stale.join(', ') + ' — run: npm run build')
    process.exit(1)
  }
  console.log('versions up to date (' + hashes.size + ' files, cache studyflow-v' + cacheTag(hashes) + ')')
} else {
  let wrote = 0
  if (after.index !== before.index) { writeFileSync(INDEX, after.index); wrote++ }
  if (after.sw !== before.sw) { writeFileSync(SW, after.sw); wrote++ }
  console.log(
    (wrote ? 'stamped ' + wrote + ' file(s)' : 'nothing to stamp') +
    ' — ' + hashes.size + ' shell files, cache studyflow-v' + cacheTag(hashes)
  )
}
