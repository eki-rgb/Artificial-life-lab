export function plot(canvas,series,compact=false){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  const dpr=Math.max(2,devicePixelRatio)
  canvas.width=width*dpr;canvas.height=height*dpr
  const c=canvas.getContext('2d')
  c.scale(dpr,dpr)
  const data=series.flatMap(s=>s.values)
  const hi=Math.max(...data),lo=Math.min(...data),range=Math.max(hi-lo,1)
  const max=hi+range*.12,min=compact?Math.max(0,lo-range*.18):0
  const left=compact?0:40,right=width-6,bottom=height-4
  const X=t=>left+(right-left)*t,Y=v=>bottom-(v-min)/(max-min)*(bottom-4)
  c.font='11px monospace';c.fillStyle='#8da1b4'
  for(let i=0;i<4;i++){
    const y=bottom-(bottom-4)*i/3
    c.beginPath();c.moveTo(left,y);c.lineTo(width,y)
    c.strokeStyle='#92adce2a';c.setLineDash([3,4]);c.stroke()
    if(!compact)c.fillText((min+i/3*(max-min)).toFixed(max<3?2:0),0,y+4)
  }
  c.setLineDash([])
  for(const {values,color,dashed} of series){
    c.setLineDash(dashed?[6,4]:[])
    const n=values.length
    const coords=values.map((v,i)=>[X(n===1?1:i/(n-1)),Y(v)])
    c.beginPath()
    coords.forEach(([x,y],i)=>{
      if(i===0)c.moveTo(x,y)
      else if(compact&&i<n-1){
        const [u,v]=coords[i+1]
        c.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2)
      }else c.lineTo(x,y)
    })
    c.strokeStyle=color;c.lineWidth=compact?2:1.7;c.lineJoin='round';c.stroke()
    const [x,y]=coords.at(-1)
    if(compact&&n>1){
      c.lineTo(right,bottom);c.lineTo(left,bottom)
      const g=c.createLinearGradient(0,0,0,bottom)
      g.addColorStop(0,color+'45');g.addColorStop(1,color+'02')
      c.fillStyle=g;c.fill()
      c.shadowBlur=9;c.shadowColor=color
    }
    c.beginPath();c.arc(x,y,compact?3:2.5,0,Math.PI*2)
    c.fillStyle=color;c.fill()
  }
}
