import { beforeAll, describe, expect, it } from 'vitest'
import { loadScript } from './load.mjs'

beforeAll(() => { loadScript('sf-math.js') })

describe('sfCleanTitle — تنظيف عنوان الملف', () => {
  it('بيشيل الامتداد والشرطات السفلية والمعرّف العشوائي', () => {
    expect(window.sfCleanTitle('محاضرة_الفيزياء_الكهرباء_1a2b3c4d5e.pdf'))
      .toBe('محاضرة الفيزياء الكهرباء')
  })

  it('بيشيل الكلمة المكررة', () => {
    expect(window.sfCleanTitle('Chapter 1 Chapter 1.pdf')).toBe('Chapter 1')
  })

  it('بيشيل التشكيل في المقارنة عشان التكرار يبان', () => {
    expect(window.sfCleanTitle('مُحاضرة محاضرة.pdf')).toBe('مُحاضرة')
  })

  it('بيشيل نسخة الملف الطويلة في آخر الاسم', () => {
    expect(window.sfCleanTitle('lecture_notes_v1234567890.pdf')).toBe('lecture notes')
  })

  it('بيسيب الاسم النضيف زي ما هو', () => {
    expect(window.sfCleanTitle('الفيزياء الحديثة.pdf')).toBe('الفيزياء الحديثة')
  })

  it('بيرجّع نص فاضي للفاضي و null', () => {
    expect(window.sfCleanTitle('')).toBe('')
    expect(window.sfCleanTitle(null)).toBe('')
  })
})

describe('sfCleanTex — إصلاح LaTeX قبل الرسم', () => {
  it('بيحوّل dfrac لـ frac', () => {
    expect(window.sfCleanTex('\\dfrac{a}{b}')).toBe('\\frac{a}{b}')
  })

  it('بيقفل الأقواس الناقصة', () => {
    expect(window.sfCleanTex('\\frac{a}{b')).toBe('\\frac{a}{b}')
  })

  it('بيشيل القوس الزيادة', () => {
    expect(window.sfCleanTex('x+y}')).toBe('x+y')
  })

  it('بيرفض \\begin من غير \\end', () => {
    expect(window.sfCleanTex('\\begin{cases} x')).toBeNull()
  })

  it('بيشيل علامة $ جوه المعادلة', () => {
    expect(window.sfCleanTex('$E=mc^2$')).toBe('E=mc^2')
  })

  it('بيرجّع null للنص الفاضي', () => {
    expect(window.sfCleanTex('   ')).toBeNull()
    expect(window.sfCleanTex(null)).toBeNull()
  })
})

describe('texToPlain — LaTeX كنص مقروء', () => {
  it('بيحوّل الكسور لأقواس', () => {
    expect(window.sfTexToPlain('\\frac{a+b}{2}')).toBe('(a+b)/(2)')
    expect(window.sfTexToPlain('\\dfrac{1}{2}')).toBe('(1)/(2)')
  })

  it('بيحوّل الجذور', () => {
    expect(window.sfTexToPlain('\\sqrt{9}')).toBe('√(9)')
    expect(window.sfTexToPlain('\\sqrt[3]{8}')).toBe('(8)^(1/3)')
  })

  it('بيحوّل الأسس والرموز السفلية ليونيكود', () => {
    expect(window.sfTexToPlain('x^2 + y_1')).toBe('x² + y₁')
  })

  it('بيحوّل الحروف اليونانية والرموز', () => {
    expect(window.sfTexToPlain('\\alpha \\times \\beta')).toBe('α × β')
  })

  it('بيسيب النص العربي جوه \\text زي ما هو', () => {
    expect(window.sfTexToPlain('\\text{الجذر التربيعي}')).toBe('الجذر التربيعي')
  })

  it('مش بيسيب شرطة مائلة في الآخر', () => {
    expect(window.sfTexToPlain('\\frac{1}{2} + \\frac{1}{3}')).toBe('(1)/(2) + (1)/(3)')
  })
})
