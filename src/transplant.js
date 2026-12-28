import {Evolution,N} from './evolution.js'

const duration=2000
export const genome=a=>({g:{...a.g},brain:a.brain.slice()})

// Slot ID fixes all non-genetic draws, including initial location, age and energy.
// Children retain their founder's family. No label affects the simulation rules.
export function seedGarden({candidate,control,light},seed,swap){
  const w=new Evolution(seed)
  w.set('mutation',0)
  w.set('light',light)
  for(const a of w.agents){
    const test=a.id%2!==swap
    if(!test&&control==='ancestor')continue
    Object.assign(a.g,candidate.g)
    if(test)a.brain=candidate.brain.slice()
    else if(control==='noFlow')a.brain=candidate.brain.map((v,i)=>Math.floor(i/N)===2?0:v)
    else if(control==='deaf')a.brain=candidate.brain.map((v,i)=>i%N===11?0:v)
    else if(control!=='silent')throw Error('Unknown control')
  }
  w.history.length=0
  w.log.length=0
  w.note('world','移植实验 · '+seed+' · '+(swap?'交换起点':'原始起点'))
  w.sample()
  return w
}

function census(w,swap){
  let a=0
  for(const agent of w.agents)if(agent.family%2!==swap)a++
  return {t:w.t,a,b:w.agents.length-a}
}

export function transplant(options,progress=()=>{}){
  const runs=[]
  for(let i=0;i<2;i++)for(const swap of [0,1]){
    const seed=(options.seed+i)>>>0
    const w=seedGarden(options,seed,swap)
    const counts=[census(w,swap)]
    while(w.t<duration){
      w.run(50)
      counts.push(census(w,swap))
      if(w.t%100===0)progress(Math.round((runs.length+w.t/duration)*25))
    }
    runs.push({seed,swap,counts})
  }
  return runs
}

export function gardenCSV(options,runs){
  const rows=['source_seed,source_tick,agent,light,control,seed,swap,tick,candidate,reference']
  const {source,t,id,light,control}=options
  for(const {seed,swap,counts} of runs)for(const row of counts)
    rows.push([source,t,id,light,control,seed,swap,row.t,row.a,row.b].join(','))
  return rows.join('\n')
}
