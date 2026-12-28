import {compare} from './data.js'
self.onmessage=({data:{json,key,value,ticks}})=>{
  const result=compare(json,key,value,ticks,progress=>self.postMessage({progress}))
  self.postMessage({result})
}
