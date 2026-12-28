import test from 'node:test'
import assert from 'node:assert/strict'
import {specimens} from '../src/specimens.js'
import {Evolution,distance,respond,N} from '../src/evolution.js'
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

test('recorded neural responses and introduction of independent genomes are consistent',()=>{
  assert.equal(specimens.length,16)
  const w=new Evolution(69,0)
  for(const a of specimens){
    const predicted=respond(a.brain,a.sensors)
    assert.ok(predicted.every((v,i)=>Math.abs(v-a.motor[i])<1e-12))
    const b=w.introduce(a,41,43)
    assert.equal(distance(a,b),0)
    assert.notEqual(b.g,a.g)
    assert.notEqual(b.brain,a.brain)
    assert.deepEqual(b.motor,[0,0,0,0])
    assert.equal(b.family,b.id)
    assert.equal(w.lineage(b).length,1)
    assert.equal(w.lineage(b)[0].g,b.g)
  }
  const copy=restore(snapshot(w))
  assert.equal(snapshot(copy.run(150)),snapshot(w.run(150)))
})

test('ablating a channel preserves the remaining weights and all morphology',()=>{
  const candidate=specimens.find(a=>a.source===205&&a.id===556)
  for(const control of ['noFlow','deaf']){
    const w=seedGarden({candidate,control,light:80},1,0)
    const [a,b]=w.agents
    assert.equal(distance(a,candidate),0)
    assert.deepEqual(a.g,b.g)
    assert.ok(distance(a,b)>0)
    for(const [i,v] of b.brain.entries()){
      const removed=control==='noFlow'?Math.floor(i/N)===2:i%N===11
      assert.equal(v,removed?0:candidate.brain[i])
    }
  }
})
