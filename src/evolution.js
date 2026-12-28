// Movement has no target-selection rules. The four motor channels read local
// projections and the previous output. Each individual carries its own weights.
import {World, W,H,LIMIT,ARCHIVE,clamp,wrap,delta,radius,reach,velocity,vitality,bin,near,settings} from './world.js'

export const OPEN=4
export const rules={
  ...settings,
  mutation:{name:'变异强度',icon:'dna',init:22,max:50},
  attack:{name:'接触抽取',icon:'target',init:100,max:180},
  sharing:{name:'接触外送',icon:'link',init:100,max:150},
  memory:{name:'神经反馈',icon:'trails',init:100,max:150},
  signal:{name:'信号接收',icon:'activity',init:100,max:150}
}
export const traits={speed:'游速',sense:'感知',shell:'护甲',solar:'采光',green:'绿粒',amber:'碎屑',port:'接触'}
export const resources=['solar','green','amber','port']
export const sources=['光能','营养粒子','碎屑','接触抽取']
export const colors=['#51edb1','#56caff','#c19aff','#ff896c']
export const inputs=['常量','能量','近时受损','绿粒左右','绿粒前后','碎屑左右','碎屑前后','邻体左右','邻体前后','邻体能差','邻体色差','邻体信号','上次转向','上次推进','上次流向','上次信号']
export const outputs=['转向','推进','流向','信号']
export const N=inputs.length, SYNAPSES=N*outputs.length
const TAU=Math.PI*2
const zeros=()=>[0,0,0,0]
const founder={speed:.5,sense:.5,shell:.5,solar:.25,green:.25,amber:.25,port:.25}

export function illumination(x,y){
  return 1+.72*Math.cos(TAU*x/W)*Math.cos(TAU*y/H)
}

export function respond(brain,sensors){
  const out=zeros()
  for(let o=0;o<4;o++){
    let z=0
    for(let i=0;i<N;i++)z+=brain[o*N+i]*sensors[i]
    out[o]=Math.tanh(z)
  }
  return out
}

// An observational partition of continuous variation, never used for decisions.
// Representatives are visited in increasing birth ID. This is a resolution
// dependent summary, not reproductive isolation.
export function distance(a,b){
  let body=0,net=0
  for(const key in traits)body+=(a.g[key]-b.g[key])**2
  for(let i=0;i<SYNAPSES;i++)net+=(a.brain[i]-b.brain[i])**2
  return Math.sqrt(body+net*.018)
}
export function clusters(agents,threshold=.56){
  const groups=[]
  for(const a of agents){
    let best=threshold,match
    for(const group of groups){
      const d=distance(a,group.rep)
      if(d<best){match=group;best=d}
    }
    if(!match){match={rep:a,members:[]};groups.push(match)}
    match.members.push(a)
  }
  return groups.sort((a,b)=>b.members.length-a.members.length)
}

export class Evolution extends World{
  constructor(seed=427,n=90){
    super(seed,OPEN,[])
    this.open=true
    this.history=[];this.log=[]
    this.income=zeros()
    this.sent=0
    this.replies=0
    this.kills=0
    for(let i=0;i<n;i++)this.add(null,this.random()*W,this.random()*H)
    this.note('world','共祖之海 · '+n+' 个同基因副本，初始连接为零')
    this.sample()
  }
  get rules(){return rules}
  add(_,x,y,parent=null){
    if(this.agents.length>=LIMIT)return null
    const id=++this.id, g={...(parent?.g??founder)}
    const brain=parent?parent.brain.slice():Array(SYNAPSES).fill(0)
    const changed=[]
    let edits=0
    if(parent){
      const p=this.p.mutation/100
      for(const name of ['speed','sense','shell']){
        if(this.random()<p)g[name]=clamp(g[name]+(this.random()-.5)*.54)
      }
      // Shift a limited assimilation budget, never assign diets or roles.
      for(let i=0;i<4;i++)if(this.random()<p){
        const j=(i+1+Math.floor(this.random()*3))%4
        const amount=Math.min(g[resources[i]],.04+.24*this.random())
        g[resources[i]]-=amount
        g[resources[j]]+=amount
      }
      for(const key in traits)if(g[key]!==parent.g[key])changed.push(key)
      for(let i=0;i<SYNAPSES;i++)if(this.random()<p/6){
        brain[i]=this.random()<.09?0:clamp(brain[i]+(this.random()-.5)*2.6,-3,3)
        if(brain[i]!==parent.brain[i])edits++
      }
    }
    const a={id,x:wrap(x,W),y:wrap(y,H),theta:this.random()*TAU,turn:0,act:0,flash:0,
      g,brain,changed,edits,motor:zeros(),sensors:Array(N).fill(0),income:zeros(),
      age:parent?0:Math.floor(this.random()*950),life:1850+Math.floor(this.random()*900),
      e:parent?(parent.e-10)/2:60+this.random()*54,gen:parent?parent.gen+1:1,
      family:parent?.family??id,parent:parent?.id??0,kids:0,cool:parent?280:Math.floor(this.random()*330),
      bite:0,hurt:0,help:0,to:0,when:0,giving:false,sent:0,received:0,peer:0}
    this.agents.push(a)
    this.pedigree.push({id,parent:a.parent,gen:a.gen,t:this.t,g,edits})
    if(this.pedigree.length>ARCHIVE)this.pedigree.shift()
    if(!parent)this.flow.input+=a.e
    else{
      this.flow.loss+=10
      parent.e=a.e;parent.kids++;parent.cool=335;parent.act=7;parent.flash=22
      this.totals.births++
      this.totals.mutations+=changed.length+edits
      if(edits||changed.length){
        const detail=[...changed.map(k=>traits[k]),...(edits?[edits+' 条连接']:[])]
        this.note('mutate','#'+parent.id+' → #'+id+' · '+detail.join('、'))
      }
      if(a.gen>this.high){
        this.high=a.gen
        this.note('birth','#'+id+' 首次抵达第 '+a.gen+' 代')
      }
    }
    return a
  }
  introduce(sample,x,y){
    const a=this.add(null,x,y)
    if(!a)return null
    // The birth record and the new organism share this fresh trait object.
    Object.assign(a.g,sample.g)
    a.brain=sample.brain.slice()
    this.note('edit','引入样本 '+sample.source+' / #'+sample.id+' → #'+a.id+' ('+Math.round(a.x)+', '+Math.round(a.y)+')')
    return a
  }
  absorb(a,channel,amount,efficiency){
    const before=a.e
    this.take(a,amount,efficiency)
    a.income[channel]+=a.e-before
    this.income[channel]+=a.e-before
  }
  // The same signed, lossy port is available to every body, including clones.
  // Positive output sends, negative output draws. No family/cluster lookup.
  contact(a,b){
    const m=a.motor[2]
    if(Math.abs(m)<=.18||a.bite||!a.g.port)return
    const outward=m>0
    const power=(Math.abs(m)-.18)*a.g.port*87
    const amount=outward?Math.min(a.e,power*this.p.sharing/100):
      Math.min(b.e,power*this.p.attack/100*(1-.65*b.g.shell))
    if(!amount)return
    a.bite=58;a.flash=14;a.peer=b.id;a.giving=outward
    if(outward){
      a.e-=amount
      const before=b.e
      this.take(b,amount,.94)
      b.received+=b.e-before
      a.sent+=amount;this.sent+=amount
      if(b.to===a.id&&this.t-b.when<=180){this.replies++;b.to=0}
      a.to=b.id;a.when=this.t;a.act=5
      if(++this.totals.gifts===1)this.note('aid','首次外送 · #'+a.id+' → #'+b.id)
    }else{
      b.e-=amount;b.hurt=30
      this.absorb(a,3,amount,.76)
      a.act=4
      if(++this.totals.bites===1)this.note('aid','首次抽取 · #'+a.id+' ← #'+b.id)
      if(!b.e&&++this.kills===1)this.note('death','首次致死抽取 · #'+a.id+' ← #'+b.id)
    }
  }
  behave(a,animals,foods){
    a.age++
    if(a.cool)a.cool--
    if(a.bite)a.bite--
    if(a.hurt)a.hurt--
    if(a.flash)a.flash--
    else a.act=0
    const r=radius(a),range=reach(a)
    let nearD=range**2,other=null,shade=0,rx=0,ry=0
    const nearest=[range**2,range**2,range**2],targets=[null,null,null]
    for(const bucket of near[bin(a)]){
      for(const b of animals[bucket]){
        if(a===b||b.e<=0)continue
        const dx=delta(b.x-a.x,W),dy=delta(b.y-a.y,H),d=dx*dx+dy*dy
        if(d>25600)continue
        shade+=(1-d/25600)*b.g.solar
        if(d<nearD){nearD=d;other=b}
        if(d<2500){
          const gap=.96*(r+radius(b))
          if(d<gap*gap){
            const push=(gap/Math.sqrt(d+.0001)-1)*.26
            rx-=dx*push;ry-=dy*push
          }
        }
      }
      for(const f of foods[bucket]){
        if(!f.e)continue
        const d=delta(f.x-a.x,W)**2+delta(f.y-a.y,H)**2
        if(d<nearest[f.k]){targets[f.k]=f;nearest[f.k]=d}
      }
    }
    const s=a.sensors,ca=Math.cos(a.theta),sa=Math.sin(a.theta)
    s[0]=1;s[1]=clamp(a.e/65-1,-1,1);s[2]=a.hurt/30
    targets[0]=other
    for(let i=0;i<3;i++){
      const b=targets[i],offset=i===0?7:2*i+1
      if(!b){s[offset]=0;s[offset+1]=0;continue}
      const dx=delta(b.x-a.x,W),dy=delta(b.y-a.y,H)
      const scale=1/Math.sqrt(dx*dx+dy*dy+1)-1/(range+1)
      s[offset]=(dy*ca-dx*sa)*scale
      s[offset+1]=(dx*ca+dy*sa)*scale
    }
    s[9]=other?clamp((other.e-a.e)/80,-1,1):0
    s[10]=other?(Math.abs(other.g.solar-a.g.solar)+Math.abs(other.g.port-a.g.port))*.5:0
    s[11]=other?other.motor[3]*this.p.signal/100:0
    for(let i=0;i<4;i++)s[12+i]=a.motor[i]*this.p.memory/100
    a.motor=respond(a.brain,s)
    const light=illumination(a.x,a.y)*.62*a.g.solar**1.02*(this.p.light/80)/(1+1.48*shade)
    this.flow.input+=light
    this.absorb(a,0,light,1)
    for(let i=1;i<=2;i++)if(targets[i]&&nearest[i]<(r+4)**2&&a.e<151&&a.g[resources[i]]>0){
      const f=targets[i]
      this.absorb(a,i,f.e,a.g[resources[i]]**.46)
      f.e=0
      if(!a.flash){a.act=6;a.flash=9}
    }
    if(other&&nearD<(r+radius(other)+5)**2)this.contact(a,other)
    a.turn=.9*a.turn+(this.random()-.5)*.044
    a.theta=wrap(a.theta+a.turn+.18*a.motor[0],TAU)
    const thrust=1+.85*a.motor[1],v=velocity(a)*thrust
    a.x=wrap(a.x+Math.cos(a.theta)*v+clamp(rx,-4,4),W)
    a.y=wrap(a.y+Math.sin(a.theta)*v+clamp(ry,-4,4),H)
    const cost=Math.min(a.e,(vitality(a)*(.76+.24*thrust**2)+.002*a.motor[3]**2)*this.p.cost/100)
    a.e-=cost;this.flow.loss+=cost
  }
  measure(){
    const n=this.agents.length,families=new Set()
    const means={speed:0,sense:0,shell:0,solar:0,green:0,amber:0,port:0}
    let energy=0,gen=0,links=0
    for(const a of this.agents){
      gen=Math.max(gen,a.gen)
      families.add(a.family)
      energy+=a.e
      for(const k in means)means[k]+=a.g[k]
      for(const v of a.brain)if(v)links++
    }
    if(n)for(const k in means)means[k]/=n
    const groups=clusters(this.agents)
    const entropy=groups.reduce((h,g)=>h-g.members.length/n*Math.log2(g.members.length/n),0)
    return {t:this.t,n,income:this.income.slice(),gen,families:families.size,means,links:links/(n||1),
      energy:energy/(n||1),clusters:groups.length,entropy,food:this.food.length,...this.totals,
      sent:this.sent,replies:this.replies,kills:this.kills}
  }
}
export function createWorld(seed,preset){
  return preset===OPEN?new Evolution(seed):new World(seed,preset)
}

// Display only: the allocation with the largest share gets a representative
// silhouette. Balanced budgets get a separate neutral rendering. No ID is stored.
export function phenotype(a){
  if(!a.brain)return a.k
  let best=0
  for(let i=1;i<4;i++)if(a.g[resources[i]]>a.g[resources[best]])best=i
  return a.g[resources[best]]<=.250001?4:best
}
export const appearance=['采光偏重','绿粒偏重','碎屑偏重','接触偏重','均衡投入']
export const tint=a=>colors[phenotype(a)]??'#b5f5ff'
