import {compare} from './data.js'
import {transplant} from './transplant.js'

self.onmessage=({data:{json,key,value,ticks,garden}})=>{
  const report=progress=>self.postMessage({progress})
  const result=garden?transplant(garden,report):compare(json,key,value,ticks,report)
  self.postMessage({result})
}
