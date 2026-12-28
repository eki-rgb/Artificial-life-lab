import {specimens} from './specimens.js'
import {genome,gardenCSV} from './transplant.js'
import {clusters,resources,traits,colors,appearance,phenotype,tint,inputs,outputs,N,respond,sources} from './evolution.js'
import {csv,samples} from './data.js'
import {icon} from './icons.js'

const $=s=>document.querySelector('dialog '+s)
const origin=a=>specimens.includes(a)?`<button class="text-btn backSample" data-page="library">${icon('back',16)}样本库 · 种子 ${a.source} · T ${a.t}</button>`:''
const signed=v=>(v>0?'+':'')+v.toFixed(2)
const tag=(color,label)=>`<span class="label" style="--tone:${color}">${label}</span>`
const metrics=rows=>`<div class="metrics">${rows.map(([name,value])=>`<div>${name}<b>${value}</b></div>`).join('')}</div>`

export function evolutionAnalysis(w,{timeline,chart,download}){
  const rows=samples(w),s=rows.at(-1)
  $('#content').innerHTML=`<div class="row samplePages"><p>种子 ${w.seed} · T ${w.t}</p>
    <button class="secondary" data-page="library">${icon('archive',16)}实验样本</button>
    <button class="secondary" data-page="map">${icon('dna',16)}分化图谱</button></div>
    ${metrics([['基因簇',s.clusters],['存活家系',s.families],['平均连接',s.links.toFixed(1)],['在世最高代',s.gen],
      ['接触抽取',s.bites],['致死抽取',s.kills],['主动外送',s.gifts],['反向外送',s.replies]])}
    <div class="seg" id="metric"><button class="on">资源投入</button><button>分化</button><button>接触行为</button></div>
    ${chart}
    <p id="metricNote"></p>
    <h3>累计摄入 · 能量单位</h3>
    <div class="energyStrip"></div>
    <div class="sourceList">${sources.map((name,i)=>`<span>${tag(colors[i],name)} <b>${s.income[i].toFixed(1)}</b></span>`).join('')}</div>
    <p>出生 ${s.births} · 死亡 ${s.deaths} · 变异位点 ${s.mutations}。同一对个体在 180 步内反向外送记作一次回应，单凭这一行为不能证明合作。摄入统计不含接收外送及初始能量。</p>
    <div class="actions"><button class="secondary" id="csv">${icon('save',16)}导出 CSV</button><button class="primary" data-page="compare">${icon('flask')}对照实验</button></div>`
  $('.energyStrip').innerHTML=s.income.map((v,i)=>`<span style="flex:${v};background:${colors[i]}"></span>`).join('')
  const tabs=[...$('#metric').children]
  let active=0
  const draw=()=>{
    const channels=[
      resources.map(k=>[traits[k],s=>s.means[k]]),
      [['基因簇',s=>s.clusters],['创始家系',s=>s.families],['平均非零连接',s=>s.links]],
      [['抽取',s=>s.bites],['外送',s=>s.gifts],['反向外送',s=>s.replies],['致死抽取',s=>s.kills]]
    ][active]
    $('#metricNote').textContent=[
      '存活个体的平均投入，四项之和为 1。每 20 步采样，最多保留最近 1,200 个样本。',
      '基因簇按距离 0.56 划分。创始家系按最初副本或手动引入的编号追踪。连接按个体求平均。',
      '从世界诞生起累计。反向外送与致死抽取分别包含在外送和抽取中。'
    ][active]
    timeline(rows.map(r=>r.t),channels.map(([name,get],i)=>({name,color:colors[i],values:rows.map(get)})))
  }
  tabs.forEach((btn,i)=>btn.onclick=()=>{
    active=i;tabs.forEach(b=>b.classList.toggle('on',btn===b));draw()
  })
  $('#csv').onclick=()=>download(csv(rows),'text/csv','genesis-evolution-'+w.seed+'-'+w.t+'.csv')
  draw()
  return draw
}

export function groupMap(w,locate){
  $('#content').innerHTML=`<div class="row"><h3 id="groupCount"></h3><button class="text-btn" id="resolutionReset">恢复 0.56</button></div>
    <div class="param"><label for="cutoff">基因距离阈值<output>0.56</output></label>
    <input id="cutoff" min="10" max="110" type="range" value="56" style="--pct:46%"></div>
    <div class="projection">
      <canvas id="scatter" aria-label="个体投入投影"></canvas>
      ${['采光','绿粒','碎屑','接触'].map((x,i)=>`<span style="color:${colors[i]}">${x}</span>`).join('')}
    </div>
    <p>每个点代表一个个体，靠近某角表示投入倾向。二维投影会重叠。点击下方基因簇可突出其成员，点选图中个体可跟随。</p>
    <div id="clusterList"></div>
    <p>按出生编号依次加入距离最近且小于阈值的代表，否则新建一簇。距离同时比较体征和 64 条连接。分组依赖顺序与阈值，仅用于观察，不能证明新物种形成。</p>`
  const canvas=$('#scatter')
  let groups=[],highlight=null,points=[]
  function draw(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    canvas.width=width*2;canvas.height=height*2
    const c=canvas.getContext('2d')
    c.scale(2,2)
    for(let i=0;i<4;i++){
      const x=i%2*width,y=Math.floor(i/2)*height
      const grad=c.createRadialGradient(x,y,0,x,y,width*.65)
      grad.addColorStop(0,colors[i]+'22');grad.addColorStop(1,colors[i]+'00')
      c.fillStyle=grad;c.fillRect(0,0,width,height)
    }
    c.strokeStyle='#9cbcd21c';c.lineWidth=1
    for(let i=1;i<8;i++){
      c.beginPath();c.moveTo(width*i/8,0);c.lineTo(width*i/8,height)
      c.moveTo(0,height*i/8);c.lineTo(width,height*i/8);c.stroke()
    }
    points=w.agents.map(a=>({a,x:20+(width-40)*(a.g.green+a.g.port),y:20+(height-40)*(a.g.amber+a.g.port)}))
    if(highlight)points.sort((p,q)=>Number(highlight.has(p.a))-Number(highlight.has(q.a)))
    for(const {a,x,y} of points){
      const active=highlight?.has(a)
      c.globalAlpha=(!highlight||active) ? .94 : .14
      c.fillStyle=tint(a)
      c.strokeStyle=active?'white':'#00132388'
      c.beginPath();c.arc(x,y,active?5:3.7,0,2*Math.PI);c.fill();c.stroke()
    }
  }
  function group(){
    const d=+$('#cutoff').value/100
    $('#cutoff').previousElementSibling.querySelector('output').textContent=d.toFixed(2)
    $('#cutoff').style.setProperty('--pct',(d-.1)*100+'%')
    groups=clusters(w.agents,d);highlight=null
    $('#groupCount').textContent=groups.length+' 个基因簇 · '+w.agents.length+' 个体'
    $('#clusterList').innerHTML=groups.map(({rep,members},i)=>`
      <div><button data-group="${i}">${tag(tint(rep),'簇 #'+rep.id)}<span>${members.length} 个体</span></button>
      <button class="text-btn" data-focus="${rep.id}">跟随代表 ${icon('target',14)}</button></div>`).join('')
    draw()
  }
  $('#cutoff').oninput=e=>{e.stopPropagation();group()}
  $('#resolutionReset').onclick=()=>{$('#cutoff').value=56;group()}
  $('#clusterList').onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    if(btn.dataset.focus){locate(+btn.dataset.focus);return}
    const on=btn.classList.contains('on')
    for(const b of $('#clusterList').querySelectorAll('button'))b.classList.toggle('on',b===btn&&!on)
    highlight=on?null:new Set(groups[+btn.dataset.group].members)
    draw()
  }
  canvas.onclick=e=>{
    let id,d=15
    for(const {a,x,y} of points){
      const r=Math.hypot(e.offsetX-x,e.offsetY-y)
      if(r<=d){d=r;id=a.id}
    }
    if(id)locate(id)
  }
  group()
  return draw
}

export function brainLab(a){
  if(!a){$('#content').textContent='该个体已死亡';return}
  const original=a.sensors.slice(),test=original.slice()
  const matrix=inputs.map((name,i)=>`
    <tr><td><button data-probe="${i}">${name}</button></td>
    ${outputs.map((_,j)=>{
      const v=a.brain[j*N+i]
      return `<td style="background:${v<0?'#ff8269':'#59efc1'}${Math.round(Math.abs(v)*59).toString(16).padStart(2,'0')}">${v?signed(v):'·'}</td>`
    }).join('')}</tr>`).join('')
  const connected=inputs.findIndex((_,i)=>i>0&&outputs.some((_,j)=>a.brain[j*N+i]))
  $('#content').innerHTML=`${origin(a)}
    <div class="row"><h3>${tag(tint(a),appearance[phenotype(a)])} #${a.id}</h3>
      <span>${a.brain.filter(Boolean).length} / 64 非零连接</span></div>
    <p>改变一次感知输入，观察同一控制器的即时反应。只在这里试算，不更改世界和遗传信息。</p>
    <div class="probe">
      <div class="row"><select id="cue" aria-label="测试输入">${inputs.map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select>
      <output id="cueVal"></output></div>
      <input type="range" id="probe" min="-1.5" max="1.5" step="0.01" aria-label="输入强度">
      <div id="responses"></div>
      <div class="actions"><button class="secondary" id="noMemory">清除反馈</button><button class="secondary" id="restoreCue">恢复实测</button></div>
    </div>
    <p>${connected===-1?'目前没有来自可变输入的连接。只有子代变异才能改变连接。':'下表为遗传权重。绿色为正，橙色为负。点击行名可以选择输入。'}流向为负时可抽取，为正时可外送，还需要接触、冷却结束和足够强的输出。</p>
    <table class="matrix"><thead><tr><th>输入</th>${outputs.map(n=>'<th>'+n+'</th>').join('')}</tr></thead><tbody>${matrix}</tbody></table>
    <p>每列对输入做加权求和，再用 tanh 限制到 −1 至 1。最后四行来自上一步输出，变异只发生在繁殖时。</p>`
  const cue=$('#cue'),slider=$('#probe')
  cue.value=connected<0?7:connected
  function repaint(){
    const i=+cue.value,trial=respond(a.brain,test)
    $('#cueVal').textContent=signed(original[i])+' → '+signed(test[i])
    slider.value=test[i]
    slider.style.setProperty('--pct',(test[i]+1.5)/3*100+'%')
    $('#responses').innerHTML=outputs.map((name,k)=>`
      <div>${name}<strong>${signed(trial[k])}</strong><small>实测 ${signed(a.motor[k])}</small></div>`).join('')
    for(const btn of $('.matrix').querySelectorAll('button'))btn.classList.toggle('on',+btn.dataset.probe===i)
  }
  cue.onchange=repaint
  slider.oninput=e=>{e.stopPropagation();test[+cue.value]=+slider.value;repaint()}
  $('#restoreCue').onclick=()=>{test.splice(0,N,...original);repaint()}
  $('#noMemory').onclick=()=>{test.fill(0,12);repaint()}
  $('.matrix').onclick=e=>{
    if(!e.target.matches('button'))return
    cue.value=e.target.dataset.probe
    repaint();$('.probe').scrollIntoView({block:'center'})
  }
  repaint()
}

// Each arm lives alongside its competitor in each of four fresh habitats.
// A paired replay swaps the 45 starting slots assigned to each genome.
export function gardenLab(w,a,{timeline,chart,download,runWorker}){
  if(!a){$('#content').textContent='该个体已死亡';return}
  const id=a.id,archived=specimens.includes(a)
  const source=archived?a.source:w.seed,t=archived?a.t:w.t
  const label=tag(tint(a),appearance[phenotype(a)])+' #'+id
  $('#content').innerHTML=`${origin(a)}
    <h3>A 组　${label} · ${a.brain.filter(Boolean).length} 条连接</h3>
    <form id="gardenSetup">
      <p>把这个个体的遗传信息复制到新水域，与 B 组各 45 个体共同竞争。只带入体征和连接，重置能量、年龄与短期反馈。主世界保持暂停。</p>
      <div class="row">
        <label>B 组基因<select id="reference">
          <option value="ancestor">初始祖先</option><option value="silent">同体征，零连接</option>
          <option value="noFlow">流向输出清零</option><option value="deaf">不接收信号</option>
        </select></label>
        <label>首个水域种子<input type="number" id="gardenSeed" min="0" max="4294967294" value="${(10000+source*2)%4294967295}" required></label>
      </div>
      <div class="param"><label for="gardenLight">移植地光照<output>80%</output></label>
        <input type="range" min="0" max="150" value="80" id="gardenLight" style="--pct:53.33%"></div>
      <p id="controlInfo"></p>
      <p>使用连续两个种子，各运行两次，第二次交换起始位置及其初始条件。关闭变异，其余参数采用共祖之海默认值。实验只统计各组剩余个体，包含后代。</p>
      <div class="actions"><span>4 次 × 2,000 步</span><button id="plant" class="primary">${icon('play',16)}开始移植</button></div>
    </form>
    <div id="results" role="status" hidden></div>`
  const setup=$('#gardenSetup'),result=$('#results')
  let redraw
  const info={
    ancestor:'祖先四项资源投入均为 25%，控制器权重为零。',
    silent:'B 组保留相同体征，所有权重归零。仍有基础移动、采光与接触吸收粒子的能力。',
    noFlow:'B 组只去掉流向输出的 16 条连接，不能发起能量交换，仍可被抽取或接收外送。',
    deaf:'B 组只去掉邻体信号输入的 4 条连接。若这些权重本来就为零，两组基因相同。'
  }
  $('#reference').onchange=()=>$('#controlInfo').textContent=info[$('#reference').value]
  $('#reference').onchange()
  setup.onsubmit=e=>{
    e.preventDefault()
    const options={source,t,id,candidate:genome(a),control:$('#reference').value,
      seed:+$('#gardenSeed').value,light:+$('#gardenLight').value}
    const reference=$('#reference').selectedOptions[0].textContent
    setup.hidden=true;result.hidden=false
    result.innerHTML='<h3 id="progress">推演中 · 0%</h3><progress max="100" value="0"></progress>'
    runWorker({garden:options},()=>{
      setup.hidden=false
      result.textContent='无法运行移植实验，请尝试通过本地 HTTP 服务启动。'
    },runs=>{
      const mean=key=>runs[0].counts.map((_,i)=>runs.reduce((n,r)=>n+r.counts[i][key],0)/runs.length)
      const avgA=mean('a'),avgB=mean('b')
      const diff=avgA.at(-1)-avgB.at(-1)
      result.innerHTML=`<h3>四次平均存活数 · 光照 ${options.light}%</h3>
        ${chart}
        ${avgA.every((v,i)=>v===avgB[i])?'<p>两条平均曲线完全重合。</p>':''}
        <table id="endpoints"><thead><tr><th>水域种子</th><th>起点</th><th>A 组</th><th>B 组</th><th>A − B</th></tr></thead>
        <tbody>${runs.map(({seed,swap,counts})=>{
          const {a,b}=counts.at(-1)
          return `<tr><td>${seed}</td><td>${swap?'交换':'原始'}</td><td>${a}</td><td>${b}</td><td>${a>b?'+':''}${a-b}</td></tr>`
        }).join('')}</tbody></table>
        <p>第 2,000 步，A 组与 B 组的平均人数差为 ${signed(diff)}。交换起点可检查初始位置的影响。这里只测试了两个水域，优势可能随环境或对手变化。</p>
        <div class="actions"><button id="gardencsv" class="secondary">${icon('save',16)}导出 CSV</button><button class="primary" id="again">再次移植</button></div>`
      redraw=()=>timeline(runs[0].counts.map(r=>r.t),[
        {name:'A · #'+id,color:'#59efc1',values:avgA},
        {name:'B · '+reference,color:'#bd98ff',values:avgB,dashed:true}
      ])
      redraw()
      $('#results').closest('dialog').scrollTop=0
      $('#again').onclick=()=>{redraw=null;result.hidden=true;setup.hidden=false}
      $('#gardencsv').onclick=()=>download(gardenCSV(options,runs),'text/csv','genesis-transplant-'+source+'-'+t+'-'+id+'-'+options.control+'.csv')
    })
  }
  return ()=>redraw?.()
}

export function specimenLab(samples,current,select,introduce){
  $('#content').innerHTML=`
    <div class="row"><label for="specimen">来源与编号</label>
      <select id="specimen">${samples.map(({source,id},i)=>`<option value="${i}">种子 ${source} · #${id}</option>`).join('')}</select>
    </div>
    <p>共祖之海 · 第 8,000 步。每个世界按在世个体出生编号排序，抽取位于 25% 和 75% 处的两个样本。这里保存了原始基因和当时的神经输入、输出。</p>
    <div id="specimenBody"></div>
    <div class="pair">
      <button class="secondary network" data-page="sampleBrain">${icon('activity',17)}神经响应</button>
      <button class="secondary network" data-page="sampleGarden">${icon('flask',17)}移植实验</button>
    </div>
    <p>记录来自 Node.js 批量实验。浏览器与原实验的浮点运算可能不同。引入后只复制基因，按新个体重置能量与短期反馈。世界将暂停，点选画布投放一份副本。</p>
    <div class="actions"><button class="secondary" data-page="analysis">返回分析</button>
      <button class="primary" id="introduce">${icon('seed',17)}引入此样本</button></div>`
  const picker=$('#specimen')
  picker.value=samples.indexOf(current)
  picker.onchange=()=>{
    const a=samples[+picker.value]
    select(a)
    $('#specimenBody').innerHTML=`
      <div class="row"><h3>${tag(tint(a),appearance[phenotype(a)])} · 第 ${a.gen} 代</h3><span>${a.brain.filter(Boolean).length} 条连接</span></div>
      <table><thead><tr><th>来源</th><th>投入份额</th><th>截至当时摄入</th></tr></thead>
      <tbody>${sources.map((name,i)=>`<tr><td>${tag(colors[i],name)}</td><td>${(a.g[resources[i]]*100).toFixed(1)}%</td><td>${a.income[i].toFixed(2)}</td></tr>`).join('')}</tbody></table>
      <p>已存活 ${a.age} 步 · 外送 ${a.sent.toFixed(2)} · 接收 ${a.received.toFixed(2)}</p>`
    $('#introduce').onclick=()=>introduce(a)
  }
  picker.onchange()
}
