// Write the preregistered 16 individual measurements to standard output.
// Samples keep their recorded sensor values for offline controller perturbations.
import {Evolution} from '../src/evolution.js'
import {genome} from '../src/transplant.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const rows=readFileSync(new URL('../experiments/evolution/transplant.csv',import.meta.url),'utf8')
const specimens=[]
for(let source=201;source<=208;source++){
  const w=new Evolution(source).run(8000)
  for(const q of [.25,.75]){
    const a=w.agents[Math.floor(q*w.agents.length)]
    const {id,gen,family,age,motor,sensors,income,sent,received}=a
    assert.ok(rows.includes('\n'+[source,w.t,id].join(',')+','))
    specimens.push({source,t:w.t,id,gen,family,age,motor,sensors,income,sent,received,...genome(a)})
  }
}
console.log('// Generated with node scripts/specimens.js. These measurements are never used at startup.')
console.log('export const specimens=[\n'+specimens.map(a=>JSON.stringify(a)).join(',\n')+'\n]')
