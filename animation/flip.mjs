import * as T from 'three'
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js'

const {width, height, start_frame:start, end_frame:end, settings:style} = window.job
const {ink,accent,turns,impacts} = style
const {sin,cos,PI} = Math
const ease = (x,a,b) => {
  const t = Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32,width/height,.1,70)
const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(width,height)
document.body.appendChild(renderer.domElement)
scene.add(camera)
const font = new FontFace('Jakarta','url(/type.woff2)',{weight:'200 800'})
document.fonts.add(await font.load())

function texture(w,h,paint) {
  const canvas = Object.assign(document.createElement('canvas'),{width:w,height:h})
  paint(canvas.getContext('2d'),w,h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
const paint = (color,shine=30,specular=0x272727) => new T.MeshPhongMaterial({color,shininess:shine,specular})
const flat = map => new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
const mesh = (p,geo,mat,x,y,z) => {
  const o=new T.Mesh(geo,mat)
  p.add(o)
  o.position.set(x,y,z)
  return o
}
const box = (p,w,h,d,r,m,x,y,z) => mesh(p,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
const plane = (p,w,h,m,x,y,z) => mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)
const disc = (p,r,d,m,x,y,z) => {
  const o=mesh(p,new T.CylinderGeometry(r,r,d,64),m,x,y,z)
  o.rotation.x=PI/2
  return o
}
const loop = (p,r,d,m,x,y,z) => mesh(p,new T.TorusGeometry(r,d,16,64),m,x,y,z)
function label(c,txt,x,y,size,color,align='center',weight=800) {
  c.font=weight+' '+size+'px Jakarta'
  c.textAlign=align
  c.fillStyle=color
  c.fillText(txt,x,y)
}
const shade = texture(192,192,c=>{
  const grad=c.createRadialGradient(96,96,0,96,96,96)
  for(const [p,a] of [[0,.95],[.3,.72],[.7,.18],[1,0]])grad.addColorStop(p,'rgba(44,22,8,'+a+')')
  c.fillStyle=grad
  c.fillRect(0,0,192,192)
})
function shadow(p,x,y,z,w,h,opacity) {
  const m=flat(shade)
  m.opacity=opacity
  return plane(p,w,h,m,x,y,z)
}
const brass=paint('#e4a34b',45,0xffe6ad), cream=paint('#ffecc8')
const teal=paint('#137b77',50), rim=paint('#074c50'), dark=paint('#102f34')
const red=paint(accent,35,0x703a21)
scene.add(new T.HemisphereLight(0xfffaff,0xffd0b3,1.36))
function light(x,y,z,color,intensity) {
  const l=new T.DirectionalLight(color,intensity)
  l.position.set(x,y,z)
  scene.add(l)
}
light(-5,5,7,0xfff3de,2.05)
light(4,4,1,0xffe6ad,1.8)
light(1,-2,3,0xb2ecff,.48)

// A sunlit workspace with soft window shadows and a folded sheet at the edge.
const desk=texture(1536,1536,(c,w,h)=>{
  const g=c.createLinearGradient(200,0,w,h)
  ;[[0,'#fff4cc'],[.48,'#ffdf9c'],[1,'#eca466']].forEach(([p,v])=>g.addColorStop(p,v))
  c.fillStyle=g
  c.fillRect(0,0,w,h)
  c.translate(770,770)
  c.rotate(-.48)
  c.filter='blur(25px)'
  c.fillStyle='#a6562536'
  for(const y of [-580,-446,355,509])c.fillRect(-1300,y,2600,83)
})
plane(scene,19,19,new T.MeshBasicMaterial({map:desk}),0,0,-.01)
const board=group(scene,0,.24)
board.scale.setScalar(.95)
const padShade=texture(768,900,(c,w,h)=>{
  c.filter='blur(30px)'
  c.fillStyle='#572508d9'
  c.beginPath()
  c.roundRect(81,81,w-162,h-162,64)
  c.fill()
})
plane(board,5.05,5.92,flat(padShade),.17,-.28,.002)
plane(board,4.83,5.68,flat(padShade),.04,-.08,.004)
box(board,3.97,4.75,.38,.18,dark,0,0,.22)
box(board,3.98,4.74,.15,.07,brass,0,0,.34)
box(board,4,4.76,.38,.18,teal,0,0,.565)
box(board,3.73,3.61,.13,.06,rim,0,.31,.744)
box(board,3.6,3.49,.14,.064,dark,0,.3,.75)
const ivory=paint('#f3d6a8',12,0x080808)
for(let i=0;i<7;i++)box(board,3.44,3.17,.042,.02,ivory,.011*sin(i),.22+i*.008,.839+i*.039)
for(const x of [-1.78,1.78])for(const y of [-2.14,2.14]){
  disc(board,.062,.024,brass,x,y,.762)
  box(board,.084,.014,.008,.004,dark,x,y,.775).rotation.z=x*y*.55
}
const brand=texture(620,135,c=>{
  label(c,'Brekay',309,107,121,'#fff4d9')
})
plane(board,1.38,.30,flat(brand),-.25,-1.916,.766)
for(let i=0;i<5;i++)box(board,.048,.29,.028,.014,rim,-1.52+i*.103,-1.9,.753)
disc(board,.293,.04,dark,1.18,-1.89,.757)
disc(board,.25,.09,brass,1.18,-1.89,.792)
disc(board,.216,.09,red,1.18,-1.89,.835)
const play= new T.Shape()
play.moveTo(-.056,-.087);play.lineTo(.091,0);play.lineTo(-.056,.087)
mesh(board,new T.ShapeGeometry(play),cream,1.18,-1.89,.883)

// Printed positions and the final, physical ball use the same parabolic path.
const pageZ=1.13, hingeY=1.83, pageH=3.18
const heights=[.91,.7,.39,0,.68,.95,.68,0]
const level=h=>-.66+h*1.77
function print(h) {
  return texture(880,814,(c,w,H)=>{
    c.fillStyle='#fff9e9'
    c.fillRect(0,0,w,H)
    c.strokeStyle='#437c771e'
    c.lineWidth=1.6
    for(let x=40;x<w;x+=50){c.beginPath();c.moveTo(x,34);c.lineTo(x,H-36);c.stroke()}
    for(let y=50;y<H;y+=50){c.beginPath();c.moveTo(30,y);c.lineTo(w-30,y);c.stroke()}
    c.fillStyle='#568d86'
    c.fillRect(70,746,w-140,4)
    c.fillRect(70,737,4,22)
    c.fillRect(w-74,737,4,22)
    for(const x of [158,722]){
      c.fillStyle='#c6a67a';c.beginPath();c.arc(x,47,31,0,PI*2);c.fill()
      c.fillStyle='#594535';c.beginPath();c.arc(x,48,22,0,PI*2);c.fill()
    }
    if(h==null)return
    const cy=(hingeY-level(h))*256
    c.save()
    c.filter='blur('+(7+h*16)+'px)'
    c.fillStyle='#8b4d2b55'
    c.beginPath();c.ellipse(450,738,99-h*35,11,0,0,2*PI);c.fill()
    c.restore()
    const g=c.createRadialGradient(400,cy-47,2,436,cy,115)
    for(const [p,v] of [[0,'#ffac54'],[.38,'#ff7024'],[.74,accent],[.94,'#c63410'],[1,'#ef5720']])g.addColorStop(p,v)
    c.fillStyle=g
    c.beginPath();c.arc(440,cy,109,0,PI*2);c.fill()
    c.fillStyle='#fff6d8c9'
    c.beginPath();c.ellipse(391,cy-60,22,12,-.57,0,PI*2);c.fill()
  })
}
const sheet=group(board,0,hingeY,pageZ)
const frontMaps=heights.map(print), blank=print(null)
function paper(parent,z){
  const body=box(parent,3.45,pageH,.045,.022,ivory,0,-pageH/2,z)
  const surface=plane(parent,3.43,pageH-.02,new T.MeshBasicMaterial({map:blank}),0,-pageH/2,z+.024)
  return {body,surface}
}
const stack=group(board,0,hingeY,pageZ-.048)
const under=paper(stack,0)
// As the hinge pulls the sheet up, the free edge curls over the rollers.
// Integrate unit tangents to preserve arc length in the curved paper.
const paperSurface = new T.PlaneGeometry(3.43,pageH,1,80)
const moving = mesh(sheet,paperSurface,new T.MeshBasicMaterial({map:frontMaps[0]}),0,0,.024)
const back = mesh(sheet,paperSurface,new T.MeshPhongMaterial({
  color:'#fff6db',emissive:0x826f51,side:T.BackSide,specular:0x161008,
  polygonOffset:true,polygonOffsetFactor:1
}),0,0,.024)
function curl(q) {
  const attr=paperSurface.attributes.position
  const ds=pageH/80*(1-.998*ease(q,.39,.99))
  const base=1.59*ease(q,0,.68)
  const bend=ease(q,.17,.78)
  let y=0,z=0
  for(let i=0;i<=80;i++) {
    if(i){
      const a=base+bend*Math.min(4.24,(i-.5)*ds*3.06)
      y-=ds*cos(a)
      z+=ds*sin(a)
    }
    for(const index of [2*i,2*i+1]){
      attr.setY(index,y>-.25?-.25+.62*Math.tanh((y+.25)/.62):y)
      attr.setZ(index,z>0?1.42*Math.tanh(z/1.42):z)
    }
  }
  attr.needsUpdate=true
  paperSurface.computeVertexNormals()
  sheet.position.z=pageZ-1.08*ease(q,.65,1)
  sheet.visible=q<.994
}
for(const x of [-1.1,1.1]){
  shadow(board,x+.04,1.68,pageZ+.026,.58,.6,.58)
  loop(board,.29,.059,brass,x,1.9,1.135).rotation.y=PI/2
}
const ball = mesh(board,new T.SphereGeometry(.425,64,32),paint('#ff4c13',28,0x806550),0,0,0)
const contact=shadow(board,0,-1.078,pageZ+.03,1.14,.22,.66)

// Cropped desk props create foreground parallax.
const pencil=group(scene,2.62,-1.81,.142)
pencil.rotation.z=-.55
const pencilMat=paint('#f59616')
mesh(pencil,new T.CylinderGeometry(.123,.123,3.27,6),pencilMat,0,0,0)
mesh(pencil,new T.ConeGeometry(.125,.51,12),cream,0,1.89,0)
mesh(pencil,new T.ConeGeometry(.038,.164,12),dark,0,2.115,0)
mesh(pencil,new T.CylinderGeometry(.13,.13,.3,32),brass,0,-1.77,0)
mesh(pencil,new T.CylinderGeometry(.122,.122,.28,32),red,0,-2,0)
shadow(pencil,.09,-.06,-.134,.59,5,.7)
const note=group(scene,-3.16,-3.86,.066)
note.rotation.z=-.24
shadow(note,.12,-.08,-.058,5,4,.6)
box(note,3,2.34,.12,.05,rim,0,0,0)
box(note,3,2.34,.035,.015,teal,0,0,.06)
for(let i=0;i<3;i++)box(note,1.3,.028,.01,.005,brass,.48,.82-i*.12,.082)

const title=texture(1080,420,(c,w)=>{
  label(c,style.title[0],w/2,174,113,ink)
  label(c,style.title[1],w/2,301,124,ink)
  c.strokeStyle=accent
  c.lineCap='round'
  c.lineWidth=13
  c.beginPath();c.moveTo(499,338);c.quadraticCurveTo(666,313,827,338);c.stroke()
})
const view=2*Math.tan(camera.fov*PI/360)
const heading=plane(camera,view*9/16,view*420/1920,flat(title),0,view*.31,-1)
heading.material.depthTest=false
heading.renderOrder=20

window.sample = f=>{
  const t=(f-start)/(end-start)
  const glide=ease(t,-.16,1.1)
  board.rotation.z=.148-.207*glide
  camera.position.set(-2.33+3.43*glide,-4.17+3.35*glide,16.38-1.19*glide)
  camera.lookAt(0,.91-.13*glide,.86)
  heading.position.y=view*(.327+.007*glide)
  const idx=turns.filter((frame,i)=>frame+(i<3?12:7)<=f).length
  const lift=turns[idx]
  const q=lift===undefined?0:ease(f,lift-(idx<3?8:5),lift+(idx<3?12:7))
  const showBall=f>=turns.at(-1)
  curl(q)
  moving.material.map=idx===turns.length?blank:frontMaps[idx]
  under.surface.material.map=showBall?blank:frontMaps[Math.min(idx+1,heights.length-1)]
  ball.visible=contact.visible=showBall
  const phase=(f-impacts.at(-1))/60
  const u=phase-Math.floor(phase)
  const h=4*u*(1-u)
  const squash=1-.155*(1-ease(Math.min(u,1-u),0,.085))
  ball.position.set(0,level(h)+.425*(squash-1)-.057*(1-h),pageZ+.446)
  ball.scale.set(1/Math.sqrt(squash),squash,1/Math.sqrt(squash))
  contact.scale.x=1-.32*h
  contact.material.opacity=.76-.52*h
  renderer.render(scene,camera)
  return renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1]
}
