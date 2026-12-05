import { beforeAll, describe, expect, it } from 'vitest'
import { loadScript } from './load.mjs'

let api

beforeAll(() => {
  loadScript('sf-summary.js')
  api = window.sfSummaryV2
})

describe('health — فحص صحة النص العربي المستخرج', () => {
  it('بيقبل نص عربي سليم', () => {
    const h = api.health('هذا نص عربي سليم تمامًا عن الكهرباء والمغناطيسية والحركة في الفيزياء والرياضيات')
    expect(h.ok).toBe(true)
    expect(h.reason).toBe('')
    expect(h.arabicWords).toBeGreaterThan(10)
  })

  it('بيرفض النص القصير جدًا', () => {
    expect(api.health('قصير').reason).toBe('empty')
    expect(api.health('').ok).toBe(false)
  })

  it('بيكشف الكلام المخلوط بحروف مش عربية', () => {
    const h = api.health(Array(20).fill('مرحبا1').join(' '))
    expect(h.reason).toBe('garbled')
  })

  it('بيكشف أشكال العرض (presentation forms)', () => {
    const h = api.health('\uFEE0'.repeat(40))
    expect(h.reason).toBe('presentation')
  })

  it('بيكشف النص المقلوب (مفيش ولا كلمة بتبدأ بـ ال)', () => {
    const h = api.health(Array(30).fill('كتب').join(' '))
    expect(h.reason).toBe('reversed')
  })
})

describe('parseMarked — قراءة علامات الصفحات', () => {
  it('بيقرا صفحتين', () => {
    expect(api.parseMarked('«ص 3»\nنص أ\n\n«ص 4»\nنص ب')).toEqual([
      { n: 3, text: 'نص أ' },
      { n: 4, text: 'نص ب' }
    ])
  })

  it('بيتجاهل المسافات الزيادة بعد ص', () => {
    expect(api.parseMarked('«ص  12»\nنص')).toEqual([{ n: 12, text: 'نص' }])
  })

  it('بيرجّع مصفوفة فاضية لو مفيش علامات', () => {
    expect(api.parseMarked('نص من غير علامات')).toEqual([])
    expect(api.parseMarked('')).toEqual([])
  })
})

describe('batchPages — تقسيم الصفحات على الدفعات', () => {
  const pages = (n) => Array.from({ length: n }, (_, i) => ({ n: i + 1, text: 'نص الصفحة ' + (i + 1) }))

  it('بيقسم 12 صفحة لدفعتين 6 و6', () => {
    const units = api.batchPages(pages(12))
    expect(units.length).toBe(2)
    expect(units[0].from).toBe(1)
    expect(units[0].to).toBe(6)
    expect(units[1].from).toBe(7)
    expect(units[1].to).toBe(12)
  })

  it('بيحط علامة الصفحة في نص الدفعة', () => {
    const units = api.batchPages(pages(2))
    expect(units[0].text).toContain('«ص 1»')
    expect(units[0].text).toContain('«ص 2»')
  })

  it('بيقسم لو الصفحة أكبر من حد الحروف', () => {
    const units = api.batchPages([{ n: 1, text: 'x'.repeat(12000) }, { n: 2, text: 'y' }])
    expect(units.length).toBe(2)
    expect(units[1].from).toBe(2)
  })

  it('بيلمّ الصفحات في 14 جزء كتير لو الملف كبير', () => {
    const units = api.batchPages(pages(100))
    expect(units.length).toBe(13)
    expect(units[0].from).toBe(1)
    expect(units[0].to).toBe(8)
    expect(units[units.length - 1].to).toBe(100)
  })

  it('بيرجّع مصفوفة فاضية لو مفيش صفحات', () => {
    expect(api.batchPages([])).toEqual([])
  })
})
