// Regenerate the widgets' calendar after changing BS month lengths, the national Panchang or core.json:
//   bun assets/widget-calendar.ts
import { mock } from 'bun:test'

mock.module('nitro-mmkv', () => import('../server/worker/mmkv-stub'))
const { widgetData } = await import('./widgetData')
const data = widgetData()
for (const folder of ['ios/PurnimaWidget', 'android/app/src/main/res/raw']) {
  await Bun.write(folder + '/months.txt', data)
}
