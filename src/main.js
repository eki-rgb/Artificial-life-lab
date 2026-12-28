import {Evolution,traits,phenotype,appearance,tint} from './evolution.js'
import {World,W,H,HZ,presets,kinds,settings,stats,genes,actions,LIMIT,reach,velocity} from './world.js'
import {View} from './view.js'
import {microbe} from './art.js'
import {icon} from './icons.js'
import {plot} from './chart.js'
import {setupPanels} from './panels.js'

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const text=(s,v)=>{const el=$(s);if(el&&el.textContent!==String(v))el.textContent=v}
const pad=(n,d=4)=>String(n).padStart(d,'0')
const sea=$('#sea'),body=document.body,view=new View(sea)
let world=new URLSearchParams(location.search).has('classic')?new World():new Evolution(),paused=false,speed=1,last=0,acc=0,nextUpdate=0,seedKind=0,dirty=true
const layers={normal:['layers','标准视图'],trails:['trails','运动轨迹'],energy:['bolt','能量视图']}
const tools={select:'观察个体',hand:'拖动镜头',seed:'引入生命',feed:'投放养分',clear:'局部冲击'}
const portraits=[...kinds,null].map((_,k)=>{
  const c=document.createElement('canvas')
  c.width=c.height=180
  c.getContext('2d').drawImage(microbe(k),0,0,180,180)
  return c.toDataURL()
})
for(const el of $$('[data-i]'))el.outerHTML=icon(el.dataset.i)
function modeControls(){
  const open=world.open
  body.classList.toggle('common',!!open)
  text('#groupLabel',open?'基因簇':'存活种群')
  text('#shapeLabel',open?'投入偏好':'种群分布')
  $('#mapBtn').hidden=!open
  const labels=open?appearance.map((name,i)=>({
    name,color:kinds[i]?.color??'#b5f5ff',
    diet:'按照最高投入份额着色，不参与个体决策'
  })):kinds
  $('#species').innerHTML=labels.map(({name,color,diet},k)=>`
    <button class="species" data-k="${k}" style="--tone:${color}" data-tip="高亮${name} · ${diet}">
      <img src="${portraits[k]}" alt="">${name}<div class="track"><span></span></div><b></b><small></small>
    </button>`).join('')
  if(open)layers.exchange=['link','信号与交换']
  else delete layers.exchange
  $('#layerMenu').innerHTML=Object.entries(layers).map(([id,[svg,label]])=>`<button data-layer="${id}">${icon(svg)}${label}</button>`).join('')
  text('#layerName',layers.normal[1])
  const el=$('[data-tool=seed]')
  el.ariaLabel=open?'引入祖先副本':'引入生命'
  el.dataset.tip=el.ariaLabel+' (3)'
}
$('#tools').innerHTML=Object.entries(tools).map(([key,label],i)=>`
  ${i===2?'<div class="sep"></div>':''}
  <button class="icon ${i?'':'on'}" data-tool="${key}" aria-label="${label}" data-tip="${label} (${i+1})">${icon(key,21)}</button>`).join('')
$('#speeds').innerHTML=[.5,1,2,5,10].map(n=>`<button data-speed="${n}" class="${n===1?'on':''}">${n}×</button>`).join('')
$('#toolMenu').innerHTML=kinds.map(({name},k)=>`<button data-add="${k}"><img alt="" src="${portraits[k]}">${name}</button>`).join('')
function slider(key,prefix='q',value=world.p[key]){
  const spec=(world.rules??settings)[key],id=prefix+'-'+key,min=spec.min||0
  return `<div class="param">
    <label for="${id}">${icon(spec.icon)}${spec.name}<output>${value}%</output></label>
    <input id="${id}" data-key="${key}" type="range" value="${value}" min="${min}" max="${spec.max}"
     style="--pct:${100*(value-min)/(spec.max-min)}%">
  </div>`
}
function quick(){
  $('#quick').innerHTML=Object.keys(world.rules??settings).slice(0,3).map(key=>slider(key)).join('')
}
document.addEventListener('input',({target:t})=>{
  if(!t.matches('input[type=range]'))return
  t.style.setProperty('--pct',100*(t.value-t.min)/(t.max-t.min)+'%')
  t.parentNode.querySelector('output').textContent=t.value+'%'
})
$('#quick').onchange=e=>world.set(e.target.dataset.key,+e.target.value)

function update(){
  const s=stats(world)
  text('#name',presets[world.preset].name)
  text('#seed',pad(world.seed));text('#time',pad(world.t,6))
  text('#pop',s.n);text('#diversity',s.clusters??s.counts.filter(Boolean).length);text('#gen',s.gen)
  text('#mobileStats span','生命 '+s.n)
  text('#fit',Math.round(view.zoom*100)+'%')
  const scale=view.portrait?view.sy:view.sx,d=Math.max(5,Math.round(72/scale/5)*5)
  text('#distance',d+' u')
  $('.ruler div').style.width=d*scale+'px'
  if(view.focus)return showAgent()
  const series=world.history.slice(-120),values=series.map(s=>s.n)
  if(series.at(-1).t!==s.t)values.push(s.n)
  else values[values.length-1]=s.n
  plot($('#spark'),[{values,color:'#56ebbd'}],true)
  text('#since',Math.floor((s.t-series[0].t)/HZ)+' 秒前')
  const counts=s.counts??[0,0,0,0,0]
  if(world.open)for(const a of world.agents)counts[phenotype(a)]++
  $$('.species').forEach((el,k)=>{
    const n=counts[k]
    el.querySelector('b').textContent=n
    el.querySelector('small').textContent=(s.n?Math.round(100*n/s.n):0)+'%'
    el.querySelector('span').style.width=n/Math.max(...counts,1)*100+'%'
    el.classList.toggle('on',view.filter===k)
  })
  $('#unfilter').hidden=view.filter===-1
  $('#mapBtn').hidden=!world.open||view.filter!==-1
}
function refresh(){dirty=true;nextUpdate=0}
function advance(){
  const alive=world.agents.length
  world.tick();view.record(world)
  if(alive&&!world.agents.length)toast('所有生命已灭绝。可用左侧工具引入新生命。')
}
// Run an actual simulation for the opening view. The first intentional input
// ends the fast-forward at its current tick. Browser speed can only affect pacing.
let warmUntil=world.open?3200:2400
function finishWarmup(){
  if(!warmUntil)return
  warmUntil=0
  text('#status','运行中')
  last=performance.now()
  refresh()
}
for(const event of ['pointerdown','wheel','keydown'])
  document.addEventListener(event,finishWarmup,{capture:true,once:true,passive:true})
function frame(now){
  const running=!paused&&!$('dialog').open
  if(warmUntil){
    const until=performance.now()+32
    do{world.run(Math.min(24,warmUntil-world.t))}
    while(world.t<warmUntil&&performance.now()<until)
    if(world.t>=warmUntil)finishWarmup()
    else nextUpdate=0
  }else if(running){
    acc+=Math.max(0,Math.min(200,now-last))*HZ*speed/1000
    while(acc>=1){advance();acc--}
  }
  last=now
  if(now>=nextUpdate&&(running||nextUpdate===0)){
    nextUpdate=now+180
    update()
  }
  if(running||dirty){view.draw(world,running?acc:0);dirty=false}
  requestAnimationFrame(frame)
}
function pause(state){
  paused=state;acc=0
  const el=$('#toggle')
  el.innerHTML=icon(paused?'play':'pause',21)
  el.ariaLabel=paused?'继续':'暂停';el.dataset.tip=el.ariaLabel+' (空格)'
  text('#status',paused?'已暂停':'运行中')
  $('#status').classList.toggle('off',paused)
  text('.live',paused?'PAUSED':'LIVE')
  refresh()
}
$('#toggle').onclick=()=>pause(!paused)
$('#step').onclick=()=>{pause(true);advance()}
$('#plus').onclick=()=>{view.scale(view.zoom*1.25);refresh()}
$('#minus').onclick=()=>{view.scale(view.zoom/1.25);refresh()}
$('#fit').onclick=()=>{view.scale(1);view.follow=false;view.x=W/2;view.y=H/2;refresh()}
$('#unfilter').onclick=()=>{view.filter=-1;refresh()}
$('#full').onclick=()=>{
  const full=body.classList.toggle('immersive')
  $('#full').innerHTML=icon(full?'shrink':'expand')
  $('#full').ariaLabel=full?'退出沉浸':'沉浸模式'
  $('#full').dataset.tip=$('#full').ariaLabel+' (F)'
  refresh()
}
new ResizeObserver(()=>{view.resize();refresh()}).observe(sea)
for(const btn of $$('[data-speed]'))btn.onclick=()=>{
  speed=+btn.dataset.speed
  for(const el of $$('[data-speed]'))el.classList.toggle('on',el===btn)
}
$('#species').onclick=e=>{
  const btn=e.target.closest('[data-k]')
  if(!btn)return
  view.filter=view.filter===+btn.dataset.k?-1:+btn.dataset.k
  refresh()
}
let toastTimer
function toast(message){
  text('#toast',message);$('#toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2400)
}
function menusOff(){
  $('#toolMenu').hidden=true
  $('#layerMenu').hidden=true
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.menu,#tools,#layers'))menusOff()
  $('#tip').hidden=true
})
let specimen=null
function selectTool(key,sample=null){
  specimen=sample
  view.tool=key;view.hover=0
  for(const btn of $$('[data-tool]'))btn.classList.toggle('on',btn.dataset.tool===key)
  const hint={seed:sample?'点选投放位置 · 样本 '+sample.source+' / #'+sample.id:world.open?'点击引入祖先副本':'点击引入'+kinds[seedKind].name,feed:'点击投放养分',clear:'点击冲击 · 范围内能量减少 75%'}[key]
  $('#hint').hidden=!hint
  text('#hint',hint||'')
  sea.style.cursor=key==='hand'?'grab':key==='select'?'default':'crosshair'
  menusOff();refresh()
}
for(const btn of $$('[data-tool]'))btn.onclick=()=>{
  if(btn.dataset.tool==='seed'&&!world.open){
    $('#toolMenu').hidden=!$('#toolMenu').hidden
    $('#layerMenu').hidden=true
  }else selectTool(btn.dataset.tool)
}
for(const btn of $$('[data-add]'))btn.onclick=()=>{
  seedKind=+btn.dataset.add
  selectTool('seed')
}
$('#layers').onclick=()=>{
  $('#layerMenu').hidden=!$('#layerMenu').hidden
  $('#toolMenu').hidden=true
  for(const el of $$('[data-layer]'))el.classList.toggle('on',el.dataset.layer===view.layer)
}
$('#layerMenu').onclick=e=>{
  const btn=e.target.closest('[data-layer]')
  if(!btn)return
  view.layer=btn.dataset.layer;view.trails.clear()
  text('#layerName',layers[view.layer][1])
  if(view.layer==='exchange')toast('黄线外送 · 红线抽取 · 扩散环为信号强度')
  if(view.layer==='energy')toast('能量环 · 红色偏低，黄色中等，绿色充足')
  menusOff();refresh()
}

const points=new Map()
let drag=null
function pinch(){
  const [a,b]=points.values()
  return [Math.hypot(a[0]-b[0],a[1]-b[1]),(a[0]+b[0])/2,(a[1]+b[1])/2]
}
sea.onpointerdown=e=>{
  sea.setPointerCapture(e.pointerId)
  const p=view.local(e)
  points.set(e.pointerId,p)
  drag=points.size===1?{start:p,moved:false}:{moved:true}
}
sea.onpointermove=e=>{
  const [x,y]=view.local(e),old=points.get(e.pointerId)
  view.pointer=[x,y]
  if(old&&points.size===2){
    const [d]=pinch()
    points.set(e.pointerId,[x,y])
    const [next,mx,my]=pinch()
    if(d>0)view.scale(view.zoom*next/d,mx,my)
    refresh()
  }else if(old&&drag){
    if(!drag.moved&&Math.hypot(x-drag.start[0],y-drag.start[1])>5)drag.moved=true
    if(drag.moved){view.pan(x-old[0],y-old[1]);refresh()}
    points.set(e.pointerId,[x,y])
  }else if(view.tool==='select'){
    view.hover=view.pick(world,x,y)?.id??0
    sea.style.cursor=view.hover?'pointer':'default'
  }
  dirty=true
}
sea.onpointerleave=()=>{view.pointer=null;view.hover=0;dirty=true}
sea.onpointercancel=e=>{points.delete(e.pointerId);drag=null}
sea.onpointerup=e=>{
  points.delete(e.pointerId)
  if(!drag||points.size)return
  const moved=drag.moved
  drag=null
  if(moved)return
  const [x,y]=view.local(e)
  if(view.tool==='select')inspect(view.pick(world,x,y))
  else if(specimen){
    const a=world.introduce(specimen,...view.coords(x,y))
    if(!a)toast('已达 '+LIMIT+' 个体上限')
    else{selectTool('select');inspect(a)}
  }else if(view.tool!=='hand'){
    if(!world.intervene(view.tool,...view.coords(x,y),seedKind))toast('已达 '+LIMIT+' 个体上限')
    else if(view.tool==='clear')toast(world.log[0].text)
  }
  refresh()
}
sea.onwheel=e=>{
  e.preventDefault()
  view.scale(view.zoom*Math.exp(-e.deltaY*.0015),...view.local(e))
  refresh()
}
function showPanel(show){
  body.classList.toggle('panel-open',show)
  $('#shade').hidden=!show
  refresh()
}
$('#mobileStats').onclick=()=>showPanel(true)
$('.closePanel').onclick=$('#shade').onclick=()=>{showPanel(false);inspect(null)}
function inspect(a){
  view.focus=a?.id??0
  view.hover=0;view.follow=false;view.trails.clear()
  $('#dashboard').hidden=!!a
  $('#inspector').hidden=!a
  if(a){
    if(body.classList.contains('immersive'))$('#full').click()
    if(matchMedia('(max-width:849px), (max-height:605px)').matches)showPanel(true)
    view.filter=-1
    showAgent()
  }
  $('aside').scrollTop=0
  refresh()
}
function showAgent(){
  const a=world.agents.find(v=>v.id===view.focus)
  if(!a){inspect(null);toast('所选个体已死亡');return}
  const kind=phenotype(a)
  const k=world.open?{name:appearance[kind],color:tint(a),diet:'外观取决于资源投入，不代表独立物种'}:kinds[kind]
  const names=world.open?traits:genes
  if($('#inspector').dataset.id!==String(a.id)){
    $('#inspector').dataset.id=a.id
    $('#inspector').innerHTML=`<section>
      <h2><button class="icon" id="return" aria-label="返回概览">${icon('back')}</button>个体观察<button class="icon" id="dismiss" aria-label="关闭个体观察">${icon('close')}</button></h2>
      <div class="profile"><img alt="" src="${portraits[kind]}"><div><h3 style="color:${k.color}">${k.name} #${pad(a.id,3)}</h3>第 ${a.gen} 代 · 家系 #${a.family}</div></div>
      <p>${k.diet}。外圈虚线表示感知距离。</p>
      <div class="pair"><button id="follow" class="secondary"></button><button class="secondary" data-page="family">${icon('dna',17)}追溯家系</button></div>
      ${world.open?`<div class="pair"><button class="secondary network" data-page="brain">${icon('activity',17)}神经响应</button>
        <button class="secondary network" data-page="garden">${icon('flask',17)}移植实验</button></div>`:''}
      <div id="readout"></div>
    </section>
    <section><h2>${icon('dna')}遗传性状</h2>
      ${Object.entries(names).map(([key,name])=>`<div class="gene">${name}${a.changed.includes(key)?' ↑↓':''}<meter min="0" max="1" value="${a.g[key]}"></meter>${a.g[key].toFixed(2)}</div>`).join('')}
      <p>${a.changed.length?'↑↓ 表示与亲代不同的性状':'游速和感知越高，基础代谢越大。护甲降低被抽取的能量，也会减慢游速。'}</p>
    </section>`
    $('#return').onclick=()=>inspect(null)
    $('#dismiss').onclick=()=>{inspect(null);showPanel(false)}
    $('#follow').onclick=()=>{
      view.follow=!view.follow
      if(view.follow)view.scale(Math.max(view.zoom,2.25))
      showPanel(false);refresh()
    }
  }
  $('#follow').innerHTML=icon('target')+(view.follow?'停止跟随':'跟随个体')
  $('#readout').innerHTML=Object.entries({
    '当前行为':a.hurt?'受冲击':world.open?(['移动','采光','移动','移动','抽取','外送','吸收粒子','分裂'][a.act]):actions[a.act],
    ...(world.open?{'信号输出':a.motor[3].toFixed(2),'抽取所得':a.income[3].toFixed(1),'已外送 / 收到':a.sent.toFixed(1)+' / '+a.received.toFixed(1)}:{}),'能量':a.e.toFixed(1)+' / 180','年龄':a.age+' 步',
    '亲代':a.parent?'#'+a.parent:'创始个体','已繁衍':a.kids,'感知半径':reach(a).toFixed(1)+' u',
    '基础游速':velocity(a).toFixed(2)+' u/步'
  }).map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')
}
document.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return
  const btn=e.target.closest('[data-tip]'),tip=$('#tip')
  tip.hidden=!btn||$('dialog').open
  if(tip.hidden)return
  tip.textContent=btn.dataset.tip
  const r=btn.getBoundingClientRect()
  const x=btn.closest('#tools')?r.right+16:r.left+(r.width-tip.offsetWidth)/2
  const y=btn.closest('#tools')?r.top:r.top<80?r.bottom+9:r.top-tip.offsetHeight-9
  tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,x))+'px'
  tip.style.top=y+'px'
})
document.addEventListener('keydown',e=>{
  if($('dialog').open||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select'))return
  if(e.key===' '&&e.target.matches('button:focus-visible'))return
  if(e.key===' '){e.preventDefault();pause(!paused)}
  else if(e.key==='.')$('#step').click()
  else if(e.key.toLowerCase()==='f')$('#full').click()
  else if(/^[1-5]$/.test(e.key))$$('[data-tool]')[Number(e.key)-1].click()
  else if(e.key==='Escape'){
    if(body.classList.contains('immersive'))$('#full').click()
    else{inspect(null);showPanel(false);selectTool('select')}
  }
})
function replace(value,restorePaused=false){
  finishWarmup()
  world=value
  view.reset()
  $('#inspector').removeAttribute('data-id')
  inspect(null);showPanel(false);selectTool('select')
  modeControls()
  $('[data-speed="1"]').click()
  quick();pause(restorePaused)
  $('dialog').close()
  update()
  last=performance.now()
}
function locate(id){
  const a=world.agents.find(a=>a.id===id)
  if(!a)return
  $('dialog').close()
  selectTool('select')
  inspect(a)
  view.follow=true
  view.scale(Math.max(view.zoom,1.65))
  showPanel(false)
  refresh()
}
function introduce(sample){
  $('dialog').close()
  pause(true);inspect(null);showPanel(false)
  selectTool('seed',sample)
}
setupPanels({current:()=>world,focused:()=>view.focus,replace,slider,quick,refresh,locate,introduce})
modeControls()
quick()
pause(false)
text('#status','推演中')
requestAnimationFrame(now=>{last=now;frame(now)})
