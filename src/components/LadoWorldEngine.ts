"use client";

export type LadoProductKind = "ghee" | "milk" | "dhoop" | "soil" | "kesar" | "generic";
type V3 = [number, number, number];
type C3 = [number, number, number];

const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

class Geometry {
  data: number[] = [];
  triangle(a: V3, b: V3, c: V3, color: C3) {
    const n = normalize(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c]) this.data.push(...p, ...n, ...color);
  }
  quad(a: V3, b: V3, c: V3, d: V3, color: C3) {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: C3) {
    const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],c);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],c);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],c);
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],c);
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],c);
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],c);
  }
  sphere(center: V3, scale: V3, color: C3, segments=20, rings=14) {
    for (let r=0;r<rings;r++) for (let s=0;s<segments;s++) {
      const point=(u:number,v:number):V3=>[
        center[0]+Math.cos(v)*Math.sin(u)*scale[0],
        center[1]+Math.cos(u)*scale[1],
        center[2]+Math.sin(v)*Math.sin(u)*scale[2],
      ];
      const normal=(p:V3):V3=>normalize([
        (p[0]-center[0])/(scale[0]*scale[0]),
        (p[1]-center[1])/(scale[1]*scale[1]),
        (p[2]-center[2])/(scale[2]*scale[2]),
      ]);
      const u0=Math.PI*r/rings,u1=Math.PI*(r+1)/rings;
      const v0=Math.PI*2*s/segments,v1=Math.PI*2*(s+1)/segments;
      const a=point(u0,v0),b=point(u0,v1),c=point(u1,v1),d=point(u1,v0);
      const tri=(p:V3,q:V3,t:V3)=> {
        const n1=normal(p),n2=normal(q),n3=normal(t);
        this.data.push(...p,...n1,...color,...q,...n2,...color,...t,...n3,...color);
      };
      tri(a,b,c); tri(a,c,d);
    }
  }
  cylinder(start:V3,end:V3,radius:number,color:C3,segments=12,endRadius=radius) {
    const axis=normalize(sub(end,start));
    const helper:V3=Math.abs(axis[1])>.92?[1,0,0]:[0,1,0];
    const u=normalize(cross(axis,helper)),v=cross(axis,u);
    const point=(origin:V3,r:number,t:number):V3=>[
      origin[0]+r*(u[0]*Math.cos(t)+v[0]*Math.sin(t)),
      origin[1]+r*(u[1]*Math.cos(t)+v[1]*Math.sin(t)),
      origin[2]+r*(u[2]*Math.cos(t)+v[2]*Math.sin(t)),
    ];
    for(let i=0;i<segments;i++){
      const a=i/segments*Math.PI*2,b=(i+1)/segments*Math.PI*2;
      const p1=point(start,radius,a),p2=point(start,radius,b);
      const p3=point(end,endRadius,b),p4=point(end,endRadius,a);
      this.quad(p1,p2,p3,p4,color);
      this.triangle(start,p2,p1,color);
      this.triangle(end,p4,p3,color);
    }
  }
}

function makeWorld(kind:LadoProductKind):Float32Array {
  const g=new Geometry();
  const height=(x:number,z:number)=>-.18+Math.sin(x*.19+z*.12)*.20+Math.cos(z*.25)*.15+Math.sin(x*.08-z*.14)*.13;
  // Broad, gently rolling Thar landscape with subtle color variation.
  const nx=66,nz=54,xMin=-19,xMax=19,zMin=-15,zMax=15;
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const x0=xMin+(xMax-xMin)*ix/nx,x1=xMin+(xMax-xMin)*(ix+1)/nx;
    const z0=zMin+(zMax-zMin)*iz/nz,z1=zMin+(zMax-zMin)*(iz+1)/nz;
    const a:V3=[x0,height(x0,z0),z0],b:V3=[x1,height(x1,z0),z0],c:V3=[x1,height(x1,z1),z1],d:V3=[x0,height(x0,z1),z1];
    const tint=((ix*17+iz*11)%13)/140;
    g.quad(a,b,c,d,[.22+tint,.32+tint,.19+tint*.6]);
  }
  // Distant dune ridges, soft sun and cloud forms.
  g.sphere([-12,1.0,-9],[8,2.0,2.5],[.34,.40,.29],24,12);
  g.sphere([0,1.1,-10],[11,2.4,2.8],[.40,.44,.31],24,12);
  g.sphere([12,1.0,-9],[8,2.0,2.5],[.31,.38,.27],24,12);
  g.sphere([7.2,7.2,-12],[1.15,1.15,1.15],[1,.76,.42],28,18);
  for(const [x,y,z,s] of [[-8,6,-13,1.0],[-3,7,-15,.7],[4,6.2,-16,.9],[11,7,-15,.65]] as number[][]){
    g.sphere([x,y,z],[s*1.7,s*.28,s*.45],[.82,.79,.68],16,8);
    g.sphere([x+s,y+.12,z],[s*1.1,s*.23,s*.38],[.86,.82,.72],14,8);
  }
  // Traditional farmhouse and courtyard.
  g.box(-3,.78,-3.8,3.8,1.55,2.8,[.66,.47,.31]);
  g.box(-3,1.60,-3.8,4.2,.18,3.1,[.32,.22,.15]);
  g.quad([-5.25,1.68,-5.35],[-.75,1.68,-5.35],[-3,2.82,-3.8],[-3,2.82,-3.8],[.40,.26,.17]);
  g.quad([-.75,1.68,-2.25],[-5.25,1.68,-2.25],[-3,2.82,-3.8],[-3,2.82,-3.8],[.44,.29,.19]);
  g.box(-3,.46,-2.35,.62,.94,.07,[.20,.25,.19]);
  g.box(-4.18,.98,-2.32,.56,.42,.07,[.79,.67,.46]);
  g.box(-1.82,.98,-2.32,.56,.42,.07,[.79,.67,.46]);
  g.box(-3,.10,-1.9,5.2,.16,3.8,[.46,.37,.25]);
  // Stone pathway from courtyard towards the visitor's viewpoint.
  for(let i=0;i<13;i++){
    const z=2+i*.78;
    g.sphere([-.5+Math.sin(i*.4)*.24,height(-.5,z)+.04,z],[.28,.055,.38],[.55,.48,.35],8,5);
  }
  // Neem and khejri inspired trees with layered crowns.
  const tree=(x:number,z:number,s=1)=>{
    const y=height(x,z);
    g.cylinder([x,y,z],[x,y+1.1*s,z],.12*s,[.30,.20,.12],10);
    g.sphere([x,y+1.52*s,z],[.70*s,.88*s,.66*s],[.18,.31,.19],16,11);
    g.sphere([x-.31*s,y+1.76*s,z+.06*s],[.52*s,.63*s,.48*s],[.24,.38,.22],14,9);
    g.sphere([x+.32*s,y+1.62*s,z-.06*s],[.48*s,.59*s,.48*s],[.21,.35,.20],14,9);
  };
  tree(-8,-3,1.25);tree(-7,1,.9);tree(5,-5,1.3);tree(8,-2,1.02);tree(7,3,.9);tree(-10,5,1.05);tree(1,5,.8);
  // Native Tharparkar cattle: barrel, shoulder hump, head, horns, legs and tail.
  const cow=(x:number,z:number,s=1)=>{
    const y=height(x,z);
    g.sphere([x,y+.91*s,z],[.91*s,.56*s,.47*s],[.84,.80,.68],20,14);
    g.sphere([x-.32*s,y+1.27*s,z],[.40*s,.48*s,.38*s],[.83,.79,.66],18,12);
    g.sphere([x+.69*s,y+1.12*s,z],[.31*s,.39*s,.31*s],[.83,.79,.67],16,12);
    g.sphere([x+.91*s,y+.91*s,z+.04*s],[.24*s,.14*s,.22*s],[.45,.31,.22],14,9);
    g.sphere([x+.76*s,y+1.15*s,z-.27*s],[.22*s,.10*s,.11*s],[.78,.73,.62],12,8);
    g.sphere([x+.76*s,y+1.15*s,z+.27*s],[.22*s,.10*s,.11*s],[.78,.73,.62],12,8);
    g.sphere([x+.80*s,y+1.22*s,z-.105*s],[.045*s,.05*s,.04*s],[.08,.08,.07],10,8);
    g.sphere([x+.80*s,y+1.22*s,z+.105*s],[.045*s,.05*s,.04*s],[.08,.08,.07],10,8);
    g.cylinder([x+.53*s,y+1.43*s,z-.2*s],[x+.50*s,y+1.73*s,z-.23*s],.055*s,[.72,.66,.53],10,.008*s);
    g.cylinder([x+.53*s,y+1.43*s,z+.2*s],[x+.50*s,y+1.73*s,z+.23*s],.055*s,[.72,.66,.53],10,.008*s);
    for(const dx of [-.55,.52])for(const dz of [-.28,.28]){
      g.cylinder([x+dx*s,y+.63*s,z+dz*s],[x+dx*s,y+.08*s,z+dz*s],.09*s,[.73,.68,.57],10,.065*s);
      g.sphere([x+dx*s,y+.07*s,z+dz*s],[.095*s,.07*s,.10*s],[.22,.19,.15],10,7);
    }
    g.cylinder([x-.86*s,y+1.0*s,z],[x-1.12*s,y+.52*s,z+.05*s],.035*s,[.68,.61,.49],8,.018*s);
    g.sphere([x-1.13*s,y+.49*s,z+.05*s],[.08*s,.14*s,.08*s],[.23,.18,.13],8,6);
    g.sphere([x+.02*s,y+.43*s,z],[.19*s,.15*s,.19*s],[.68,.57,.46],12,8);
  };
  cow(-1.1,1.0,1.0);cow(1.25,3.4,.74);
  // Fence posts, rails, field grasses and small shrubs.
  for(let i=0;i<12;i++){
    const x=-10+i*1.8,y=height(x,6.3);
    g.cylinder([x,y,6.3],[x,y+.72,6.3],.055,[.38,.28,.17],7,.045);
    if(i<11){
      const nx=x+1.8,ny=height(nx,6.3);
      g.cylinder([x,y+.48,6.3],[nx,ny+.48,6.3],.035,[.48,.36,.22],6);
    }
  }
  for(let i=0;i<180;i++){
    const x=-16+(i*37%310)/10,z=-8+(i*53%210)/10,y=height(x,z);
    const h=.12+(i%5)*.055;
    g.cylinder([x,y,z],[x+Math.sin(i)*.08,y+h,z+Math.cos(i)*.08],.018,[.35,.43,.23],5,.004);
  }
  // A low circular display plinth with product-specific silhouettes.
  g.cylinder([3,.02,1.6],[3,.34,1.6],1.65,[.17,.22,.17],48);
  g.cylinder([3,.34,1.6],[3,.45,1.6],1.50,[.68,.52,.30],48);
  g.cylinder([3,.45,1.6],[3,.54,1.6],1.42,[.29,.38,.27],48);
  const productColor:C3=kind==="ghee"?[.77,.50,.21]:kind==="milk"?[.83,.86,.80]:kind==="dhoop"?[.30,.20,.13]:kind==="soil"?[.40,.29,.19]:kind==="kesar"?[.60,.23,.13]:[.70,.61,.43];
  if(kind==="dhoop"){
    g.cylinder([3,.56,1.6],[3,1.55,1.6],.39,productColor,28,.07);
  }else if(kind==="soil"){
    g.cylinder([3,.56,1.6],[3,1.66,1.6],.62,productColor,32,.48);
    g.cylinder([3,1.64,1.6],[3,1.76,1.6],.51,[.27,.36,.23],32,.51);
  }else if(kind==="kesar"){
    g.cylinder([3,.56,1.6],[3,1.38,1.6],.27,productColor,28,.25);
    g.cylinder([3,1.38,1.6],[3,1.62,1.6],.15,[.77,.62,.35],24,.15);
  }else{
    g.cylinder([3,.56,1.6],[3,1.45,1.6],.46,productColor,32,.43);
    g.cylinder([3,1.45,1.6],[3,1.67,1.6],.27,productColor,28,.27);
    g.cylinder([3,1.67,1.6],[3,1.81,1.6],.29,[.20,.28,.19],28,.29);
    g.cylinder([3,.79,2.04],[3,1.17,2.04],.018,[.88,.75,.49],8);
  }
  return new Float32Array(g.data);
}

function perspective(fov:number,aspect:number,near:number,far:number):Float32Array {
  const f=1/Math.tan(fov/2),nf=1/(near-far);
  return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);
}
function lookAt(eye:V3,center:V3,up:V3):Float32Array {
  const z=normalize(sub(eye,center)),x=normalize(cross(up,z)),y=cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*eye[0]+x[1]*eye[1]+x[2]*eye[2]),-(y[0]*eye[0]+y[1]*eye[1]+y[2]*eye[2]),-(z[0]*eye[0]+z[1]*eye[1]+z[2]*eye[2]),1]);
}
function multiply(a:Float32Array,b:Float32Array):Float32Array {
  const out=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
  return out;
}

export function mountLadoWorld(canvas:HTMLCanvasElement,kind:LadoProductKind,onFailure?:(error:Error)=>void):()=>void {
  const gl=canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"high-performance"});
  if(!gl) throw new Error("WebGL is not available");
  const vertexSource=`
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    uniform mat4 uMvp;
    uniform float uTime;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vFog;
    void main(){
      vec3 p=aPosition;
      float foliage=step(.11,aColor.g-aColor.r)*step(.42,aPosition.y);
      float sway=foliage*.045;
      p.x += sin(uTime*1.15+p.x*1.7+p.z*.9)*sway;
      vec4 clip=uMvp*vec4(p,1.0);
      gl_Position=clip;
      vColor=aColor;
      vNormal=aNormal;
      vFog=clamp((clip.z/clip.w+1.0)*.5,0.0,1.0);
    }`;
  const fragmentSource=`
    precision mediump float;
    uniform float uTime;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vFog;
    void main(){
      vec3 n=normalize(vNormal);
      vec3 key=normalize(vec3(-.42,.84,.34));
      vec3 fill=normalize(vec3(.7,.28,-.5));
      float diffuse=max(dot(n,key),0.0);
      float bounce=max(dot(n,fill),0.0);
      float rim=pow(1.0-max(dot(n,normalize(vec3(.1,.4,1.0))),0.0),2.0);
      float warmth=.035*sin(uTime*.18);
      vec3 lit=vColor*(.46+.48*diffuse+.12*bounce)+vec3(.12,.075,.035)*rim+vec3(warmth,.012,0.0);
      vec3 haze=vec3(.39,.47,.40);
      gl_FragColor=vec4(mix(lit,haze,smoothstep(.38,.98,vFog)*.54),1.0);
    }`;
  const compile=(type:number,source:string)=>{
    const shader=gl.createShader(type);if(!shader)return null;
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(shader)||"Shader compilation failed";
      gl.deleteShader(shader);throw new Error(message);
    }
    return shader;
  };
  const vs=compile(gl.VERTEX_SHADER,vertexSource),fs=compile(gl.FRAGMENT_SHADER,fragmentSource);
  if(!vs||!fs)throw new Error("Unable to compile WebGL shaders");
  const program=gl.createProgram();if(!program)throw new Error("Unable to create WebGL program");
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||"WebGL program link failed");
  gl.useProgram(program);
  const data=makeWorld(kind),buffer=gl.createBuffer();if(!buffer)throw new Error("Unable to allocate scene buffer");
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const stride=36;
  for(const [name,size,offset] of [["aPosition",3,0],["aNormal",3,12],["aColor",3,24]] as const){
    const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,offset);
  }
  const mvp=gl.getUniformLocation(program,"uMvp"),timeUniform=gl.getUniformLocation(program,"uTime");
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame=0,visible=true,pageVisible=document.visibilityState!=="hidden",dragging=false,lastX=0,lastY=0,yaw=-.04,pitch=.16,targetYaw=yaw,targetPitch=pitch,lastTime=0,disposed=false;
  const schedule=()=>{if(!disposed&&visible&&pageVisible&&!frame)frame=requestAnimationFrame(draw);};
  const resize=()=>{
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.55);
    const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  };
  const down=(e:PointerEvent)=>{
    dragging=true;lastX=e.clientX;lastY=e.clientY;
    try{canvas.setPointerCapture(e.pointerId);}catch{/* Pointer capture is optional. */}
  };
  const move=(e:PointerEvent)=>{
    if(!dragging)return;
    targetYaw=Math.max(-.9,Math.min(.9,targetYaw+(e.clientX-lastX)*.004));
    targetPitch=Math.max(-.02,Math.min(.42,targetPitch+(e.clientY-lastY)*.002));
    lastX=e.clientX;lastY=e.clientY;
  };
  const up=()=>{dragging=false;};
  const keyDown=(event:KeyboardEvent)=>{
    const step=event.shiftKey ? 0.2 : 0.1;
    if(event.key==="ArrowLeft")targetYaw=Math.max(-.9,targetYaw-step);
    else if(event.key==="ArrowRight")targetYaw=Math.min(.9,targetYaw+step);
    else if(event.key==="ArrowUp")targetPitch=Math.max(-.02,targetPitch-step*.65);
    else if(event.key==="ArrowDown")targetPitch=Math.min(.42,targetPitch+step*.65);
    else if(event.key==="Home"){targetYaw=-.04;targetPitch=.16;}
    else return;
    event.preventDefault();
    schedule();
  };
  canvas.addEventListener("pointerdown",down);
  canvas.addEventListener("pointermove",move);
  canvas.addEventListener("pointerup",up);
  canvas.addEventListener("pointercancel",up);
  canvas.addEventListener("keydown",keyDown);
  const observer="IntersectionObserver" in window?new IntersectionObserver(entries=>{
    visible=entries[0]?.isIntersecting??true;
    if(visible)schedule();
    if(!visible&&frame){cancelAnimationFrame(frame);frame=0;}
  },{threshold:.01}):null;
  observer?.observe(canvas);
  const onPageVisibility=()=>{
    pageVisible=document.visibilityState!=="hidden";
    if(pageVisible)schedule();
    else if(frame){cancelAnimationFrame(frame);frame=0;}
  };
  const onContextLost=(event:Event)=>{
    event.preventDefault();
    if(frame){cancelAnimationFrame(frame);frame=0;}
    onFailure?.(new Error("The browser lost the WebGL graphics context. Refresh this page to restart the 3D scene."));
  };
  canvas.addEventListener("webglcontextlost",onContextLost,false);
  document.addEventListener("visibilitychange",onPageVisibility);
  const resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>{resize();schedule();}):null;
  resizeObserver?.observe(canvas);
  const draw=(now:number)=>{
    frame=0;if(!visible)return;
    resize();
    const elapsed=Math.min(.05,(now-lastTime)/1000||0);lastTime=now;
    if(!reduced&&!dragging)targetYaw+=Math.sin(now*.000075)*.00018;
    yaw+=(targetYaw-yaw)*Math.min(1,elapsed*3.5);
    pitch+=(targetPitch-pitch)*Math.min(1,elapsed*3.5);
    const radius=13.8,eye:V3=[Math.sin(yaw)*radius,4.1+pitch*4,Math.cos(yaw)*radius];
    const view=lookAt(eye,[0,1.15,0],[0,1,0]);
    const projection=perspective(Math.PI/3.25,canvas.width/Math.max(1,canvas.height),.1,100);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(.30,.39,.34,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(mvp,false,multiply(projection,view));
    gl.uniform1f(timeUniform,reduced?0:now*.001);
    gl.drawArrays(gl.TRIANGLES,0,data.length/9);
    if(!reduced)schedule();
  };
  schedule();
  const onResize=()=>{resize();schedule();};window.addEventListener("resize",onResize);
  return ()=>{
    disposed=true;
    if(frame)cancelAnimationFrame(frame);
    observer?.disconnect();resizeObserver?.disconnect();window.removeEventListener("resize",onResize);
    document.removeEventListener("visibilitychange",onPageVisibility);
    canvas.removeEventListener("webglcontextlost",onContextLost);
    canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);
    canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);
    canvas.removeEventListener("keydown",keyDown);
    gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  };
}
