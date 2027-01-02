import { readFileSync } from 'node:fs'
import { generate, accept, prepare } from './src/lib/d8/deep-dive.ts'
const model = process.env.D8_DEEP_DIVE_MODEL || process.env.OPENAI_ANALYSIS_MODEL
const packet = prepare({...JSON.parse(readFileSync('src/app/sample/example-cases-3.json')), edition:'cases-3'},undefined,{})
const start=Date.now()
try {
  if (!model || !process.env.OPENAI_API_KEY) throw Error('configuration')
  const report=accept(await generate(packet,model),packet,undefined,{},model)
  console.log('Verified synthetic report',report.findings.length, report.questions.length,Date.now()-start)
} catch(e) {
  console.log('Synthetic generation failed', e.name,e.status,e.code, String(e.message).split('\n')[0].replace(/sk-\S+/g,'hidden').slice(0,100),Date.now()-start)
  process.exit(1)
}