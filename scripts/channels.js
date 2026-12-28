// Follow-up on selected extreme cases using fresh test seeds.
import {specimens} from '../src/specimens.js'
import {transplant,gardenCSV} from '../src/transplant.js'

let header=true
for(const [source,id] of [[205,556],[202,540]]){
  const candidate=specimens.find(a=>a.source===source&&a.id===id)
  for(const control of ['silent','noFlow','deaf']){
    for(let seed=30001;seed<30009;seed+=2){
      const options={source,t:candidate.t,id,candidate,seed,light:80,control}
      const runs=transplant(options)
      const data=gardenCSV(options,runs).split('\n')
      if(header){console.log(data[0]);header=false}
      for(const line of data.slice(1))if(+line.split(',')[7]===2000)console.log(line)
    }
  }
}
