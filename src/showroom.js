import {gatesFor} from './precision.js'

export const finishes=[
  ['Alpine silver','#aebac6'],['Glacier white','#edf4f9'],['Obsidian','#263245'],
  ['Signal red','#ec3026'],['Lake blue','#238bd5'],['Pine green','#187560'],
  ['Sunburst','#ffb234']
]
export const fleet=[
  {model:'W201',name:'Mercedes-Benz 190 E',edition:'2.5-16 Evolution II',year:1990,stock:0},
  {model:'E30',name:'BMW M3',edition:'E30',year:1989,stock:3},
  {model:'E34',name:'BMW M5',edition:'E34',year:1993,stock:4}
]
export const lighting=['Dusk','Aurora','Dawn']
export function preferences(data){
  // Earlier releases stored an index into a two-car garage.
  const id=data.vehicle??['E30','E34'][data.car]
  const carIndex=Math.max(0,fleet.findIndex(c=>c.model===id))
  const paint=fleet.map(c=>{
    const n=data.paint?.[c.model]
    return Number.isInteger(n)&&finishes[n]?n:c.stock
  })
  const light=lighting.includes(data.light)?data.light:lighting[0]
  return {carIndex,paint,light}
}
export function routePreview(svg,track,competitive){
  svg.replaceChildren()
  if(!track){svg.style.display='none';return}
  svg.style.display=''
  const points=[]
  for(let s=0;s<track.length;s+=5)points.push(track.at(s))
  const x=points.map(p=>p.x),z=points.map(p=>p.z)
  const left=Math.min(...x),right=Math.max(...x),top=Math.min(...z),bottom=Math.max(...z)
  const scale=Math.min(88/(right-left),58/(bottom-top))
  const project=p=>[50+(p.x-(left+right)/2)*scale,35+(p.z-(top+bottom)/2)*scale]
  function draw(type,attrs){
    const el=document.createElementNS('http://www.w3.org/2000/svg',type)
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
    svg.append(el)
  }
  const d='M'+points.map(p=>project(p).map(x=>x.toFixed(1)).join(',')).join('L')+'Z'
  draw('path',{d,fill:'none',stroke:'#e1eeff','stroke-width':2.6,'stroke-linejoin':'round'})
  const dot=(p,r,fill)=>{
    const [cx,cy]=project(p)
    draw('circle',{cx,cy,r,fill,stroke:'#112442','stroke-width':1.3})
  }
  if(competitive)for(const g of gatesFor(track))dot(g.p,3,'#ffca64')
  dot(points[0],4,'#ff5036')
}
