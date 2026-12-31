'use strict';
/* Reconstruct forward kinematics from mjModel body frames, in world metres, z up.
   The 20 robot mesh buffers use signed int16 inside each geom. No procedural substitute. */
const THREEJS=window.THREE;
const decode64=(src,Type)=>{
  const txt=atob(src), u=new Uint8Array(txt.length);
  for(let i=0;i<txt.length;i++)u[i]=txt.charCodeAt(i);
  return new Type(u.buffer);
};
class ArmView{
  constructor(el){
    this.root=el;
    const T=THREEJS;
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(37,1,.005,20);
    this.cam.up.set(0,0,1);
    this.target=new T.Vector3(.235,.058,.352);
    this.light=new T.HemisphereLight(0xfffffe,0x9ab2c8,2.04);
    this.light.position.set(0,0,3);this.scene.add(this.light);
    const key=new T.DirectionalLight(0xfff8e9,2.16);
    key.position.set(1,-1.4,2.8);this.scene.add(key);
    const back=new T.DirectionalLight(0xd0eaff,1.05);back.position.set(-.5,.9,.8);
    this.scene.add(back);
    const grid=new T.GridHelper(2.4,24,0x9aadb7,0xc8d5db);
    grid.rotation.x=Math.PI/2;grid.material.opacity=.68;grid.material.transparent=true;
    this.scene.add(grid);
    this.bodies=[this.scene];
    this.parts=[];
    this.flags={truth:true,estimate:true,force:true,tan:true,path:true};
    for(const row of window.ARM.bodies){
      const obj=new T.Group();obj.position.fromArray(row.pos);
      const q=row.quat;
      obj.quaternion.set(q[1],q[2],q[3],q[0]);
      this.bodies[row.parent].add(obj);this.bodies[row.id]=obj;
      if(row.joint>=0)this.parts.push({obj,rest:obj.quaternion.clone(),v:new T.Vector3(...row.axis),j:row.joint});
    }
    for(const row of window.ARM.meshes){
      const packed=decode64(row.buffer,Int16Array);
      const xyz=new Float32Array(packed.length/2),ns=new Float32Array(packed.length/2);
      for(let i=0,j=0;i<packed.length;i+=6,j+=3)for(let k=0;k<3;k++){
        xyz[j+k]=packed[i+k]*row.scale;ns[j+k]=packed[i+3+k]/32767.;
      }
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.BufferAttribute(xyz,3));
      geom.setAttribute('normal',new T.BufferAttribute(ns,3));
      const mat=new T.MeshStandardMaterial({color:new T.Color().setRGB(...row.rgb,T.SRGBColorSpace),
         metalness:row.mat===2?.30:.10,roughness:row.mat===2?.43:.61});
      const obj=new T.Mesh(geom,mat);
      obj.position.fromArray(row.pos);
      const q=row.quat;obj.quaternion.set(q[1],q[2],q[3],q[0]);
      this.bodies[row.parent].add(obj);
    }
    this.mount=new T.Mesh(new T.CylinderGeometry(.072,.092,.012,48),new T.MeshStandardMaterial({color:0x485966,roughness:.64}));
    this.mount.rotation.x=Math.PI/2;this.mount.position.z=.004;this.scene.add(this.mount);
    this.ball=new T.Mesh(new T.SphereGeometry(window.ARM.tool_radius,32,20),new T.MeshStandardMaterial({color:0xe46820,roughness:.4}));
    this.bodies[7].add(this.ball);
    this.rod=new T.Mesh(new T.CylinderGeometry(.008,.008,1,16),new T.MeshStandardMaterial({color:0x596b7b,roughness:.42}));
    this.bodies[7].add(this.rod);
    this.vectors={};
    for(const [name,color] of Object.entries({truth:0x0072b2,estimate:0xd55e00,force:0x168057,tan:0x9e4390})){
      const obj=new T.Group(),mat=new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true,opacity:.96});
      const shaft=new T.Mesh(new T.CylinderGeometry(1,1,1,10),mat);
      const head=new T.Mesh(new T.ConeGeometry(1,1,16),mat);
      obj.add(shaft,head);shaft.renderOrder=head.renderOrder=9;this.scene.add(obj);
      this.vectors[name]={obj,head,shaft};
    }
    this.marker=new T.Mesh(new T.SphereGeometry(.0036,18,12),new T.MeshBasicMaterial({color:0xffba38,depthTest:false,transparent:true}));
    this.marker.renderOrder=6;this.scene.add(this.marker);
    this.originY=new T.Vector3(0,1,0);this.rot=new T.Quaternion();
    this.fk=new T.Vector3();this.still=new T.Group();this.scene.add(this.still);
    try{
      this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
      this.renderer.setPixelRatio(Math.min(1.7,devicePixelRatio||1));
      this.renderer.outputColorSpace=T.SRGBColorSpace;
      this.canvas=this.renderer.domElement;
      this.canvas.setAttribute('aria-label','按日志关节角重建的三维机械臂，拖动旋转，滚轮缩放');
      this.canvas.id=el.id==='arm'?'arm3d':'armB3d';
    }catch(e){
      this.renderer=null;this.canvas=document.createElement('canvas');this.canvas.id=el.id==='arm'?'arm2d':'armB2d';
      document.querySelector('#viewKind').textContent='2D 正解投影 · WebGL 不可用';
    }
    el.appendChild(this.canvas);
    this.reset(false);
    let last=null;
    this.canvas.onpointerdown=e=>{last=[e.clientX,e.clientY];this.canvas.setPointerCapture(e.pointerId);};
    this.canvas.onpointerup=this.canvas.onpointercancel=()=>last=null;
    this.canvas.onpointermove=e=>{
      if(!last)return;
      this.yaw-=(e.clientX-last[0])*.008;
      this.pitch=Math.max(.02,Math.min(1.53,this.pitch+(e.clientY-last[1])*.007));
      last=[e.clientX,e.clientY];this.draw();if(this.onCamera)this.onCamera();
    };
    this.canvas.onwheel=e=>{
      e.preventDefault();
      this.radius=Math.max(.15,Math.min(3.,this.radius*Math.exp(e.deltaY*.001)));
      this.draw();if(this.onCamera)this.onCamera();
    };
    this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(el);
    this.fit();
  }
  reset(near){
    this.near=near;this.pitch=near?.40:.43;this.yaw=near?-1.73:-1.125;
    this.radius=near?.44:1.46;
    this.target.set(.235,.066,.342);this.draw();
  }
  fit(){
    const w=this.root.clientWidth,h=this.root.clientHeight;
    if(w<1||h<1)return;
    if(this.renderer)this.renderer.setSize(w,h,false);
    else{this.canvas.width=w*2;this.canvas.height=h*2;}
    this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.draw();
  }
  setTrace(trace){
    const T=THREEJS;
    this.trace=trace;this.current=null;
    this.still.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
    this.still.clear();
    const s=trace.surface,w=trace.work;
    let geo,modelPos=[0,0,0];
    if(w.kind==='mesh'){
      geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(decode64(w.verts,Float32Array),3));
      geo.setIndex(new T.BufferAttribute(decode64(w.indices,Uint32Array),1));geo.computeVertexNormals();
    }else if(w.kind==='sphere'){geo=new T.SphereGeometry(s.size[0],96,56);modelPos=s.center;}
    else {geo=new T.BoxGeometry(...s.size.map(v=>v*2));modelPos=s.center;}
    const work=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x438f98,side:T.DoubleSide,roughness:.60,metalness:.04}));
    work.position.fromArray(modelPos);
    if(w.kind==='box'){
      const r=s.orient;
      work.quaternion.setFromRotationMatrix(new T.Matrix4().set(...r[0],0,...r[1],0,...r[2],0,0,0,0,1));
    }
    this.still.add(work);
    const ext=trace.case.scene.extension;
    this.rod.visible=ext>0;this.rod.position.set(0,.1+ext/2,0);this.rod.scale.y=ext;
    this.ball.position.set(0,.1+ext,0);
    this.paths=new T.Group();this.still.add(this.paths);
    this.paths.visible=this.flags.path;
    for(const [start,color] of [[10,0xffefaa],[7,0x09364e]]){
      const steps=trace.steps,first=Math.min(steps-1,Math.round(1/trace.interval));
      let arr=[],prev=null;
      const jump=Math.max(1,Math.floor((steps-first)/240));
      for(let i=first;i<steps;i+=jump){
        const p=new T.Vector3().fromArray(trace.x,i*trace.width+start);
        if(prev===null||p.distanceTo(prev)>.00001){arr.push(p);prev=p;}
      }
      if(arr.length<3)continue;
      const c=new T.CatmullRomCurve3(arr,false,'centripetal');
      const obj=new T.Mesh(new T.TubeGeometry(c,320,start===10?.00165:.0009,6,false),
        new T.MeshBasicMaterial({color,depthWrite:false,depthTest:false,transparent:true,opacity:start===10?.88:.98}));
      obj.renderOrder=start===10?2:3;this.paths.add(obj);
    }
  }
  arrow(name,base,v,scale,width){
    const q=this.vectors[name],len=v.length()*scale;
    q.obj.visible=this.flags[name]&&len>1e-5;
    if(!q.obj.visible)return;
    q.obj.position.copy(base);
    q.obj.quaternion.setFromUnitVectors(this.originY,v.clone().normalize());
    const tip=Math.min(.010,len*.34),rad=Math.min(width,len*.12);
    q.shaft.scale.set(rad,len-tip,rad);q.shaft.position.y=(len-tip)/2.;
    q.head.scale.set(2.75*rad,tip,2.75*rad);q.head.position.y=len-tip*.5;
  }
  frame(r){
    const T=THREEJS;
    this.current=r;
    for(const part of this.parts){
      this.rot.setFromAxisAngle(part.v,r[1+part.j]);
      part.obj.quaternion.copy(part.rest).multiply(this.rot);
    }
    this.ball.getWorldPosition(this.fk);
    const center=new T.Vector3().fromArray(r,7),norm=new T.Vector3().fromArray(r,13);
    const nEst=new T.Vector3().fromArray(r,16),f=new T.Vector3().fromArray(r,19);
    const ft=f.clone().addScaledVector(norm,-r[22]);
    const pt=Number.isFinite(r[30])?new T.Vector3().fromArray(r,30):center.clone().addScaledVector(norm,-window.ARM.tool_radius);
    this.marker.visible=r[22]>.5;this.marker.position.copy(pt);
    this.arrow('truth',pt,norm,.080,.0025);
    this.arrow('estimate',pt,nEst,.080,.00165);
    this.arrow('force',pt,f,r[22]>.5?.008:0,.00115);
    this.arrow('tan',pt,ft,r[22]>.5?.008:0,.00125);
    if(this.paths)this.paths.visible=this.flags.path;
    this.canvas.dataset.fkMm=(1000*center.distanceTo(this.fk)).toExponential(4);
    this.canvas.dataset.t=r[0].toFixed(6);
    this.draw();
  }
  draw(){
    if(!this.canvas)return;
    const T=THREEJS;
    if(this.near&&this.current)this.target.copy(this.fk).add(new T.Vector3(0,0,.026));
    const a=this.yaw,b=this.pitch,d=this.radius;
    this.cam.position.copy(this.target).add(new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)).multiplyScalar(d));
    this.cam.lookAt(this.target);
    if(this.renderer)this.renderer.render(this.scene,this.cam);
    else this.project();
  }
  project(){
    const T=THREEJS,c=this.canvas,ctx=c.getContext('2d'),w=c.width,h=c.height;
    this.cam.updateMatrixWorld();this.scene.updateMatrixWorld();
    const pt=v=>{let u=v.clone().project(this.cam);return [(u.x+1)*w/2,(1-u.y)*h/2];};
    const draw=(a,b,color,r)=>{ctx.strokeStyle=color;ctx.lineWidth=r;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...pt(a));ctx.lineTo(...pt(b));ctx.stroke();};
    ctx.clearRect(0,0,w,h);
    if(!this.trace)return;
    const vec=new T.Vector3();
    for(let j=1;j<8;j++){
      const a=this.bodies[j].getWorldPosition(new T.Vector3()),b=j===7?this.fk:this.bodies[j+1].getWorldPosition(new T.Vector3());
      draw(a,b,'#526c82',27);draw(a,b,'#cfdee7',18);
      ctx.beginPath();ctx.arc(...pt(a),20,0,2*Math.PI);ctx.fillStyle='#3992bf';ctx.fill();
    }
    for(const [start,color] of [[10,'#b17520'],[7,'#17485c']])if(this.flags.path){
      let prev=null;
      for(let i=0;i<this.trace.steps;i+=4){
        const p=new T.Vector3().fromArray(this.trace.x,i*this.trace.width+start);
        if(prev)draw(prev,p,color,3);prev=p;
      }
    }
    if(!this.current)return;
    for(const k in this.vectors){
      const a=this.vectors[k];if(!a.obj.visible)continue;
      const tip=new T.Vector3(0,a.shaft.scale.y+a.head.scale.y,0).applyQuaternion(a.obj.quaternion).add(a.obj.position);
      draw(a.obj.position,tip,'#'+a.shaft.material.color.getHexString(),5);
    }
  }
}

