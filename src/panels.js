import {OPEN,createWorld,phenotype,appearance,tint,colors,sources,resources,traits} from './evolution.js'
import {evolutionAnalysis,groupMap,brainLab,gardenLab,specimenLab} from './lab.js'
import {specimens} from './specimens.js'
import {settings,defaults,presets,kinds,genes,stats} from './world.js'
import {snapshot,restore,samples,csv} from './data.js'
import {icon} from './icons.js'
import {plot} from './chart.js'

const dialog=document.querySelector('dialog')
const $=s=>dialog.querySelector(s)
const titles={
  library:['archive','实验样本'],sampleBrain:['activity','样本神经响应'],sampleGarden:['flask','样本移植实验'],
  garden:['flask','移植实验'],map:['dna','分化图谱'],brain:['activity','神经响应实验'],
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
const openDefs={
  ...defs,
  light:'采光份额和局部光照共同决定收入，附近个体会遮光。',
  mutation:'每次分裂时，运动性状与资源调整各自的变异概率。每条神经连接的尝试概率为此值的 1/6。',
  attack:'流向为负时，从接触个体抽取能量的强度。设为 0 可单独关闭。',
  sharing:'流向为正时，向接触个体传递能量的强度。与家系无关。',
  memory:'控制器读取自身上一步输出的倍率。设为 0 切断神经反馈。',
  signal:'读取近邻信号的倍率。设为 0 时保留发送成本，接收输入归零。'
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
  if(w.open)Object.assign(types,{death:'死亡',aid:'交换'})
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
    $('#restart').onclick=()=>replace(createWorld(w.seed,chosen))
    return
  }
  $('#content').innerHTML=`<div class="presets">${presets.map(({name,desc},i)=>`
    <button data-preset="${i}" class="${i===chosen?'on':''}"><span>${name}</span><p>${i===OPEN?"开放演化 · ":"经典 · "}${desc}</p></button>`).join('')}</div>
    <form><label for="newSeed">世界种子</label><div class="row"><input id="newSeed" required type="number" min="0" max="4294967295" value="${w.seed}">
    <button class="secondary" type="button" aria-label="随机种子" id="shuffle">${icon('shuffle')}</button></div>
    <p>相同种子和世界在相同设置下可重复运行。新建会替换当前世界，请先保存需要的进度。</p>
    <label class="initialPause"><input id="startPaused" type="checkbox">在第 0 步暂停，先设置实验条件</label>
    <div class="actions">${cancel}<button class="primary">创建并运行</button></div></form>`
  const choices=[...$('.presets').children]
  choices.forEach((b,i)=>b.onclick=()=>{chosen=i;choices.forEach(x=>x.classList.toggle('on',x===b))})
  $('#shuffle').onclick=()=>$('#newSeed').value=Math.floor(Math.random()*1000000)
  $('#startPaused').onchange=e=>$('form .primary').textContent=e.target.checked?'创建并暂停':'创建并运行'
  $('form').onsubmit=e=>{e.preventDefault();replace(createWorld(+$('#newSeed').value,chosen),$('#startPaused').checked)}
}
function parameters(w,slider,quick){
  const config=w.rules??settings,info=w.open?openDefs:defs
  $('#content').innerHTML=`<div class="params-grid"></div>
    <div class="actions"><button class="text-btn" id="defaults">还原预设</button>${cancel}<button class="primary" id="apply">应用参数</button></div>`
  const fill=p=>$('.params-grid').innerHTML=Object.keys(config).map(key=>`<div>${slider(key,'p',p[key])}<p>${info[key]}</p></div>`).join('')
  fill(w.p)
  $('#defaults').onclick=()=>fill({...defaults,...presets[w.preset].config})
  $('#apply').onclick=()=>{
    for(const k of Object.keys(config))w.set(k,+$('#p-'+k).value)
    quick();dialog.close()
  }
}
function guide(w){
  $('#content').innerHTML=`<article>
    <h3>第一次观察</h3>
    <p>选择箭头，点击生命体读取能量、家系和遗传性状。点击「跟随个体」可放大追踪。拖动画面平移，滚轮或双指缩放，点击缩放百分比复位。世界的左右与上下相连。</p>
    <p>首次打开会加速推演，操作可提前结束加速。共祖之海推进 3,200 步，经典入口推进 2,400 步。1× 每模拟秒为 20 步，重置或新建从第 0 步开始。最高世代只计算在世个体。手机上点击左下角生命总数打开面板。</p>
    ${w.open?`<h3>从共同祖先开始</h3>
    <p>90 个初始副本有相同的投入份额，神经连接全部为零。初始差异来自位置、朝向、能量和年龄。子代可重新分配采光、绿粒、碎屑与接触投入，也能改变控制器权重。</p>
    <p>形状和颜色展示最高投入项，不会指定食性。点击「分化图谱」改变基因距离阈值，点击个体后打开「神经响应」试算。图中的基因簇不能当作物种。</p>
    <p>点击「移植实验」可把个体基因移到两个新水域，与祖先或同体征零连接副本同场竞争。每个水域再交换起点，比较四次终点人数。</p>
    <p>「演化分析」里的「实验样本」收录了 8 个独立世界的 16 个真实模拟记录。可以对样本做试算或移植，也可以点选「引入此样本」，在当前世界暂停时指定一个投放位置。</p>
    <h3>信号与接触</h3>
    <p>控制器读取局部感知和上一步输出。相遇时负流向可以抽取，正流向可以外送。「信号与交换」视图中，红线表示抽取，黄线表示外送，青色和紫色扩散环分别表示正负信号。不能仅凭转移或信号判定合作或智能。</p>
    <p>可以通过「新建世界」切换到四个经典预设。</p>`:`
    <h3>谁在吃什么</h3>
    ${kinds.map(k=>`<p>${dot(k.name,k.color)}　${k.diet}。</p>`).join('')}
    `}
    <p>达到 122 能量且冷却结束后，个体消耗 10 点并与子代平分剩余能量。子代可能变异。饥饿或寿命耗尽会死亡，不会自动补种。容量上限为 360 个。</p>
    <h3>干预与记录</h3>
    <p>左侧工具依次为观察、平移、引入生命、投放两种资源和局部冲击。冲击令范围内个体损失 75% 能量。白色点状背景只表示悬浮物，尺度 u 为虚拟距离。</p>
    <p>「对照实验」从当前时刻复制两个独立世界，在其中一个改变一项条件。不会改写主世界。需要保留进度时请打开右上方存档。</p>
    <h3>快捷键</h3><p>空格 播放 / 暂停　·　句点 单步　·　1–5 工具　·　F 沉浸模式　·　Esc 返回</p>
  </article>`
}
function family(w,id){
  const agent=w.agents.find(a=>a.id===id)
  if(!agent){$('#content').textContent='所选个体已死亡';return}
  const line=w.lineage(agent),living=w.agents.filter(a=>a.family===agent.family)
  const alive=new Set(living.map(a=>a.id)),keys=w.open?resources:Object.keys(genes)
  const who=w.open?dot(appearance[phenotype(agent)],tint(agent)):dot(kinds[agent.k].name,kinds[agent.k].color)
  $('#content').innerHTML=`<h3>${who} #${id}　·　家系 #${agent.family}</h3>
    <p>同一家系仍有 ${living.length} 个个体，最高在世代数为 ${Math.max(...living.map(a=>a.gen))}。下表从所选个体追溯直系祖先，绿色数值表示相对亲代发生变异。</p>
    <table class="lineage"><thead><tr><th>代 / 编号</th><th>${w.open?'连接变异':'出现步'}</th>${keys.map(k=>'<th>'+(w.open?traits:genes)[k]+'</th>').join('')}</tr></thead>
    <tbody>${line.map(({id,gen,t,g,edits},i)=>`<tr><td>${gen} / #${id}${alive.has(id)?' ●':''}</td><td>${w.open?edits:t}</td>${keys.map(k=>
      `<td class="${line[i+1]&&line[i+1].g[k]!==g[k]?'changed':''}">${g[k].toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p>● 表示仍存活。保留最近 3,000 个个体的出生信息。${line.at(-1)?.parent===0?'已追溯至创始个体。':'更早的记录已超出保留范围。'}</p>`
}

let worker=null
function runWorker(payload,failed,complete){
  try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})}
  catch{failed();return}
  const active=worker
  active.onerror=()=>{
    if(active!==worker)return
    active.terminate();worker=null
    failed()
  }
  active.onmessage=({data})=>{
    if(active!==worker)return
    if(!data.result){
      $('#progress').textContent='推演中 · '+data.progress+'%'
      $('progress').value=data.progress
      return
    }
    active.terminate();worker=null
    complete(data.result)
  }
  active.postMessage(payload)
}
function experiment(w,slider){
  const config=w.rules??settings,info=w.open?openDefs:defs
  const start=stats(w)
  $('#content').innerHTML=`<p>从 ${step(w.t)} 复制两个世界。A 保持当前规则，B 只改变下方一项。主世界将暂停，关闭此窗口会结束实验。</p>
    <div id="setup">
      <div class="row">
      <label>干预条件 <select id="factor">${Object.entries(config).map(([key,s])=>`<option value="${key}">${s.name}</option>`).join('')}</select></label>
      <label>推演时长 <select id="length"><option value="1200">1,200 步</option><option value="3000">3,000 步</option><option value="6000">6,000 步</option></select></label>
      </div>
      <div id="treat"></div>
      <div class="actions"><span class="muted" id="baseline"></span><button class="primary" id="run">${icon('play',16)}运行对照</button></div>
    </div><div id="results" role="status" hidden></div>`
  const factor=$('#factor'),result=$('#results')
  const setup=()=>{
    const key=factor.value,spec=config[key]
    const proposed=Math.max(spec.min??0,Math.floor(w.p[key]*.5))
    $('#treat').innerHTML=slider(key,'b',proposed===w.p[key]?spec.init:proposed)+`<p>${info[key]}</p>`
    $('#baseline').textContent='A 组当前值 '+w.p[key]+'%'
    const check=()=>$('#run').disabled=+$('#treat input').value===w.p[key]
    $('#treat input').oninput=check
    check()
  }
  setup();factor.onchange=setup
  let redraw
  $('#run').onclick=()=>{
    const key=factor.value,value=+$('#treat input').value,ticks=+$('#length').value
    const name=config[key].name
    $('#setup').hidden=true;result.hidden=false
    result.innerHTML='<h3 id="progress">推演中 · 0%</h3><progress max="100" value="0"></progress>'
    const failed=()=>{
      result.textContent='当前环境无法运行实验线程，请通过本地 HTTP 服务器启动。'
      $('#setup').hidden=false
    }
    runWorker({json:snapshot(w),key,value,ticks},failed,arms=>{
      const [a,b]=arms.map(arm=>arm.rows)
      const diets=arms.map(arm=>arm.intake)
      const income=(d,i)=>d.steps?((i===3?d.gain.reduce((a,b)=>a+b,0):d.gain[i])*100/d.steps).toFixed(2):'—'
      const series=[a,b].map((rows,i)=>({name:(i?'B 组 '+value:'A 组 '+w.p[key])+'%',color:i?'#bd98ff':'#59efc1',values:rows.map(s=>s.n)}))
      const metrics=w.open?[
        ['生命总数',s=>s.n],['基因簇',s=>s.clusters],['存活家系',s=>s.families],['新增抽取',s=>s.bites-start.bites],
        ['新增外送',s=>s.gifts-start.gifts],['新增反向外送',s=>s.replies-start.replies],['新增致死抽取',s=>s.kills-start.kills]
      ]:[['生命总数',s=>s.n],...kinds.map(({name},k)=>[name,s=>s.counts[k]]),
        ['存活家系',s=>s.families],['新增互助',s=>s.gifts-start.gifts],['新增死亡',s=>s.deaths-start.deaths]]
      result.innerHTML=`<h3>${name} · 生命总数随时间变化</h3>${chart}
        <table><thead><tr><th>终点指标</th><th>A 组</th><th>B 组</th><th>B − A</th></tr></thead>
        <tbody>${metrics.map(([label,f])=>{
          const x=f(a.at(-1)),y=f(b.at(-1))
          return `<tr><td>${label}</td><td>${x}</td><td>${y}</td><td>${y>x?'+':''}${y-x}</td></tr>`
        }).join('')}</tbody></table>
        ${w.open?`<details id="diet"><summary>实验期间 · 各来源摄入量</summary>
          <p>仅计算两组开始推演后实际获得的能量。累计摄入受个体数量影响。</p>
          <table><thead><tr><th>来源</th><th>A 组</th><th>B 组</th></tr></thead>
          <tbody>${sources.map((name,i)=>`<tr><td>${dot(name,colors[i])}</td>${[a,b].map(rows=>`<td>${(rows.at(-1).income[i]-start.income[i]).toFixed(1)}</td>`).join('')}</tr>`).join('')}</tbody></table>
          <div class="actions">${save('dietcsv','导出摄入量')}</div></details>`:`
        <details id="diet"><summary>捕食收入 · 按猎物查看</summary>
          <p>按每 100 个捕食者存活步计算实际摄入的能量，扣除转化损失和超出容量的部分。无捕食者时显示横线。</p>
          <table><thead><tr><th>能量来源</th><th>A 组</th><th>B 组</th></tr></thead>
          <tbody>${[...kinds.slice(0,3).map(k=>dot(k.name,k.color)),'总收入'].map((name,i)=>
            `<tr><td>${name}</td><td>${income(diets[0],i)}</td><td>${income(diets[1],i)}</td></tr>`).join('')}
          <tr><td>捕食者存活步</td><td>${diets[0].steps}</td><td>${diets[1].steps}</td></tr></tbody></table>
          <div class="actions">${save('dietcsv','导出摄入量')}</div>
        </details>`}
        <p>这是一组配对轨迹，随机数的使用顺序会随事件分歧。请用其他种子重复检验。</p>
        <div class="actions">${save('paircsv','导出 CSV')}<button id="again" class="primary">再次实验</button></div>`
      redraw=()=>timeline(a.map(s=>s.t),series)
      redraw()
      $('#again').onclick=()=>{redraw=null;result.hidden=true;$('#setup').hidden=false}
      $('#dietcsv').onclick=()=>{
        if(w.open){
          const lines=['arm,'+key+',start,end,solar,green,amber,draw']
          for(const [group,p,rows] of [['A',w.p[key],a],['B',value,b]]){
            lines.push([group,p,w.t,w.t+ticks,...rows.at(-1).income.map((v,i)=>v-start.income[i])].join(','))
          }
          download(lines.join('\n'),'text/csv',fileName(w)+'-'+key+'-income.csv')
          return
        }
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
    })
  }
  return ()=>redraw?.()
}
export function setupPanels({current,focused,replace,slider,quick,refresh,locate,introduce}){
  let redraw,sample=specimens[0]
  function open(page){
    if(page==='home'){dialog.close();return}
    const w=current(),[svg,title]=titles[page]
    worker?.terminate();worker=null;redraw=null
    dialog.dataset.page=page
    dialog.innerHTML=`<div class="dialogHead"><h2 id="title">${icon(svg,21)}${title}</h2>
      <button class="icon" aria-label="关闭" data-close>${icon('close')}</button></div><div id="content"></div>`
    if(!dialog.open)dialog.showModal()
    if(page==='help')guide(w)
    if(page==='map')redraw=groupMap(w,locate)
    if(page==='library')specimenLab(specimens,sample,a=>sample=a,introduce)
    if(page==='sampleBrain')brainLab(sample)
    if(page==='sampleGarden'||page==='garden'){
      const agent=page==='sampleGarden'?sample:w.agents.find(a=>a.id===focused())
      redraw=gardenLab(w,agent,{timeline,chart,download,runWorker})
    }
    if(page==='brain')brainLab(w.agents.find(a=>a.id===focused()))
    if(page==='family')family(w,focused())
    if(page==='reset'||page==='new')start(w,replace,page==='reset')
    if(page==='params')parameters(w,slider,quick)
    if(page==='log')logs(w)
    if(page==='archive')archive(w,replace)
    if(page==='analysis')redraw=w.open?evolutionAnalysis(w,{timeline,chart,download}):analyze(w)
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
