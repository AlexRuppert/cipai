import { allEntries } from 'chinese-lexicon'
const result = allEntries.filter((entry) => entry.simp == '欢')

await Bun.write('result.temp.json', JSON.stringify(result, null, 2))

console.log('Done')
