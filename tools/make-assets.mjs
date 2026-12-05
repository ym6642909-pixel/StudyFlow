#!/usr/bin/env node
/* tools/make-assets.mjs — بيولّد صور الأيقونات والـ og:image من HTML بـ Chrome.
   مش جزء من الـ CI (محتاج Chrome)، بس بيتشغّل وقت الحاجة:
     npm run assets
   المخرجات بتتحفظ في assets/ وبتتكمّت في git:
     assets/icon-maskable-192.png
     assets/icon-maskable-512.png
     assets/og-1200x630.png */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'assets')
const TMP = path.join(ROOT, 'node_modules', '.sf-assets')

const GLYPH = `<svg class="glyph" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="#a18cff"/><stop offset="1" stop-color="#6485f4"/>
  </linearGradient></defs>
  <path d="M67 27c-6-5-14-7-23-5-13 2-21 11-20 21 1 10 10 14 25 17 11 2 16 5 15 10-1 6-9 9-18 8-8-1-14-4-19-9"
        fill="none" stroke="url(#g)" stroke-width="10" stroke-linecap="round"/>
</svg>`

/* أيقونة maskable: خلفية مالية المربع، والشعار جوه دايرة الأمان (80% من المقاس) */
function maskableHtml(size) {
  const g = Math.round(size * 0.86)
  /* مركز الشعار في الـ viewBox تقريبًا (40.5, 50) — بنزحّه على نص المربع */
  const dx = Math.round(size / 2 - 0.405 * g)
  const dy = Math.round(size / 2 - 0.5 * g)
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;overflow:hidden;background:#111c2e}
    .box{position:fixed;left:0;top:0;width:${size}px;height:${size}px;overflow:hidden;background:#111c2e}
    .bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 38%,#1b2b47 0%,#111c2e 62%,#0c1422 100%)}
    .glyph{position:absolute;width:${g}px;height:${g}px;left:${dx}px;top:${dy}px}
  </style></head><body><div class="box"><div class="bg"></div>${GLYPH}</div></body></html>`
}

/* og:image 1200×630 — نفس عنوان ووصف الموقع الموجودين في index.html */
function ogHtml(w, h) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;overflow:hidden;background:#0b1220}
    body{font-family:'Noto Kufi Arabic','DejaVu Sans',sans-serif;color:#eef2ff}
    .box{position:fixed;left:0;top:0;width:${w}px;height:${h}px;overflow:hidden;background:#0b1220}
    .bg{position:absolute;inset:0;background:
      radial-gradient(720px 500px at 80% 12%,rgba(110,98,213,.40) 0%,rgba(11,18,32,0) 70%),
      radial-gradient(560px 400px at 6% 96%,rgba(100,133,244,.26) 0%,rgba(11,18,32,0) 72%),
      linear-gradient(135deg,#0b1220 0%,#111c2e 55%,#0c1422 100%)}
    .ring{position:absolute;left:-110px;top:-150px;width:500px;height:500px;border-radius:50%;
      border:1px solid rgba(161,140,255,.16)}
    .ring2{position:absolute;left:60px;top:340px;width:400px;height:400px;border-radius:50%;
      border:1px solid rgba(100,133,244,.12)}
    .gl{position:absolute;left:84px;top:50%;transform:translateY(-50%);width:248px;height:248px}
    .gl svg{width:100%;height:100%;display:block}
    .txt{position:absolute;right:84px;top:50%;transform:translateY(-50%);width:742px;text-align:right}
    .brand{font-size:72px;font-weight:800;letter-spacing:-1px;line-height:1;
      background:linear-gradient(100deg,#ffffff 0%,#c9d3ff 100%);-webkit-background-clip:text;
      -webkit-text-fill-color:transparent}
    .tag{font-size:35px;font-weight:700;margin-top:16px;color:#dfe6ff}
    .feat{font-size:24px;margin-top:18px;color:#9fb0d6;line-height:1.65}
    .bar{width:92px;height:6px;border-radius:3px;margin-top:24px;
      background:linear-gradient(90deg,#a18cff,#6485f4)}
  </style></head><body>
    <div class="box">
    <div class="bg"></div><div class="ring"></div><div class="ring2"></div>
    <div class="gl">${GLYPH}</div>
    <div class="txt">
      <div class="brand">StudyFlow</div>
      <div class="tag">منصتك الذكية للدراسة وتنظيم الوقت</div>
      <div class="feat">ملخصات PDF، تفريغ صوتي للمحاضرات، بطاقات مراجعة، وجدول مذاكرة<br>في تطبيق واحد بيشتغل على جهازك بدون حساب.</div>
      <div class="bar"></div>
    </div>
    </div>
  </body></html>`
}

function shoot(html, file, w, h) {
  mkdirSync(TMP, { recursive: true })
  const src = path.join(TMP, path.basename(file).replace(/\.png$/, '.html'))
  writeFileSync(src, html)
  const base = [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--window-size=${w},${h}`, `--screenshot=${file}`, '--virtual-time-budget=1500',
    'file://' + src
  ]
  try {
    execFileSync('google-chrome', base, { stdio: 'pipe' })
  } catch (e) {
    execFileSync('google-chrome', base.map((a) => (a === '--headless=new' ? '--headless' : a)), { stdio: 'pipe' })
  }
  console.log('wrote ' + path.relative(ROOT, file) + ' (' + w + 'x' + h + ')')
}

shoot(maskableHtml(192), path.join(OUT, 'icon-maskable-192.png'), 192, 192)
shoot(maskableHtml(512), path.join(OUT, 'icon-maskable-512.png'), 512, 512)
shoot(ogHtml(1200, 630), path.join(OUT, 'og-1200x630.png'), 1200, 630)
