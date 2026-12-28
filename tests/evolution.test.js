import test from 'node:test'
import assert from 'node:assert/strict'
import {Evolution,respond,clusters,distance,resources,OPEN,createWorld,SYNAPSES,N} from '../src/evolution.js'
import {World,stats} from '../src/world.js'
import {snapshot,restore,csv,compare,samples} from '../src/data.js'

test('neutral clones start without roles or inherited reflexes',()=>{
  const w=createWorld(317,OPEN)
  assert.equal(clusters(w.agents).length,1)
  for(const a of w.agents){
    assert.equal('k' in a,false)
    assert.equal(distance(a,w.agents[0]),0)
    assert.deepEqual(respond(a.brain,Array(N).fill(.9)),[0,0,0,0])
  }
  w.set('mutation',0)
  w.run(2500)
  assert.ok(w.totals.births>0)
  assert.deepEqual([w.totals.bites,w.totals.gifts,w.totals.mutations,w.measure().clusters],[0,0,0,1])
})

test('weights can reverse a response, read signal and retain a previous output',()=>{
  const b=Array(SYNAPSES).fill(0),s=Array(N).fill(0)
  b[7]=1;b[N+11]=-1;b[N*2+14]=2
  s[7]=.5;s[11]=.8;s[14]=.7
  const [turn,thrust,flux]=respond(b,s)
  assert.ok(turn>0&&thrust<0&&flux>0)
  b[7]=-1
  assert.equal(respond(b,s)[0],-turn)
  assert.equal(respond(b,Array(N).fill(0))[2],0)
})

test('signed port allows outflow across families, return and extraction among clones',()=>{
  const w=new Evolution(42,2)
  const [a,b]=w.agents
  a.motor[2]=.9
  const e=a.e
  w.contact(a,b)
  assert.ok(a.e<e&&b.received>0)
  b.motor[2]=.95
  w.contact(b,a)
  assert.equal(w.replies,1)
  assert.equal(w.totals.gifts,2)
  a.bite=0;b.family=a.family
  a.motor[2]=-1
  w.set('attack',0)
  w.contact(a,b)
  assert.equal(w.totals.bites,0)
  w.set('attack',100)
  w.contact(a,b)
  assert.equal(w.totals.bites,1)
  assert.ok(a.income[3]>0)
})

test('evolving population conserves energy including transfers, maintains resource budgets',()=>{
  const w=new Evolution()
  w.intervene('clear',360,615)
  w.intervene('feed',10,90)
  w.intervene('seed',580,620,3)
  w.run(3000)
  assert.ok(w.measure().links>0&&w.measure().clusters>1)
  assert.ok(w.totals.gifts>0&&w.totals.bites>0)
  for(const a of w.agents){
    assert.ok(Math.abs(1-resources.reduce((s,k)=>s+a.g[k],0))<1e-9)
    assert.ok(a.brain.every(n=>Math.abs(n)<=3))
  }
  const stored=[...w.food,...w.agents].reduce((sum,a)=>sum+a.e,0)
  assert.ok(Math.abs(w.flow.input-w.flow.loss-stored)<1e-5)
})

test('both generations of archives resume, including neural state and genealogy',()=>{
  for(const w of [new World(2),new Evolution(2)]){
    w.run(1603)
    const data=snapshot(w)
    const copy=restore(data)
    assert.equal(snapshot(copy),data)
    assert.equal(snapshot(copy.run(203)),snapshot(w.run(203)))
  }
  const w=new Evolution(1)
  w.agents[0].brain[0]=4
  assert.throws(()=>restore(snapshot(w)))
  w.agents[0].brain[0]=0
  w.pedigree[0].g.port=.8
  assert.throws(()=>restore(snapshot(w)))
})
test('open world controls and exports stay separate from the original',()=>{
  const w=new Evolution(37).run(800)
  const data=snapshot(w)
  const [a,b]=compare(data,'memory',0,201)
  assert.deepEqual(a.rows[0],b.rows[0])
  assert.deepEqual(a.rows.at(-1),stats(restore(data).run(201)))
  assert.equal(data,snapshot(w))
  const lines=csv(samples(w)).split('\n')
  assert.match(lines[0],/clusters/)
  assert.equal(lines[0].split(',').length,lines.at(-1).split(',').length)
  const empty=new Evolution(42,0).run(100)
  assert.equal(restore(snapshot(empty)).measure().clusters,0)
})
