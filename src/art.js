import {clamp} from './world.js'
const tau=Math.PI*2
function noiseSeed(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function surface(w,h=w){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function circle(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau)
  c.fillStyle=fill;c.fill()
}
function gradient(c,x,y,r,colors){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function glow(c,x,y,r,color){
  circle(c,x,y,r,gradient(c,x,y,r,[color+'cc',color+'59',color+'16',color+'00']))
}

// Value noise with finer structure following broad eddies.
export function ocean(){
  const c=surface(896,672),{width:w,height:h}=c.canvas
  const rand=noiseSeed(74),cells=Float32Array.from({length:65536},rand)
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y),base=ix+iy*256+16384
    let u=x-ix,v=y-iy
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return (cells[base&65535]*(1-u)+cells[(base+1)&65535]*u)*(1-v)+
      (cells[(base+256)&65535]*(1-u)+cells[(base+257)&65535]*u)*v
  }
  const img=c.createImageData(w,h)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h
    const a=3.9*u+noise(u*4,v*5)*.98,b=3*v+noise(u*4+12,v*3)
    let n=0,amp=.69,f=1
    for(let j=0;j<8;j++){
      n+=amp*noise(a*f,b*f)
      amp*=.55;f*=2.08
    }
    const d=Math.hypot(u-.5,v-.5)
    const light=clamp(n-.51,0,1.3)**2*(.4+1.45*d)+.04
    const grain=(rand()-.5)*4,blue=noise(u*4-10,v*2+4)
    img.data[i++]=3+light*8+grain
    img.data[i++]=12+light*(68-blue*23)+grain+3*blue
    img.data[i++]=21+light*(47+blue*52)+grain+8*blue
    img.data[i++]=255
  }
  c.putImageData(img,0,0)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<5600;i++){
    const x=rand()*w,y=rand()*h,r=rand()
    c.globalAlpha=rand()*.46+.05
    if(i<410){
      c.globalAlpha*=.43
      const size=1+rand()**3*13
      glow(c,x,y,size,i%3?'#359dbd':'#49cdae')
      if(i%6===2){c.lineWidth=.6;c.strokeStyle='#54c0d67a';c.stroke()}
    }else circle(c,x,y,.18+.87*r**5,i%3?'#679fbb':'#70e3ce')
  }
  return c.canvas
}
const palettes=[
  ['#b6ffda','#39fba6','#06b980','#034335'],
  ['#a2faff','#33cdff','#1380ef','#072c68'],
  ['#f3caff','#be8aff','#8d4afe','#381e73'],
  ['#ffe594','#ff8660','#ff4739','#791f24'],
  ['#edffff','#a0e8fc','#47aece','#123c5b']
]
const atlases=new Map()
export function microbe(k,variant=0){
  const key=5*variant+k
  if(atlases.has(key))return atlases.get(key)
  const rand=noiseSeed(77+key*113),c=surface(400)
  c.translate(200,200);c.scale(90,90)
  const [hi,mid,lo,dark]=palettes[k]
  if(k===4)k=0
  const offset=rand()*tau,segments=[6+variant%3,4,8,10+variant%4][k]
  function edge(t){
    const lobes=Math.cos(t*segments+offset)
    return 1+.044*Math.cos(t*3+offset)+.031*Math.sin(5*t-offset)+.022*Math.cos(2*t)
      +[.082*lobes+.031*Math.sin(13*t),.024*lobes,.112*lobes,.087*lobes][k]
  }
  function xy(t,f=1){
    const r=edge(t)*f
    return [r*Math.cos(t)*(k===1?1.26:k===2?.94:1),r*Math.sin(t)*(k===1?.72:1)]
  }
  function boundary(scale=1){
    c.beginPath()
    for(let i=0;i<=180;i++)c.lineTo(...xy(tau*i/180,scale))
    c.closePath()
  }
  function stroke(color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function vesicle(x,y,r,color){
    circle(c,x,y,r,gradient(c,x-r*.23,y-r*.22,r*1.4,[color+'a8',lo+'2a',dark+'8a',hi+'70']))
    stroke(color+'96',.011)
    circle(c,x-r*.34,y-r*.42,r*.2,hi+'b0')
  }
  c.globalAlpha=.78
  glow(c,0,0,2.24,lo)
  c.globalAlpha=1
  const count=[46,72,32,segments][k]
  for(let i=0;i<count;i++){
    const t=(tau*i-(k===3?offset:0))/count
    const [x,y]=xy(t,.94),[u,v]=xy(t+.075,.94)
    const length=k===3?1.27+rand()*.57:k===1?1.09+rand()*.27:1.025+rand()*.1
    const [p,q]=xy(t,length)
    c.beginPath();c.moveTo(x,y)
    if(k===3){
      c.moveTo(...xy(t-.14,.93))
      c.quadraticCurveTo(x*1.13,y*1.13,p,q)
      c.quadraticCurveTo(u*1.14,v*1.14,...xy(t+.14,.93))
      c.fillStyle=mid+'a8';c.fill()
      stroke(mid+'cc',.018)
      circle(c,p,q,.027,hi)
    }else{
      c.quadraticCurveTo(u,v,p-(k===1?.15:.02),q)
      stroke(mid+'97',k===1?.02:.013)
      if(k===2||i%5===0)circle(c,p-(k===1?.15:.02),q,.016+rand()*.021,hi+'c4')
    }
  }
  boundary()
  c.fillStyle=gradient(c,-.15,-.15,1.4,[lo+'dc',dark+'ea',dark+'ce',lo+'8a',mid+'aa'])
  c.fill()
  c.save();c.clip()
  for(let i=0;i<100;i++){
    const t=rand()*tau
    c.beginPath()
    c.moveTo(...xy(t,rand()*.58))
    c.quadraticCurveTo(...xy(t+.15,.73),...xy(t,1))
    stroke(mid+'21',.009)
  }
  for(let i=0;i<segments;i++){
    const t=(tau*i-offset)/segments,[x,y]=xy(t,k===1?.7:.74)
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(...xy(t+.23,.59),...xy(t,1))
    stroke(hi+'5e',.019)
    c.save()
    c.translate(x,y);c.rotate(t);c.scale(k===0?1.35:1,.85)
    vesicle(0,0,.065+rand()*.092,mid)
    c.restore()
  }
  for(let i=0;i<195;i++){
    const [x,y]=xy(rand()*tau,Math.sqrt(rand()))
    if(i<19)vesicle(x,y,rand()*.076+.018,mid)
    else circle(c,x,y,.005+rand()*.024,i%2?hi+'99':mid+'96')
  }
  boundary();stroke(mid+'55',.27);stroke(mid+'88',.14)
  c.restore()
  boundary(.876);stroke(hi+'9d',.019)
  boundary(1.031);stroke(mid+'7c',.024)
  boundary();stroke(mid,.053);stroke(hi+'c9',.023)
  c.globalCompositeOperation='lighter'
  glow(c,-.21,-.26,.82,lo)
  c.globalCompositeOperation='source-over'
  const x=k===1?.36:(rand()-.5)*.32,y=(rand()-.5)*.22
  const size=[.326,.27,.39,.35][k]
  if(k===1)vesicle(-.32,.04,.23,hi)
  if(k===2)for(let i=0;i<5;i++){
    const t=tau*i/5
    vesicle(x+.37*Math.cos(t),y+.37*Math.sin(t),.14,hi)
  }
  circle(c,x,y,size*1.2,dark+'9d')
  stroke(mid+'da',.03)
  glow(c,x,y,size*1.58,mid)
  circle(c,x,y,size,gradient(c,x-.05,y-.08,size*1.35,['#ffffff',hi,mid,lo]))
  stroke(hi,.025)
  for(let i=0;i<18;i++){
    const t=rand()*tau,d=rand()*size*.87
    circle(c,x+Math.cos(t)*d,y+Math.sin(t)*d,.009+rand()*.032,i%2?dark+'68':'#ffffffa8')
  }
  circle(c,x-size*.3,y-size*.32,size*.25,'#ffffffd4')
  atlases.set(key,c.canvas)
  return c.canvas
}
export function particle(k){
  const c=surface(64),color=k===1?'#85ff89':'#ffc568'
  glow(c,32,32,32,color)
  glow(c,32,32,14,color)
  circle(c,32,32,5.4,k===1?'#d9ffad':'#ffebaf')
  return c.canvas
}
export function appendages(c,k,phase){
  const count=[1,2,6,0,0][k]
  const [hi,mid]=palettes[k]
  for(let i=0;i<count;i++){
    const spread=count===1?0:i/(count-1)-.5
    const len=(k===2?2.18-Math.abs(spread)*1.3:k===0?.85:2.15)+.23*Math.sin(i*13+phase*.25)
    const base=k===1?.94:.63
    c.beginPath()
    let y
    for(let j=0;j<=14;j++){
      const u=j/14
      const wave=Math.sin(phase-6*u+spread*2)*.28+Math.sin(phase*.64-3*u)*.28
      y=spread*((k===2?1.2:.39)+u*.8)+wave*(u+.08)
      c.lineTo(-base-u*len,y)
    }
    c.strokeStyle=mid+(k===0?'82':'ae');c.lineWidth=k===2?.033:.045;c.stroke()
    if(k===2||k===1)circle(c,-base-len,y,.044,hi+'d7')
  }
}
const mipmaps=new Map()
export function sprite(k,v,pixels){
  if(pixels>222)return microbe(k,v)
  const size=pixels<=106?100:200,key=size+k*5+v
  if(!mipmaps.has(key)){
    const c=surface(size)
    c.imageSmoothingQuality='high'
    c.drawImage(microbe(k,v),0,0,size,size)
    mipmaps.set(key,c.canvas)
  }
  return mipmaps.get(key)
}
