import {World,settings,defaults,presets,kinds,genes,stats} from './world.js'
import {snapshot,restore,samples,csv} from './data.js'
import {icon} from './icons.js'
import {plot} from './chart.js'

const dialog=document.querySelector('dialog')
const $=s=>dialog.querySelector(s)
const titles={
  family:['dna','追溯家系'],help:['help','操作指南'],archive:['archive','世界存档'],new:['plus','新建世界'],
  reset:['reset','重置世界'],params:['sliders','环境参数'],analysis:['chart','演化分析'],
  log:['log','事件日志'],compare:['flask','对照实验']
}
const defs={
  light:'荧光藻的能量输入，同类密集时会互相遮光。',
  supply:'控制营养粒子与碎屑生成，不含死亡残留。',
  mutation:'每项遗传性状在分裂时独立尝试变异的概率。',
  cost:'基础代谢倍率。高游速、远感知和厚护甲增加开销。',
  attack:'每次咬取的能量倍率。设为 0 会停止追猎。',
  sharing:'亲属间转移的能量倍率，转移损耗为 6%。'
}
const save=(id,label)=>`<button class="secondary" id="${id}">${icon('save',16)}${label}</button>`
const cancel='<button type="button" class="secondary" data-close>取消</button>'
const dot=(name,color)=>`<span class="label" style="--tone:${color}">${name}</span>`
const legend=series=>series.map(({name,color})=>dot(name,color)).join('')
const step=t=>'T '+String(t).padStart(6,'0')
const chart=`<div class="largeplot"><canvas id="graph"></canvas><div id="cross" hidden></div></div>
  <div class="row" id="axis"></div><div id="legend"></div>`
const fileName=w=>'genesis-'+w.seed+'-'+w.t
function download(text,type,name){
  const url=URL.createObjectURL(new Blob([text],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function timeline(times,series){
  const canvas=$('#graph')
  plot(canvas,series)
  $('#axis').innerHTML='<span>'+step(times[0])+'</span><span>'+step(times.at(-1))+'</span>'
  $('#legend').innerHTML=legend(series)
  const cursor=$('#cross')
  cursor.hidden=true
  canvas.onpointermove=e=>{
    const px=e.clientX-canvas.getBoundingClientRect().left
    const u=Math.min(1,Math.max(0,(px-40)/(canvas.clientWidth-46)))
    const i=Math.round(u*(times.length-1))
    cursor.hidden=false
    cursor.style.left=40+u*(canvas.clientWidth-46)+'px'
    $('#legend').innerHTML=step(times[i])+series.map(({name,color,values})=>dot(name+' '+Number(values[i].toFixed(3)),color)).join('')
  }
  canvas.onpointerleave=()=>{cursor.hidden=true;$('#legend').innerHTML=legend(series)}
}
function analyze(w){
  const rows=samples(w),s=rows.at(-1)
  const metrics=[['存活家系',s.families],['历史最高代',w.high],['出生',s.births],['死亡',s.deaths],
    ['变异位点',s.mutations],['亲缘互助',s.gifts],['捕食次数',s.bites],['多样性 / bit',s.entropy.toFixed(2)]]
  $('#content').innerHTML=`<p>${presets[w.preset].name}　·　种子 ${w.seed}　·　${step(w.t)}　·　打开面板时暂停</p>
    <div class="metrics">${metrics.map(([key,v])=>`<div>${key}<b>${v}</b></div>`).join('')}</div>
    <div class="seg" id="metric"><button class="on">种群数量</button><button>平均性状</button><button>存活家系</button></div>
    ${chart}
    <h3>当前性状均值</h3>
    <table><thead><tr><th>种群</th>${Object.values(genes).map(n=>'<th>'+n+'</th>').join('')}</tr></thead>
    <tbody>${kinds.map(({name,color},k)=>{
      const group=w.agents.filter(a=>a.k===k)
      return `<tr><td>${dot(name,color)}</td>${Object.keys(genes).map(g=>`<td>${group.length?(group.reduce((sum,a)=>sum+a.g[g],0)/group.length).toFixed(2):'—'}</td>`).join('')}</tr>`
    }).join('')}</tbody></table>
    <p>每 20 步采样一次，保留最近 1,200 个样本及当前值。平均性状按存活个体计算。多样性为四类占比的香农熵，范围 0–2 bit。</p>
    <div class="actions">${save('csv','导出 CSV')}<button class="primary" data-page="compare">${icon('flask')}对照实验</button></div>`
  const tabs=[...$('#metric').children]
  let active=0
  function draw(){
    const series=active===0?kinds.map(({name,color},i)=>({name,color,values:rows.map(s=>s.counts[i])})):
      active===1?Object.entries(genes).map(([key,name],i)=>({name,color:kinds[i].color,values:rows.map(s=>s.means[key])})):
        [{name:'存活家系',color:'#59efc1',values:rows.map(s=>s.families)}]
    timeline(rows.map(s=>s.t),series)
  }
  tabs.forEach((b,i)=>b.onclick=()=>{
    active=i;tabs.forEach(btn=>btn.classList.toggle('on',btn===b));draw()
  })
  $('#csv').onclick=()=>download(csv(rows),'text/csv',fileName(w)+'.csv')
  draw()
  return draw
}
function logs(w){
  const types={world:'世界',edit:'干预',birth:'繁衍',death:'灭绝',aid:'互助',mutate:'变异'}
  $('#content').innerHTML=`<div class="row"><p>最近 250 条关键事件</p>
    <select aria-label="日志类型" id="logType"><option value="">全部事件</option>
    ${Object.entries(types).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></div>
    <ul id="events"></ul>`
  const list=$('#events')
  function render(){
    list.replaceChildren()
    for(const item of w.log){
      if($('#logType').value&&$('#logType').value!==item.type)continue
      const li=document.createElement('li')
      li.innerHTML=`<time>${step(item.t)}</time><small class="${item.type}">${types[item.type]}</small><span></span>`
      li.lastChild.textContent=item.text
      list.appendChild(li)
    }
    if(!list.children.length)list.textContent='暂无此类事件'
  }
  $('#logType').onchange=render
  render()
}
function archive(w,replace){
  const key='genesis.slot.v2'
  let slot=null,local=true
  try{
    const data=localStorage.getItem(key)
    if(data)slot=restore(data)
  }catch{local=false}
  $('#content').innerHTML=`<h3>当前世界</h3>
    <p>${presets[w.preset].name} · 种子 ${w.seed} · ${step(w.t)} · ${w.agents.length} 个生命</p>
    <div class="actions">${save('json','下载 JSON')}<button class="primary" id="save">保存到浏览器</button></div>
    <hr><h3>恢复世界</h3>
    <p id="slot"></p><p>恢复会替换当前世界，并在存档时刻暂停。刷新页面不会自动保存。</p>
    <div class="actions"><input type="file" id="file" accept=".json" hidden><button class="secondary" id="open">${icon('upload',16)}导入 JSON</button><button id="load" class="primary">读取存档</button></div>
    <p id="msg" role="status"></p>`
  const display=()=>{
    $('#slot').textContent=slot?`本地存档 · ${presets[slot.preset].name} · 种子 ${slot.seed} · ${step(slot.t)}`:local?'此浏览器暂无存档':'本地存档不可用，请使用 JSON 文件。'
    $('#load').disabled=!slot
    $('#save').disabled=!local
    $('#save').textContent=slot?'覆盖本地存档':'保存到浏览器'
  }
  display()
  $('#save').onclick=()=>{
    if(slot&&!confirm('确定覆盖此浏览器中的已有存档？'))return
    try{
      const json=snapshot(w)
      localStorage.setItem(key,json)
      slot=restore(json)
      display()
      $('#msg').textContent='已保存到此浏览器。'
    }catch{$('#msg').textContent='本地空间不足或不可用，请下载 JSON。'}
  }
  $('#json').onclick=()=>download(snapshot(w),'application/json',fileName(w)+'.json')
  $('#load').onclick=()=>replace(slot,true)
  $('#open').onclick=()=>$('#file').click()
  const input=$('#file')
  input.onchange=async()=>{
    const file=input.files[0]
    if(!file)return
    try{
      if(file.size>4e6)throw Error()
      const loaded=restore(await file.text())
      if(input.isConnected&&dialog.open)replace(loaded,true)
    }catch{
      if(input.isConnected)$('#msg').textContent='无法读取存档，请选择有效的 GENESIS JSON 文件。'
    }
    input.value=''
  }
}
function start(w,replace,reset){
  let chosen=w.preset
  if(reset){
    $('#content').innerHTML=`<p>以种子 ${w.seed} 重建「${presets[chosen].name}」，从第 0 步重新运行。参数将恢复至初始值，未保存的进度会丢失。</p>
      <div class="actions">${cancel}<button class="primary" id="restart">确认重置</button></div>`
    $('#restart').onclick=()=>replace(new World(w.seed,chosen))
    return
  }
  $('#content').innerHTML=`<div class="presets">${presets.map(({name,desc},i)=>`
    <button class="${i===chosen?'on':''}"><span>${name}</span><p>${desc}</p></button>`).join('')}</div>
    <form><label for="newSeed">世界种子</label><div class="row"><input id="newSeed" required type="number" min="0" max="4294967295" value="${w.seed}">
    <button class="secondary" type="button" aria-label="随机种子" id="shuffle">${icon('shuffle')}</button></div>
    <p>相同种子和世界在相同设置下可重复运行。新建会替换当前世界，请先保存需要的进度。</p>
    <div class="actions">${cancel}<button class="primary">创建并运行</button></div></form>`
  const choices=[...$('.presets').children]
  choices.forEach((b,i)=>b.onclick=()=>{chosen=i;choices.forEach(x=>x.classList.toggle('on',x===b))})
  $('#shuffle').onclick=()=>$('#newSeed').value=Math.floor(Math.random()*1000000)
  $('form').onsubmit=e=>{e.preventDefault();replace(new World(+$('#newSeed').value,chosen))}
}
function parameters(w,slider,quick){
  $('#content').innerHTML=`<div class="params-grid"></div>
    <div class="actions"><button class="text-btn" id="defaults">还原预设</button>${cancel}<button class="primary" id="apply">应用参数</button></div>`
  const fill=p=>$('.params-grid').innerHTML=Object.keys(settings).map(key=>`<div>${slider(key,'p',p[key])}<p>${defs[key]}</p></div>`).join('')
  fill(w.p)
  $('#defaults').onclick=()=>fill({...defaults,...presets[w.preset].config})
  $('#apply').onclick=()=>{
    for(const k of Object.keys(settings))w.set(k,+$('#p-'+k).value)
    quick();dialog.close()
  }
}
function guide(){
  $('#content').innerHTML=`<article>
    <h3>第一次观察</h3>
    <p>选择箭头，点击生命体读取能量、家系和遗传性状。点击「跟随个体」可放大追踪。拖动画面平移，滚轮或双指缩放，点击缩放百分比复位。世界的左右与上下相连。</p>
    <p>默认首屏从实际运行的第 2,400 步开始。1× 每模拟秒为 20 步，重置从第 0 步开始。概览中最高世代指在世个体。点击种群行可单独高亮。手机上点击左下角生命总数打开面板。</p>
    <h3>谁在吃什么</h3>
    ${kinds.map(k=>`<p>${dot(k.name,k.color)}　${k.diet}。</p>`).join('')}
    <p>达到 122 能量且冷却结束后，个体消耗 10 点并与子代平分剩余能量。子代可能变异。近亲可让渡能量。饥饿或寿命耗尽会死亡，不会自动补种。容量上限为 360 个。</p>
    <h3>干预与记录</h3>
    <p>左侧工具依次为观察、平移、引入指定类群、投放两种资源和局部冲击。冲击令范围内个体损失 75% 能量。白色点状背景只表示悬浮物，尺度 u 为虚拟距离。</p>
    <p>「对照实验」从当前时刻复制两个独立世界，在其中一个改变一项条件。不会改写主世界。需要保留进度时请打开右上方存档。</p>
    <h3>快捷键</h3><p>空格 播放 / 暂停　·　句点 单步　·　1–5 工具　·　F 沉浸模式　·　Esc 返回</p>
  </article>`
}
function family(w,id){
  const agent=w.agents.find(a=>a.id===id)
  if(!agent){$('#content').textContent='所选个体已死亡';return}
  const line=w.lineage(agent),living=w.agents.filter(a=>a.family===agent.family)
  const alive=new Set(living.map(a=>a.id)),keys=Object.keys(genes)
  $('#content').innerHTML=`<h3>${dot(kinds[agent.k].name,kinds[agent.k].color)} #${id}　·　家系 #${agent.family}</h3>
    <p>同一家系仍有 ${living.length} 个个体，最高在世代数为 ${Math.max(...living.map(a=>a.gen))}。下表从所选个体追溯直系祖先，绿色数值表示相对亲代发生变异。</p>
    <table class="lineage"><thead><tr><th>代 / 编号</th><th>出现步</th>${Object.values(genes).map(name=>'<th>'+name+'</th>').join('')}</tr></thead>
    <tbody>${line.map(({id,gen,t,g},i)=>`<tr><td>${gen} / #${id}${alive.has(id)?' ●':''}</td><td>${t}</td>${keys.map(k=>
      `<td class="${line[i+1]&&line[i+1].g[k]!==g[k]?'changed':''}">${g[k].toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p>● 表示仍存活。保留最近 3,000 个个体的出生信息。${line.at(-1)?.parent===0?'已追溯至创始个体。':'更早的记录已超出保留范围。'}</p>`
}

let worker=null
function experiment(w,slider){
  const start=stats(w)
  $('#content').innerHTML=`<p>从 ${step(w.t)} 复制两个世界。A 保持当前规则，B 只改变下方一项。主世界将暂停，关闭此窗口会结束实验。</p>
    <div id="setup">
      <div class="row">
      <label>干预条件 <select id="factor">${Object.entries(settings).map(([key,s])=>`<option value="${key}">${s.name}</option>`).join('')}</select></label>
      <label>推演时长 <select id="length"><option value="1200">1,200 步</option><option value="3000">3,000 步</option><option value="6000">6,000 步</option></select></label>
      </div>
      <div id="treat"></div>
      <div class="actions"><span class="muted" id="baseline"></span><button class="primary" id="run">${icon('play',16)}运行对照</button></div>
    </div><div id="results" role="status" hidden></div>`
  const factor=$('#factor'),result=$('#results')
  const setup=()=>{
    const key=factor.value,spec=settings[key]
    const proposed=Math.max(spec.min??0,Math.floor(w.p[key]*.5))
    $('#treat').innerHTML=slider(key,'b',proposed===w.p[key]?spec.init:proposed)+`<p>${defs[key]}</p>`
    $('#baseline').textContent='A 组当前值 '+w.p[key]+'%'
    const check=()=>$('#run').disabled=+$('#treat input').value===w.p[key]
    $('#treat input').oninput=check
    check()
  }
  setup();factor.onchange=setup
  let redraw
  $('#run').onclick=()=>{
    const key=factor.value,value=+$('#treat input').value,ticks=+$('#length').value
    const name=settings[key].name
    $('#setup').hidden=true;result.hidden=false
    result.innerHTML='<h3 id="progress">推演中 · 0%</h3><progress max="100" value="0"></progress>'
    const failed=()=>{
      worker?.terminate();worker=null
      result.textContent='当前环境无法运行实验线程，请通过本地 HTTP 服务器启动。'
      $('#setup').hidden=false
    }
    try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})}
    catch{failed();return}
    worker.onerror=failed
    worker.onmessage=({data})=>{
      if(!data.result){
        $('#progress').textContent='推演中 · '+data.progress+'%'
        $('progress').value=data.progress
        return
      }
      worker.terminate();worker=null
      const [a,b]=data.result.map(arm=>arm.rows)
      const diets=data.result.map(arm=>arm.intake)
      const income=(d,i)=>d.steps?((i===3?d.gain.reduce((a,b)=>a+b,0):d.gain[i])*100/d.steps).toFixed(2):'—'
      const series=[a,b].map((rows,i)=>({name:(i?'B 组 '+value:'A 组 '+w.p[key])+'%',color:i?'#bd98ff':'#59efc1',values:rows.map(s=>s.n)}))
      const metrics=[['生命总数',s=>s.n],...kinds.map(({name},k)=>[name,s=>s.counts[k]]),
        ['存活家系',s=>s.families],['新增互助',s=>s.gifts-start.gifts],['新增死亡',s=>s.deaths-start.deaths]]
      result.innerHTML=`<h3>${name} · 生命总数随时间变化</h3>${chart}
        <table><thead><tr><th>终点指标</th><th>A 组</th><th>B 组</th><th>B − A</th></tr></thead>
        <tbody>${metrics.map(([label,f])=>{
          const x=f(a.at(-1)),y=f(b.at(-1))
          return `<tr><td>${label}</td><td>${x}</td><td>${y}</td><td>${y>x?'+':''}${y-x}</td></tr>`
        }).join('')}</tbody></table>
        <details id="diet"><summary>捕食收入 · 按猎物查看</summary>
          <p>按每 100 个捕食者存活步计算实际摄入的能量，扣除转化损失和超出容量的部分。无捕食者时显示横线。</p>
          <table><thead><tr><th>能量来源</th><th>A 组</th><th>B 组</th></tr></thead>
          <tbody>${[...kinds.slice(0,3).map(k=>dot(k.name,k.color)),'总收入'].map((name,i)=>
            `<tr><td>${name}</td><td>${income(diets[0],i)}</td><td>${income(diets[1],i)}</td></tr>`).join('')}
          <tr><td>捕食者存活步</td><td>${diets[0].steps}</td><td>${diets[1].steps}</td></tr></tbody></table>
          <div class="actions">${save('dietcsv','导出摄入量')}</div>
        </details>
        <p>这是一组配对轨迹，随机数的使用顺序会随事件分歧。请用其他种子重复检验。</p>
        <div class="actions">${save('paircsv','导出 CSV')}<button id="again" class="primary">再次实验</button></div>`
      redraw=()=>timeline(a.map(s=>s.t),series)
      redraw()
      $('#again').onclick=()=>{redraw=null;result.hidden=true;$('#setup').hidden=false}
      $('#dietcsv').onclick=()=>{
        const lines=['arm,'+key+',start,end,hunter_steps,bites_green,bites_blue,bites_violet,gain_green,gain_blue,gain_violet']
        diets.forEach((d,i)=>lines.push([i?'B':'A',i?value:w.p[key],w.t,w.t+ticks,d.steps,...d.bites,...d.gain].join(',')))
        download(lines.join('\n'),'text/csv',fileName(w)+'-'+key+'-diet.csv')
      }
      $('#paircsv').onclick=()=>{
        const lines=['arm,'+key+','+csv(a).split('\n')[0]]
        for(const [group,p,rows] of [['A',w.p[key],a],['B',value,b]])
          lines.push(...csv(rows).split('\n').slice(1).map(l=>[group,p,l].join(',')))
        download(lines.join('\n'),'text/csv',fileName(w)+'-'+key+'.csv')
      }
    }
    worker.postMessage({json:snapshot(w),key,value,ticks})
  }
  return ()=>redraw?.()
}
export function setupPanels({current,focused,replace,slider,quick,refresh}){
  let redraw
  function open(page){
    if(page==='home'){dialog.close();return}
    const w=current(),[svg,title]=titles[page]
    worker?.terminate();worker=null;redraw=null
    dialog.dataset.page=page
    dialog.innerHTML=`<div class="dialogHead"><h2 id="title">${icon(svg,21)}${title}</h2>
      <button class="icon" aria-label="关闭" data-close>${icon('close')}</button></div><div id="content"></div>`
    if(!dialog.open)dialog.showModal()
    if(page==='help')guide()
    if(page==='family')family(w,focused())
    if(page==='reset'||page==='new')start(w,replace,page==='reset')
    if(page==='params')parameters(w,slider,quick)
    if(page==='log')logs(w)
    if(page==='archive')archive(w,replace)
    if(page==='analysis')redraw=analyze(w)
    if(page==='compare')redraw=experiment(w,slider)
    dialog.scrollTop=0
    document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.page===page))
  }
  window.addEventListener('resize',()=>{if(dialog.open)redraw?.()})
  dialog.onclose=()=>{
    worker?.terminate();worker=null;redraw=null
    document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.page==='home'))
    dialog.replaceChildren();refresh()
  }
  document.addEventListener('click',e=>{
    if(e.target===dialog||e.target.closest('[data-close]'))dialog.close()
    const btn=e.target.closest('button[data-page]')
    if(btn)open(btn.dataset.page)
  })
}
