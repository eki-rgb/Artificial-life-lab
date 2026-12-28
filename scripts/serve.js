import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
const host=process.env.HOST||'127.0.0.1'
const port=Number(process.env.PORT||5173)
createServer(async(req,res)=>{
  const route=req.url.split('?')[0]
  const name=route==='/'?'index.html':route.slice(1)
  if(!/^(index\.html|style\.css|mark\.svg|src\/[a-z]+\.js)$/.test(name)){
    res.writeHead(404).end()
    return
  }
  try{
    const data=await readFile(new URL('../'+name,import.meta.url))
    res.writeHead(200,{'Content-Type':types[name.split('.').at(-1)]+'; charset=utf-8','Cache-Control':'no-cache'})
    res.end(data)
  }catch{res.writeHead(404).end()}
}).listen(port,host,()=>console.log('GENESIS http://'+host+':'+port))
