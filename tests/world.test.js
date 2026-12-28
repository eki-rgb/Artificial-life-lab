import test from 'node:test'
import assert from 'node:assert/strict'
import {World,W,H,LIMIT,stats,genes} from '../src/world.js'
import {restore,snapshot,samples,csv,compare} from '../src/data.js'

test('seeded replay independent of stats and draw frequency',()=>{
  const a=new World(4242),b=new World(4242)
  for(let t=0;t<420;t++){a.tick();stats(a)}
  assert.deepEqual(a,b.run(420))
  assert.notDeepEqual(a.agents,new World(42).run(420).agents)
})

test('known checkpoint of the initial observation',()=>{
  const s=stats(new World().run(2400))
  assert.deepEqual(s.counts,[36,40,19,11])
  assert.deepEqual([s.births,s.deaths,s.bites,s.gifts,s.mutations],[97,81,191,46,28])
})

test('population and energy conservation after edits and multiple generations',()=>{
  const w=new World()
  w.intervene('seed',1,10,3)
  w.intervene('feed',-1,20)
  w.intervene('clear',1,10)
  for(let t=0;t<6;t++){
    w.run(500)
    const s=stats(w)
    assert.equal(s.n,s.births+91-s.deaths)
    assert.ok(s.n<=LIMIT&&s.n>0)
    const stored=[...w.agents,...w.food].reduce((sum,a)=>{
      assert.ok(a.x>=0&&a.x<W&&a.y>=0&&a.y<H&&a.e>0)
      return sum+a.e
    },0)
    for(const a of w.agents)for(const key in genes)assert.ok(a.g[key]>=0&&a.g[key]<=1)
    assert.ok(Math.abs(w.flow.input-w.flow.loss-stored)<1e-6)
  }
  for(const n of Object.values(w.totals))assert.ok(n>0)
  assert.ok(w.high>2)
})

test('division copies genes and splits energy with cost, mutation can be disabled',()=>{
  const w=new World(7,0,[])
  w.set('mutation',0)
  const parent=w.add(0,40,90)
  parent.e=130;parent.cool=0
  w.tick()
  const child=w.agents[1]
  assert.equal(parent.e,child.e)
  assert.equal(child.parent,parent.id)
  assert.equal(child.gen,2)
  assert.deepEqual(child.g,parent.g)
  assert.notEqual(child.g,parent.g)
  w.set('mutation',50)
  for(let i=0;i<30;i++){
    parent.e=130
    w.add(0,40,90,parent)
  }
  assert.ok(w.agents.some(a=>a.changed.length))
})

test('food consumed once across seams and optional predation',()=>{
  const w=new World(1,0,[])
  w.food=[]
  w.set('supply',0)
  const grazer=w.add(1,2,2),other=w.add(1,W-3,H-1)
  grazer.e=other.e=55
  w.mote(1,W-1,H-5,7)
  w.tick()
  assert.equal(w.food.length,0)
  assert.equal([grazer,other].filter(a=>a.e>55).length,1)
  const hunter=w.add(3,W-1,2)
  w.set('attack',0)
  w.tick()
  assert.equal(w.totals.bites,0)
  w.set('attack',100)
  w.tick()
  assert.equal(w.totals.bites,1)
  assert.ok(hunter.bite)
})

test('kin help transfers only to relatives and has an energy cost',()=>{
  const w=new World(44,0,[])
  const a=w.add(1,140,180),b=w.add(1,143,180)
  a.e=96;b.e=31;a.g.aid=1
  w.food=[];w.set('supply',0)
  w.tick()
  assert.equal(w.totals.gifts,0)
  b.family=a.family
  w.tick()
  assert.equal(w.totals.gifts,1)
  assert.ok(b.e>36&&a.e+b.e<127)
})

test('starvation, age, resource release and no automatic reseeding',()=>{
  const w=new World(21,0,[])
  w.food=[];w.set('supply',0)
  const old=w.add(1,10,6)
  old.age=old.life-1
  w.add(1,820,483).e=.01
  w.tick()
  assert.equal(w.food.length,1)
  assert.equal(w.food[0].k,2)
  w.run(1000)
  assert.equal(w.totals.deaths,2)
  assert.equal(w.agents.length,0)
  assert.equal(stats(w).entropy,0)
  assert.equal(w.log.filter(l=>l.type==='death').length,1)
})

test('JSON round trip resumes exactly with history, events and RNG',()=>{
  const w=new World(991).run(321)
  w.set('supply',111)
  w.intervene('feed',12,65)
  const clone=restore(snapshot(w))
  assert.equal(snapshot(clone),snapshot(w))
  assert.deepEqual(w.run(500),clone.run(500))
  assert.deepEqual(samples(w).at(-1),stats(w))
})

test('reject corrupt data, foreign format and invalid ranges',()=>{
  const w=new World()
  assert.throws(()=>restore('{oops'))
  assert.throws(()=>restore(JSON.stringify(w)))
  w.p.cost=-1
  assert.throws(()=>restore(snapshot(w)))
  w.p.cost=80
  w.agents[0].x=9000
  assert.throws(()=>restore(snapshot(w)))
})

test('paired worlds share baseline, leave source intact and export endpoint once',()=>{
  const w=new World(12).run(63)
  const json=snapshot(w)
  const [{rows:a,intake},{rows:b}]=compare(json,'light',0,500)
  assert.equal(intake.bites.reduce((v,b)=>v+b,0),a.at(-1).bites-a[0].bites)
  assert.ok(intake.steps>0 && intake.gain.some(n=>n>0))
  assert.deepEqual(a[0],b[0])
  assert.deepEqual(a.at(-1),stats(restore(json).run(500)))
  assert.notEqual(a.at(-1).counts[0],b.at(-1).counts[0])
  assert.equal(a.length,26)
  assert.equal(csv(a).split('\n').length,27)
  assert.equal(json,snapshot(w))
  const [same,other]=compare(json,'supply',w.p.supply,125)
  assert.deepEqual(same,other)
  assert.equal(same.rows.at(-1).t,w.t+125)
})

test('lineage identifies ancestors after death',()=>{
  const w=new World(74,0,[])
  const root=w.add(0,350,200)
  root.e=145
  const mid=w.add(0,400,220,root)
  mid.e=145
  const child=w.add(0,410,205,mid)
  root.age=root.life-1
  w.tick()
  const copy=restore(snapshot(w))
  assert.ok(!copy.agents.some(a=>a.id===root.id))
  const rows=copy.lineage(child)
  assert.deepEqual(rows.map(r=>r.id),[child.id,mid.id,root.id])
  assert.deepEqual(rows[2].g,root.g)
})

test('measuring prey intake leaves complete trajectory state unchanged',()=>{
  const w=new World(35)
  let count=0
  const collect=(k,taken,gain)=>{
    assert.ok(k>=0&&k<3)
    assert.ok(gain>=0&&gain<=taken*.74+1e-10)
    count++
  }
  for(let t=0;t<400;t++)w.tick(collect)
  assert.ok(count>0)
  assert.equal(count,w.totals.bites)
  assert.deepEqual(w,new World(35).run(400))
})
