import { World, stats } from '../src/world.js'
const [ticks='6000',seeds='427,12,38',params='{}',interval='1000']=process.argv.slice(2)
console.log('seed,t,n,green,blue,violet,red,resources,generation,families,births,deaths,bites,gifts,mutations,speed,sense,shell,aid,energyError')
for(const seed of seeds.split(',').map(Number)){
  const world=new World(seed)
  for(const [key,value] of Object.entries(JSON.parse(params)))world.set(key,value)
  for(let t=0;t<=+ticks;t++){
    if(t)world.tick()
    if(t%+interval && t!==+ticks)continue
    const s=stats(world)
    const energy=[...world.food,...world.agents].reduce((acc,a)=>acc+a.e,0)
    console.log([seed,s.t,s.n,...s.counts,s.food,s.gen,s.families,...Object.values(world.totals),
      ...Object.values(s.means).map(v=>v.toFixed(3)),(world.flow.input-world.flow.loss-energy).toFixed(6)].join(','))
  }
}
