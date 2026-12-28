import {W,H,wrap,clamp,delta,radius,reach} from './world.js'
import {phenotype,tint} from './evolution.js'
import {ocean,sprite,appendages,particle} from './art.js'

export class View{
  constructor(canvas){
    this.canvas=canvas
    this.c=canvas.getContext('2d',{alpha:false})
    this.bg=ocean()
    this.motes=[null,particle(1),particle(2)]
    this.reset()
    this.resize()
  }
  reset(){
    this.x=W/2;this.y=H/2;this.zoom=1
    this.focus=0;this.follow=false;this.filter=-1
    this.layer='normal';this.tool='select';this.hover=0;this.pointer=null
    this.trails=new Map()
    this.sky=null
    this.updateScale()
  }
  resize(){
    const w=this.w=this.canvas.clientWidth,h=this.h=this.canvas.clientHeight
    this.dpr=Math.min(devicePixelRatio||1,2)
    this.canvas.width=w*this.dpr;this.canvas.height=h*this.dpr
    this.c.setTransform(this.dpr,0,0,this.dpr,0,0)
    this.portrait=w<h
    this.updateScale()
    const shade=this.c.createRadialGradient(w*.52,h*.47,Math.min(w,h)*.2,w*.5,h*.5,Math.hypot(w,h)*.5)
    shade.addColorStop(0,'#010a1100')
    shade.addColorStop(1,'#0107118c')
    this.shade=shade;this.sky=null
  }
  updateScale(){
    this.sx=(this.portrait?this.h:this.w)*this.zoom/W
    this.sy=(this.portrait?this.w:this.h)*this.zoom/H
    this.unit=Math.sqrt(this.sx*this.sy)
  }
  local(e){
    const box=this.canvas.getBoundingClientRect()
    return [e.clientX-box.left,e.clientY-box.top]
  }
  coords(x,y){
    x-=this.w/2;y-=this.h/2
    return [wrap(this.x+(this.portrait?y:x)/this.sx,W),wrap(this.y+(this.portrait?-x:y)/this.sy,H)]
  }
  pos(a){
    const u=delta(a.x-this.x,W)*this.sx,v=delta(a.y-this.y,H)*this.sy
    return this.portrait?[this.w/2-v,this.h/2+u]:[this.w/2+u,this.h/2+v]
  }
  pan(dx,dy){
    this.follow=false
    ;[this.x,this.y]=this.coords(this.w/2-dx,this.h/2-dy)
  }
  scale(z,x=this.w/2,y=this.h/2){
    z=clamp(z,1,5)
    const ratio=z/this.zoom
    if(!this.follow&&ratio!==1)this.pan((x-this.w/2)*(1-ratio)/ratio,(y-this.h/2)*(1-ratio)/ratio)
    this.zoom=z;this.updateScale()
  }
  range(x,y,d){
    this.c.ellipse(x,y,d*(this.portrait?this.sy:this.sx),d*(this.portrait?this.sx:this.sy),0,0,Math.PI*2)
  }
  size(a){return radius(a)*this.unit*(this.w<600?1.18:1.14)}
  pick(w,x,y){
    let closest=null,dist=Infinity
    for(const a of w.agents){
      const [px,py]=this.pos(a),d=Math.hypot(px-x,py-y)
      if(d<dist&&d<Math.max(16,this.size(a)*1.38+4)){closest=a;dist=d}
    }
    return closest
  }
  background(w,key){
    const {w:width,h:height,unit}=this
    const bg=this.sky??=document.createElement('canvas')
    bg.width=width;bg.height=height
    const c=bg.getContext('2d',{alpha:false})
    c.drawImage(this.bg,0,0,width,height)
    if(w.open){
      // The local light factor peaks at the centre and at the wrapped corners.
      for(const spot of [{x:0,y:0},{x:W/2,y:H/2}]){
        const [px,py]=this.pos(spot)
        const spanX=(this.portrait?H*this.sy:W*this.sx)
        const spanY=(this.portrait?W*this.sx:H*this.sy)
        for(const x of [px-spanX,px,px+spanX])for(const y of [py-spanY,py,py+spanY]){
          const r=unit*365
          if(x<-r||y<-r||x>width+r||y>height+r)continue
          const g=c.createRadialGradient(x,y,0,x,y,r)
          g.addColorStop(0,'#43b6cd1c');g.addColorStop(1,'#23c1d000')
          c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
        }
      }
    }
    for(const patch of w.patches){
      const [x,y]=this.pos(patch),r=unit*176
      if(x<-r||y<-r||x>width+r||y>height+r)continue
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,'#0beea30e');g.addColorStop(1,'#16a79200')
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
    this.skyKey=key
  }
  draw(w,subtick=0){
    const {c,unit,w:width,h:height}=this,clock=w.t+subtick
    const focus=w.agents.find(a=>a.id===this.focus)
    if(focus&&this.follow){this.x=focus.x;this.y=focus.y}
    const key=[this.x,this.y,this.zoom,w.seed].join('/')
    if(!this.follow&&(!this.sky||this.skyKey!==key))this.background(w,key)
    c.drawImage(this.follow?this.bg:this.sky,0,0,width,height)
    for(let i=0;i<240;i++){
      const x=wrap(i*172.75+Math.sin(clock*.008+i)*8+clock*.035,width)
      const y=wrap(i*i*4.117+clock*.05+Math.sin(clock*.005+i)*12,height)
      c.fillStyle=i%3?'#6feaff50':'#acf9dd87'
      c.fillRect(x,y,1.4,1.4)
    }
    for(const f of w.food){
      const [x,y]=this.pos(f)
      const r=(8+Math.min(6,f.e*.39)+2*Math.sin(f.x+clock*.056))*unit
      if(x<-r||y<-r||x>width+r||y>height+r)continue
      c.drawImage(this.motes[f.k],x-r,y-r,r*2,r*2)
    }
    if(this.layer==='trails'||focus)this.drawTrails()
    if(w.open)this.drawInteractions(w,clock)
    for(const a of w.agents){
      let [x,y]=this.pos(a)
      const r=this.size(a)
      if(x< -4*r||y< -4*r||x>width+4*r||y>height+4*r)continue
      const phase=clock*.155+a.id*12.7,kind=phenotype(a)
      const highlight=a===focus||a.id===this.hover&&this.tool==='select'
      const theta=Math.atan2(Math.sin(a.theta)*this.sy,Math.cos(a.theta)*this.sx)+(this.portrait?Math.PI/2:0)
      if(!this.follow||a!==focus){
        x+=Math.cos(theta)*unit*subtick;y+=Math.sin(theta)*unit*subtick
      }
      if(this.filter>=0&&this.filter!==kind&&!highlight)c.globalAlpha=.18
      if(this.layer==='energy'){
        const power=clamp(a.e/122)
        c.globalAlpha*=.28+power*.72
        c.beginPath();c.arc(x,y,r*1.55,-Math.PI/2,-Math.PI/2+power*2*Math.PI)
        c.lineWidth=2;c.strokeStyle=power<.33?'#ff8568':power<.66?'#ffd27d':'#5dffba';c.stroke()
      }
      c.save()
      c.translate(x,y);c.rotate(theta)
      const wave=.032*Math.sin(phase*.47)
      c.scale(r*(1+wave),r*(1-wave))
      if(w.open)c.scale(.85+.3*a.g.speed,1.1-.2*a.g.speed)
      appendages(c,kind,phase)
      c.drawImage(sprite(kind,a.id%5,r*4.44*this.dpr),-2.22,-2.22,4.44,4.44)
      c.restore()
      c.globalAlpha=1
      if(a.flash&&(a.act===7||a.act===5)||a.hurt>15){
        const f=a.hurt>15?(a.hurt-15)/15:a.flash/22
        c.globalAlpha=f*.73
        c.strokeStyle=a.hurt>15?'#ff846e':a.act===5?'#ffd489':'#a6fff0'
        c.lineWidth=1.2;c.beginPath();c.arc(x,y,r*(2.9-f*1.6),0,Math.PI*2);c.stroke()
        c.globalAlpha=1
      }
      if(highlight){
        if(a===focus){
          c.beginPath();this.range(x,y,reach(a))
          c.strokeStyle='#81f9d18a';c.lineWidth=1;c.setLineDash([3,6]);c.stroke();c.setLineDash([])
          c.fillStyle='#85fad608';c.fill()
        }
        const d=Math.max(21,r*1.65)
        c.strokeStyle='#e2fffb';c.lineWidth=1.8
        for(let i=0;i<4;i++){
          c.beginPath();c.arc(x,y,d,i*Math.PI/2+.42,(i+1)*Math.PI/2-.42);c.stroke()
        }
        c.font='600 12px monospace';c.textAlign='center';c.fillStyle='#dffff7'
        c.fillText('#'+String(a.id).padStart(3,'0'),x,y-d-6)
      }
    }
    c.fillStyle=this.shade;c.fillRect(0,0,width,height)
    if(this.pointer&&['feed','clear','seed'].includes(this.tool)){
      c.beginPath();this.range(...this.pointer,this.tool==='seed'?20:85)
      c.fillStyle=this.tool==='clear'?'#ff886822':'#51ffd121';c.fill()
      c.strokeStyle=this.tool==='clear'?'#ff9170':'#6af9cb';c.lineWidth=1.5;c.stroke()
    }
  }
  drawInteractions(w,clock){
    const c=this.c
    const expanded=this.layer==='exchange'
    for(const a of w.agents){
      const [x,y]=this.pos(a)
      const signal=a.motor[3]
      if(expanded&&Math.abs(signal)>.04){
        const u=(clock%32)/32
        c.globalAlpha=(1-u)*Math.abs(signal)*.8
        c.strokeStyle=signal>0?'#64efca':'#b9a0ff'
        c.lineWidth=1.7
        c.beginPath();this.range(x,y,20+u*90);c.stroke()
        c.globalAlpha=1
      }
      if(!a.peer||a.bite<(expanded?22:46))continue
      const peer=w.agents.find(b=>b.id===a.peer)
      if(!peer)continue
      const [X,Y]=this.pos(peer)
      if(Math.abs(X-x)>this.w/2||Math.abs(Y-y)>this.h/2)continue
      const give=a.giving
      const t=(58-a.bite)/(expanded?37:13)
      const u=give?t:1-t
      c.globalAlpha=1-t
      c.strokeStyle=c.fillStyle=give?'#ffe08b':'#ff745a'
      c.lineWidth=2
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
      c.beginPath();c.arc(x+(X-x)*u,y+(Y-y)*u,3.6,0,Math.PI*2);c.fill()
      c.globalAlpha=1
    }
  }
  record(w){
    if(w.t%3||this.layer!=='trails'&&!this.focus)return
    const valid=new Set()
    for(const a of w.agents){
      if(this.layer!=='trails'&&a.id!==this.focus)continue
      valid.add(a.id)
      const trail=this.trails.get(a.id)??[]
      trail.push({x:a.x,y:a.y,color:tint(a)})
      if(trail.length>60)trail.shift()
      this.trails.set(a.id,trail)
    }
    for(const id of this.trails.keys())if(!valid.has(id))this.trails.delete(id)
  }
  drawTrails(){
    const {c}=this
    for(const [id,line] of this.trails){
      if(this.layer!=='trails'&&id!==this.focus)continue
      c.beginPath()
      let prev
      for(const p of line){
        const [x,y]=this.pos(p)
        if(!prev||Math.abs(x-prev[0])>this.w/2||Math.abs(y-prev[1])>this.h/2)c.moveTo(x,y)
        else c.lineTo(x,y)
        prev=[x,y]
      }
      c.lineWidth=id===this.focus?2:1.1
      c.strokeStyle=line[0].color+'90';c.stroke()
    }
  }
}
