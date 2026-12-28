// Selection and comparison protocol fixed in PLAN.md before looking at endpoints.
import {Evolution} from '../src/evolution.js'
import {genome,transplant,gardenCSV} from '../src/transplant.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const baselines=readFileSync(new URL('../experiments/evolution/free.csv',import.meta.url),'utf8')
const lines=baselines.trim().split('\n').slice(1).map(row=>row.split(','))
let header=true
for(let source=201;source<=208;source++){
  const w=new Evolution(source).run(8000)
  const row=lines.find(r=>+r[0]===source&&+r[2]===w.t)
  const s=w.measure()
  assert.deepEqual([s.n,s.families,s.gen,s.clusters,s.bites,s.gifts,s.replies,s.kills],
    [3,4,5,7,10,11,12,13].map(i=>+row[i]))
  for(const q of [.25,.75]){
    const a=w.agents[Math.floor(q*w.agents.length)]
    for(const [light,control] of [[80,'ancestor'],[80,'silent'],[20,'ancestor']]){
      const options={source,t:w.t,id:a.id,candidate:genome(a),seed:10000+source*2,light,control}
      const runs=transplant(options)
      const data=gardenCSV(options,runs).split('\n')
      if(header){console.log(data[0]);header=false}
      for(const line of data.slice(1))if(+line.split(',')[7]===2000)console.log(line)
    }
  }
}
