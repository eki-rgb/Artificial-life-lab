// Use the same initial state and vary one condition. No investigator actions after t=0.
import { Evolution,clusters,respond } from '../src/evolution.js'
import assert from 'node:assert/strict'

const [arm='free',steps='8000',first='201',runs='8']=process.argv.slice(2)
const changes={free:{},fixed:{mutation:0},noFeedback:{memory:0},noSignal:{signal:0},noDraw:{attack:0}}
assert.ok(Object.hasOwn(changes,arm))
for(const v of [steps,first,runs])assert.ok(Number.isSafeInteger(+v)&&+v>0)

function probe(w){
  let steering=0,feedback=0,signal=0
  for(const a of w.agents){
    // Counterfactual: replace just one cue, hold other inputs constant.
    const x=a.sensors.slice()
    x[7]=.5
    const left=respond(a.brain,x)[0]
    x[7]=-.5
    steering+=Math.abs(left-respond(a.brain,x)[0])
    const norm=y=>respond(a.brain,y).reduce((sum,v,k)=>sum+Math.abs(v-a.motor[k]),0)/4
    feedback+=norm(a.sensors.map((v,i)=>i>=12?0:v))
    signal+=norm(a.sensors.map((v,i)=>i===11?0:v))
  }
  return [steering,feedback,signal].map(n=>(n/(w.agents.length||1)).toFixed(6))
}

console.log('seed,arm,t,total,families,max_gen,clusters038,clusters056,clusters074,links,draws,sends,returns,lethal,draw_energy,sent_energy,solar,green,amber,port,turn_delta,feedback_delta,signal_delta')
for(let seed=+first;seed<+first+(+runs);seed++){
  const w=new Evolution(seed)
  for(const [k,v] of Object.entries(changes[arm]))w.set(k,v)
  while(w.t<+steps){
    w.run(Math.min(+steps-w.t,2000))
    const s=w.measure()
    const balance=w.flow.input-w.flow.loss-[...w.agents,...w.food].reduce((sum,a)=>sum+a.e,0)
    assert.ok(Math.abs(balance)<1e-4)
    if(arm==='fixed'&&s.n)assert.equal(s.clusters,1)
    console.log([seed,arm,w.t,s.n,s.families,s.gen,clusters(w.agents,.38).length,s.clusters,
      clusters(w.agents,.74).length,s.links.toFixed(4),s.bites,s.gifts,s.replies,s.kills,
      ...[s.income[3],s.sent,s.means.solar,s.means.green,s.means.amber,s.means.port].map(v=>v.toFixed(4)),
      ...probe(w)].join(','))
  }
}
