import {World,W,H,LIMIT,ARCHIVE,stats,settings,presets,genes} from './world.js'
export const FORMAT='genesis/2'
export const snapshot=world=>JSON.stringify({format:FORMAT,world})
export function restore(json){
  function check(ok){if(!ok)throw Error('存档格式不兼容或数据损坏')}
  const number=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(n)&&n>=0&&n<=max
  const int=(n,max)=>number(n,max)&&Number.isSafeInteger(n)
  const list=(a,max)=>Array.isArray(a)&&a.length<=max
  const coord=o=>number(o.x,W)&&o.x<W&&number(o.y,H)&&o.y<H
  const counts=o=>['births','deaths','bites','gifts','mutations'].every(k=>int(o[k]))
  const traits=g=>Object.keys(genes).every(k=>number(g[k],1))
  try{
    check(typeof json==='string'&&json.length<4e6)
    const {format,world:w}=JSON.parse(json)
    check(format===FORMAT&&int(w.seed,4294967295)&&int(w.rng,4294967295)&&int(w.preset,presets.length-1))
    check(int(w.t)&&int(w.id)&&int(w.high)&&counts(w.totals)&&number(w.flow.input)&&number(w.flow.loss))
    check(list(w.patches,13)&&w.patches.length===13&&w.patches.every(coord))
    check(Object.entries(settings).every(([k,v])=>int(w.p[k],v.max)&&w.p[k]>=(v.min||0)))
    check(list(w.agents,LIMIT)&&list(w.food,1500)&&list(w.log,250)&&list(w.history,1200)&&w.history.length)
    check(list(w.pedigree,ARCHIVE)&&w.pedigree.length===Math.min(w.id,ARCHIVE))
    check(w.pedigree.every((r,i)=>r.id===w.id-w.pedigree.length+1+i&&int(r.parent,r.id-1)&&int(r.gen,r.id)&&int(r.t,w.t)&&traits(r.g)))
    const seen=new Set()
    for(const a of w.agents){
      check(int(a.id,w.id)&&a.id>0&&!seen.has(a.id)&&int(a.k,3)&&coord(a)&&traits(a.g))
      seen.add(a.id)
      check(number(a.e,180)&&a.e>0&&number(a.theta,Math.PI*2)&&Number.isFinite(a.turn)&&Math.abs(a.turn)<1)
      check(['age','life','act','flash','cool','bite','hurt','help','parent','gen','kids','family'].every(k=>int(a[k]))&&a.act<8)
      check(list(a.changed,4)&&a.changed.every(k=>typeof k==='string'&&Object.hasOwn(genes,k)))
    }
    check(w.food.every(f=>coord(f)&&[1,2].includes(f.k)&&number(f.e,180)))
    check(w.log.every(l=>int(l.t,w.t)&&typeof l.text==='string'&&l.text.length<=200&&
      ['world','edit','birth','death','aid','mutate'].includes(l.type)))
    for(const s of w.history){
      check(int(s.t,w.t)&&list(s.counts,4)&&s.counts.length===4&&s.counts.every(n=>int(n,LIMIT)))
      check(['n','gen','families','food'].every(k=>int(s[k]))&&number(s.energy,181)&&number(s.entropy,2.01)&&counts(s)&&traits(s.means))
    }
    const world=Object.create(World.prototype)
    for(const k of ['seed','rng','preset','p','t','id','agents','food','history','pedigree','log','totals','flow','high','patches'])world[k]=w[k]
    return world
  }catch{throw Error('存档格式不兼容或数据损坏')}
}
export function samples(w){
  const data=w.history.slice()
  if(data.at(-1).t===w.t)data.pop()
  return [...data,stats(w)]
}
export function csv(rows){
  const header='tick,total,green,blue,violet,red,food,mean_energy,max_living_generation,families,entropy_bits,births,deaths,bites,gifts,mutations,mean_speed,mean_sense,mean_shell,mean_aid'
  return [header,...rows.map(s=>[s.t,s.n,...s.counts,s.food,s.energy,s.gen,s.families,s.entropy,
    s.births,s.deaths,s.bites,s.gifts,s.mutations,s.means.speed,s.means.sense,s.means.shell,s.means.aid].join(','))].join('\n')
}
// Counts are per living hunter at the start of each step, even during cooldown.
export function measureIntake(){
  const totals={steps:0,bites:[0,0,0],gain:[0,0,0]}
  const onBite=(k,removed,gain)=>{
    totals.bites[k]++
    totals.gain[k]+=gain
  }
  function advance(w){
    for(const a of w.agents)if(a.k===3)totals.steps++
    w.tick(onBite)
  }
  return {totals,advance}
}

export function compare(json,key,value,ticks,progress=()=>{}){
  return [false,true].map(changed=>{
    const sim=restore(json)
    if(changed)sim.set(key,value)
    const rows=[stats(sim)], intake=measureIntake()
    for(let i=1;i<=ticks;i++){
      intake.advance(sim)
      if(i%20===0||i===ticks)rows.push(stats(sim))
      if(i%100===0)progress(Math.round(50*(Number(changed)+i/ticks)))
    }
    return {rows,intake:intake.totals}
  })
}
