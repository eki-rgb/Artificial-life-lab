// Dependency-ordered local modules. Rebind imports and the worker URL for offline use.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const modules=['icons','world','evolution','art','chart','data','view','transplant','worker','specimens','lab','panels','main']
const sources=modules.map(name=>['./'+name+'.js',read('src/'+name+'.js')])
const code=`<script type="module">
const urls=new Map()
for(const [name,module] of ${JSON.stringify(sources).replaceAll('<','\\u003c')}){
  const js=module.replace(/(['"])(\\.\\/[a-z]+\\.js)\\1/g,(_,quote,id)=>{
    if(!urls.has(id))throw Error('Unresolved module '+id)
    return JSON.stringify(urls.get(id))
  })
  urls.set(name,URL.createObjectURL(new Blob([js],{type:'text/javascript'})))
}
await import(urls.get('./main.js'))
</script>`
const html=read('index.html')
  .replaceAll('mark.svg','data:image/svg+xml;base64,'+Buffer.from(read('mark.svg')).toString('base64'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('<script type="module" src="src/main.js"></script>',()=>code)
mkdirSync(new URL('../dist/',import.meta.url),{recursive:true})
writeFileSync(new URL('../dist/GENESIS.html',import.meta.url),html)
console.log('Built dist/GENESIS.html')
