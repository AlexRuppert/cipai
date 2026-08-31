import { unique } from 'radashi'

const fileContent = JSON.parse(
  await Bun.file('src/assets/data/character-readings.json').text(),
)
await Bun.write('result.temp.json', JSON.stringify(fileContent, null, 2))

console.log('Done')
