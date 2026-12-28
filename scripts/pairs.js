import {World,stats,settings} from '../src/world.js'
const [key='sharing',value='0',steps='6000',runs='12']=process.argv.slice(2)
if(!Object.hasOwn(settings,key) || !Number.isFinite(+value) || !(Number.isInteger(+steps) && +steps>0 && Number.isInteger(+runs) && +runs>0)){
  throw Error('Use node scripts/pairs.js <setting> <value> <ticks> <runs>')
}
console.log('seed,arm,t,n,green,blue,violet,red,families,gifts,births,deaths,mean_aid,green_speed,blue_speed,violet_speed,red_speed')
for(let seed=1;seed<=+runs;seed++){
  for(const arm of ['A','B']){
    const w=new World(seed)
    if(arm==='B')w.set(key,+value)
    w.run(+steps)
    const s=stats(w)
    const speeds=s.counts.map((n,k)=>n?(w.agents.reduce((sum,a)=>a.k===k?sum+a.g.speed:sum,0)/n).toFixed(4):'')
    console.log([seed,arm,w.t,s.n,...s.counts,s.families,s.gifts,s.births,s.deaths,s.means.aid.toFixed(4),...speeds].join(','))
  }
}
