import { defineConfig } from 'vitest/config'

/* الاختبارات بتشغّل ملفات التطبيق نفسها (sf-math.js و sf-summary.js) جوه jsdom،
   عشان اللي بيتختبر هو الكود اللي بيشتغل فعلًا في المتصفح مش نسخة منه. */
export default defineConfig({
  test: {
    environment: 'jsdom',
    environmentOptions: {
      jsdom: { url: 'https://ym6642909-pixel.github.io/StudyFlow/' }
    },
    include: ['tests/**/*.test.mjs']
  }
})
