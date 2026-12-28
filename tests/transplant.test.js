import test from 'node:test'
import assert from 'node:assert/strict'
import {Evolution,distance} from '../src/evolution.js'
import {snapshot,restore} from '../src/data.js'
import {genome,seedGarden,transplant,gardenCSV} from '../src/transplant.js'

test('transplants preserve slot draws, reset state and keep measured labels outside the model',()=>{
  const source=new Evolution(517).run(1500)
  const a=source.agents.find(a=>a.brain.some(Boolean))
  const before=snapshot(source)
  const opts={candidate:genome(a),control:'silent',light:20}
  const left=seedGarden(opts,201,0),right=seedGarden(opts,201,1)
  assert.equal(left.rng,right.rng)
  assert.deepEqual(left.food,right.food)
  for(const [i,b] of left.agents.entries()){
    const c=right.agents[i]
    for(const key of ['age','life','x','y','theta','e','cool','family'])assert.equal(b[key],c[key])
    assert.deepEqual(b.g,a.g)
    assert.deepEqual(c.g,a.g)
    assert.equal(distance(a,i%2?c:b),0)
    assert.ok((i%2?b:c).brain.every(v=>!v))
    assert.ok(b.motor.every(v=>!v)&&b.sensors.every(v=>!v))
    assert.deepEqual(left.pedigree[i].g,b.g)
  }
  assert.equal(left.p.mutation,0)
  assert.equal(left.p.light,20)
  const copy=restore(snapshot(left))
  left.run(750)
  assert.equal(left.totals.mutations,0)
  assert.equal(snapshot(left),snapshot(copy.run(750)))
  assert.equal(before,snapshot(source))
})

test('identical genotypes cancel exactly when starting slots are swapped',()=>{
  const source=new Evolution(427)
  const opts={candidate:genome(source.agents[0]),control:'ancestor',seed:20,light:80,source:427,id:1,t:0}
  const before=snapshot(source),messages=[]
  const runs=transplant(opts,n=>messages.push(n))
  assert.equal(runs.length,4)
  assert.equal(messages.at(-1),100)
  for(const i of [0,2]){
    assert.equal(runs[i].seed,20+i/2)
    assert.equal(runs[i].counts.length,41)
    assert.deepEqual(runs[i].counts,runs[i+1].counts.map(({t,a,b})=>({t,a:b,b:a})))
  }
  assert.equal(gardenCSV(opts,runs).split('\n').length,165)
  assert.equal(before,snapshot(source))
})
