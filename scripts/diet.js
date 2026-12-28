// Repeat the light experiment with intake per hunter-step measured in 1000-tick windows.
import { measureIntake } from '../src/data.js'
import { World,stats } from '../src/world.js'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const baseline = readFileSync(new URL('../experiments/light.csv',import.meta.url),'utf8')
  .trim().split('\n').slice(1)
console.log('seed,arm,light,start,end,hunter_steps,bites_green,bites_blue,bites_violet,gain_green,gain_blue,gain_violet,end_green,end_blue,end_violet,end_red')
for (const row of baseline) {
  const [seed,arm,t,n,green,blue,violet,red,families,gifts,births,deaths] = row.split(',')
  const w = new World(+seed)
  if (arm==='B') w.set('light',40)
  while(w.t<+t) {
    const start=w.t, initial=w.totals.bites
    const {advance,totals}=measureIntake()
    for(let i=0;i<1000;i++)advance(w)
    const {steps:exposure,bites,gain}=totals
    assert.equal(bites.reduce((a,b)=>a+b,0),w.totals.bites-initial)
    console.log([seed,arm,w.p.light,start,w.t,exposure,...bites,...gain.map(x=>x.toFixed(6)),...stats(w).counts].join(','))
  }
  const s=stats(w)
  assert.deepEqual([s.t,s.n,...s.counts,s.families,s.gifts,s.births,s.deaths],
    [t,n,green,blue,violet,red,families,gifts,births,deaths].map(Number))
}
