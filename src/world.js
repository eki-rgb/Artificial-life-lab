// All state influencing the next tick lives in World. No rendering RNG or clock here.
export const W=1280, H=960, HZ=20, LIMIT=360, SAMPLE=20, ARCHIVE=3000
export const kinds=[
  {name:'荧光藻',color:'#50ebae',radius:18,speed:.51,diet:'吸收光能，与附近的荧光藻竞争光照'},
  {name:'蓝纤虫',color:'#50c1ff',radius:15,speed:1.15,diet:'追逐并吸收绿色营养粒子'},
  {name:'星伞菌',color:'#b497ff',radius:18,speed:.79,diet:'分解金色碎屑，包括死亡残留'},
  {name:'棘猎者',color:'#ff816a',radius:20,speed:1.49,diet:'追猎其他类群，咬取能量'}
]
export const genes={speed:'游速',sense:'感知',shell:'护甲',aid:'互助'}
export const settings={
  light:{name:'光照强度',icon:'sun',init:80,max:150},
  supply:{name:'养分再生',icon:'leaf',init:65,max:150},
  mutation:{name:'基因变异率',icon:'dna',init:8,max:50},
  cost:{name:'代谢消耗',icon:'bolt',init:100,min:40,max:200},
  attack:{name:'捕食强度',icon:'target',init:100,max:180},
  sharing:{name:'亲缘互助',icon:'link',init:100,max:150}
}
export const defaults=Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v.init]))
export const presets=[
  {name:'原初之海',config:{},desc:'充足的光照和均衡的养分'},
  {name:'暮光深渊',config:{light:18,supply:90},desc:'弱光下的碎屑与捕食竞争'},
  {name:'丰饶浅滩',config:{light:125,supply:112,mutation:20},desc:'高供给、高变异的浅水区'},
  {name:'静默水域',config:{supply:36,attack:0},desc:'移除捕食压力，限制养分'},
  {name:'共祖之海',config:{mutation:22,memory:100,signal:100},desc:'从相同基因起步，自行演化资源利用与感知行为'}
]
export const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x))
export const wrap=(x,w)=>((x%w)+w)%w
export const delta=(x,w)=>x>w/2?x-w:x< -w/2?x+w:x
const TAU=Math.PI*2
const GRID=160,NX=W/GRID,NY=H/GRID
export const bin=o=>Math.floor(o.y/GRID)*NX+Math.floor(o.x/GRID)
export const near=Array.from({length:NX*NY},(_,i)=>{
  const cells=[]
  for(let y=-1;y<=1;y++) for(let x=-1;x<=1;x++)
    cells.push(wrap(Math.floor(i/NX)+y,NY)*NX+wrap(i%NX+x,NX))
  return cells
})
function index(items){
  const buckets=near.map(()=>[])
  for(const item of items) buckets[bin(item)].push(item)
  return buckets
}
export const radius=a=>(a.brain?17:kinds[a.k].radius)*(.68+a.g.shell*.62)*(.76+.24*Math.min(1,a.age/350))
export const reach=a=>50+100*a.g.sense
export const velocity=a=>(a.brain?1.12:kinds[a.k].speed)*(.6+.94*a.g.speed)*(1.12-.24*a.g.shell)
export const vitality=a=>.04+.033*a.g.speed**2+.023*a.g.sense**2+.026*a.g.shell**2
export const actions=['漫游','采光','觅食','躲避','追猎','互助','进食','分裂']
export function stats(w){
  if(w.open)return w.measure()
  const counts=[0,0,0,0],families=new Set()
  let energy=0,gen=0
  const means={speed:0,sense:0,shell:0,aid:0}
  for(const a of w.agents){
    counts[a.k]++
    gen=Math.max(gen,a.gen)
    families.add(a.family)
    energy+=a.e
    for(const k in means) means[k]+=a.g[k]
  }
  const n=w.agents.length
  if(n) for(const k in means) means[k]/=n
  const entropy=counts.reduce((v,c)=>c?v-c/n*Math.log2(c/n):v,0)
  return {t:w.t,n,counts,energy:n?energy/n:0,gen,families:families.size,means,
    entropy,food:w.food.length,...w.totals}
}

export class World{
  constructor(seed=427,preset=0,initial=[36,26,18,10]){
    this.seed=seed
    this.rng=seed>>>0
    this.preset=preset
    this.p={...defaults,...presets[preset].config}
    this.t=0
    this.id=0
    this.agents=[]
    this.food=[]
    this.history=[]
    this.pedigree=[]
    this.log=[]
    this.totals={births:0,deaths:0,bites:0,gifts:0,mutations:0}
    this.flow={input:0,loss:0}
    this.high=1
    this.patches=Array.from({length:13},()=>({x:this.random()*W,y:this.random()*H}))
    for(let i=0;i<440;i++) this.grow(i%3===0?2:1)
    initial.forEach((count,k)=>{
      for(let i=0;i<count;i++) this.add(k,this.random()*W,this.random()*H)
    })
    this.note('world',presets[preset].name+' · 世界诞生，'+this.id+' 个初始个体')
    this.sample()
  }
  random(){ // Mulberry32
    let z=this.rng=(this.rng+0x6d2b79f5)>>>0
    z=Math.imul(z^(z>>>15),z|1)
    z^=z+Math.imul(z^(z>>>7),z|61)
    return ((z^(z>>>14))>>>0)/4294967296
  }
  note(type,text){
    this.log.unshift({t:this.t,type,text})
    if(this.log.length>250) this.log.pop()
  }
  sample(){
    this.history.push(stats(this))
    if(this.history.length>1200) this.history.shift()
  }
  set(key,value){
    const rules=this.rules??settings
    const spec=rules[key]
    if(!Object.hasOwn(rules,key)||!Number.isFinite(value))return
    value=clamp(Math.round(value),spec.min??0,spec.max)
    if(this.p[key]!==value){
      this.note('edit',spec.name+' '+this.p[key]+'% → '+value+'%')
      this.p[key]=value
    }
  }
  mote(k,x,y,e,external=true){
    if(this.food.length>=1500){
      if(!external)this.flow.loss+=e
      return
    }
    this.food.push({k,x:wrap(x,W),y:wrap(y,H),e})
    if(external)this.flow.input+=e
  }
  grow(k){
    const patch=this.patches[Math.floor(this.random()*this.patches.length)]
    const local=this.random()<.56
    this.mote(k,local?patch.x+(this.random()+this.random()-1)*210:this.random()*W,
      local?patch.y+(this.random()+this.random()-1)*210:this.random()*H,k===1?6:8)
  }
  add(k,x,y,parent=null){
    if(this.agents.length>=LIMIT)return null
    const g={},changed=[]
    for(const key in genes){
      if(!parent)g[key]=.1+this.random()*.8
      else{
        g[key]=parent.g[key]
        if(this.random()*100<this.p.mutation){
          g[key]=clamp(g[key]+(this.random()-.5)*.44)
          if(g[key]!==parent.g[key])changed.push(key)
        }
      }
    }
    const theta=this.random()*TAU,id=++this.id
    const a={id,k,x:wrap(x,W),y:wrap(y,H),theta,turn:0,act:0,flash:0,g,changed,
      age:parent?0:Math.floor(this.random()*1500),life:2200+Math.floor(this.random()*1200),
      e:parent?(parent.e-10)/2:50+this.random()*66,gen:parent?parent.gen+1:1,
      family:parent?.family??id,parent:parent?.id??0,kids:0,cool:parent?300:Math.floor(this.random()*360),
      bite:0,hurt:0,help:0}
    this.agents.push(a)
    this.pedigree.push({id,parent:a.parent,gen:a.gen,t:this.t,g})
    if(this.pedigree.length>ARCHIVE)this.pedigree.shift()
    if(!parent)this.flow.input+=a.e
    else{
      this.flow.loss+=10
      parent.e=a.e
      parent.kids++
      parent.cool=460
      parent.act=7
      parent.flash=22
      this.totals.births++
      this.totals.mutations+=changed.length
      if(a.gen>this.high){
        this.high=a.gen
        this.note('birth',kinds[k].name+' #'+id+' 首次抵达第 '+a.gen+' 代')
      }
      if(changed.length)this.note('mutate',kinds[k].name+' #'+id+' · '+changed.map(v=>genes[v]).join('、')+' 变异')
      if(this.totals.births===1)this.note('birth','首次分裂 · #'+parent.id+' → #'+id)
    }
    return a
  }
  lineage(a){
    const first=this.pedigree[0]?.id,rows=[]
    for(let id=a.id;id>=first;){
      const row=this.pedigree[id-first]
      if(!row)break
      rows.push(row)
      id=row.parent
    }
    return rows
  }
  intervene(tool,x,y,k=0){
    x=wrap(x,W);y=wrap(y,H)
    const at=' ('+Math.round(x)+', '+Math.round(y)+')'
    if(tool==='seed'){
      const a=this.add(k,x,y)
      if(!a)return false
      this.note('edit','引入 '+(this.open?'祖先副本':kinds[k].name)+' #'+a.id+at)
    }else if(tool==='feed'){
      const n=this.food.length
      for(let i=0;i<32;i++){
        const theta=this.random()*TAU,d=this.random()*84
        this.mote(i%2+1,x+Math.cos(theta)*d,y+Math.sin(theta)*d,7)
      }
      this.note('edit','投放 '+(this.food.length-n)+' 颗养分'+at)
    }else if(tool==='clear'){
      let count=0
      for(const a of this.agents)if(delta(a.x-x,W)**2+delta(a.y-y,H)**2<85**2){
        this.flow.loss+=a.e*.75
        a.e*=.25
        a.hurt=30
        count++
      }
      this.note('edit','局部冲击 · '+count+' 个个体失去 75% 能量'+at)
    }
    return true
  }
  take(a,e,efficiency=1){
    const gain=Math.min(e*efficiency,180-a.e)
    a.e+=gain
    this.flow.loss+=e-gain
  }
  behave(a,animals,resources,onBite){
    a.age++
    if(a.cool)a.cool--
    if(a.bite)a.bite--
    if(a.hurt)a.hurt--
    if(a.help)a.help--
    if(a.flash)a.flash--
    else a.act=a.k===0?1:0
    const hunter=a.k===3,r=radius(a)
    let nearest=reach(a)**2,target=null,tx=0,ty=0
    let threat=nearest,fx=0,fy=0,repelX=0,repelY=0,shade=0
    let kin=null,kinD=50**2
    for(const bucket of near[bin(a)]){
      for(const b of animals[bucket]){
        if(b===a||b.e<=0)continue
        const dx=delta(b.x-a.x,W),dy=delta(b.y-a.y,H),d=dx*dx+dy*dy
        if(d>25600)continue
        if(a.k===0&&b.k===0)shade+=1-d/25600
        if(d<2500){
          const gap=.98*(r+radius(b))
          if(d<gap*gap){
            const push=(gap/Math.sqrt(d+.0001)-1)*.24
            repelX-=dx*push;repelY-=dy*push
          }
          if(d<kinD&&a.family===b.family&&b.e<a.e-25){kin=b;kinD=d}
        }
        if(hunter&&this.p.attack>0&&!a.bite&&b.k!==3&&d<nearest){
          nearest=d;target=b;tx=dx;ty=dy
        }else if(!hunter&&b.k===3&&d<threat&&this.p.attack>0){
          threat=d;fx=-dx;fy=-dy
        }
      }
      if((a.k===1||a.k===2)&&a.e<155)for(const b of resources[bucket]){
        if(a.k!==b.k||b.e<=0)continue
        const dx=delta(b.x-a.x,W),dy=delta(b.y-a.y,H),d=dx*dx+dy*dy
        if(d<nearest){nearest=d;target=b;tx=dx;ty=dy}
      }
    }
    if(a.k===0){
      const light=.22*(this.p.light/80)/(1+.85*shade)
      this.flow.input+=light
      this.take(a,light)
    }
    if(kin&&!a.help&&a.e>72&&this.p.sharing&&a.g.aid>.1){
      const gift=6*a.g.aid*this.p.sharing/100
      a.e-=gift
      this.take(kin,gift,.94)
      a.help=55;a.act=5;a.flash=15
      if(++this.totals.gifts===1)this.note('aid','首次亲缘互助 · #'+a.id+' → #'+kin.id)
    }
    if(target&&nearest<(hunter?r+radius(target)+4:r+4)**2){
      if(hunter){
        const energy=Math.min(target.e,30*this.p.attack/100*(1-.54*target.g.shell))
        target.e-=energy
        target.hurt=30
        const before=a.e
        this.take(a,energy,.74)
        // Optional read-only measurement. Values include conversion loss and energy cap.
        onBite?.(target.k,energy,a.e-before)
        this.totals.bites++
        a.bite=105
      }else{
        this.take(a,target.e)
        target.e=0
      }
      a.act=6;a.flash=12;target=null
    }
    // Limited turning, wandering and a soft exclusion force.
    a.turn=.9*a.turn+(this.random()-.5)*.044
    const flee=fx!==0||fy!==0
    let turn=a.turn
    if(flee||target){
      const angle=Math.atan2(flee?fy:ty,flee?fx:tx)-a.theta
      turn=clamp(delta(angle,TAU),-.155,.155)
      if(!a.flash)a.act=flee?3:hunter?4:2
    }
    a.theta=wrap(a.theta+turn,TAU)
    const v=velocity(a)*(flee?1.32:1)
    a.x=wrap(a.x+Math.cos(a.theta)*v+clamp(repelX,-4,4),W)
    a.y=wrap(a.y+Math.sin(a.theta)*v+clamp(repelY,-4,4),H)
    const cost=Math.min(a.e,vitality(a)*this.p.cost/100*(flee?1.24:1))
    a.e-=cost
    this.flow.loss+=cost
  }
  tick(onBite){
    this.t++
    const rain=this.p.supply/65
    for(const [k,rate] of [[1,.88],[2,.32]]){
      for(let i=rate*rain;i>0;i--)if(i>=1||this.random()<i)this.grow(k)
    }
    const animals=index(this.agents),resources=index(this.food)
    const n=this.agents.length,start=Math.floor(this.random()*n)
    for(let i=0;i<n;i++){
      const a=this.agents[(start+i)%n]
      if(a.e>0)this.behave(a,animals,resources,onBite)
    }
    this.food=this.food.filter(f=>{
      if(f.e<=0)return false
      if(this.random()>.0016)return true
      this.flow.loss+=f.e
      return false
    })
    let died=0
    for(let i=0;i<n;i++){
      const a=this.agents[i]
      if(a.age>=a.life||a.e<=0){
        this.totals.deaths++
        died|=this.open?1:1<<a.k
        if(a.e>0){
          this.flow.loss+=a.e*.55
          this.mote(2,a.x,a.y,a.e*.45,false)
          a.e=0
        }
      }else if(a.e>=122&&!a.cool&&this.agents.length<LIMIT){
        const angle=this.random()*TAU
        this.add(a.k,a.x+Math.cos(angle)*34,a.y+Math.sin(angle)*34,a)
      }
    }
    if(died){
      this.agents=this.agents.filter(a=>a.e>0)
      if(this.open){
        if(!this.agents.length)this.note('death','全部个体灭绝')
      }else for(let k=0;k<4;k++)if((died & (1<<k))&&!this.agents.some(a=>a.k===k))
        this.note('death',kinds[k].name+' 在当前世界灭绝')
    }
    if(this.t%SAMPLE===0)this.sample()
  }
  run(ticks){for(let i=0;i<ticks;i++)this.tick();return this}
}
