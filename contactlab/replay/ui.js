'use strict';
const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const live=false,view=new ArmView($('arm'));
const sh={flat:'平面',tilt:'斜面',cap:'偏心球冠',cylinder:'柱面',ellipsoid:'椭球面'};
const pa={circle:'圆',reverse:'整圆往返',ellipse:'椭圆',line:'直线',retrace:'直线往返',figure8:'八字',flower:'四瓣',weave:'横摆'};
const methods={SF:'按年龄调度合力',SA:'按年龄调度速度法',SG:'按年龄调度几何法',WF:'时间戳保护调度',F700:'中增益合力',GonB2:'B2 参数下的几何方向',AonG:'G 参数下的速度方向',F400:'低增益合力',A400:'低增益速度',G400:'低增益几何',K400:'G 降低增益',ageK:'按年龄降增益',ageComp:'按年龄降补偿',ageBoth:'按年龄双降级',B0:'固定竖直',B1:'原始合力',B2:'调优合力',A:'速度去摩擦',G:'局部几何融合',GF:'同增益合力',C:'球头作用线',O1:'真法向诊断',B:'几何开发版',F1:'直接合力',Revisit:'历史反向配对'};
const labels={incomplete:'未完成',path:'路径误差',force:'力误差',peak:'峰值',loss:'失载',overload:'过载',other:'额外接触',saturation:'饱和',force_stop:'力超限停止',speed_divergence:'关节速度停止',other_contact:'额外碰撞停止',excess_penetration:'压入过深',controller_guard:'控制保护',solver_warning:'求解警告',multiple_contacts:'多点接触',outside_patch:'超出工件',numerical:'数值异常',timeout:'超时'};
const stages=['建触 / 首包','力位跟踪','重新建触','输出限幅','观测过期'];
const modes=['低载保持','合力更新','旧包保持','退化保护','固定 Z','真法向','滑动补偿','二维几何','球头作用线','短时保持','缓退竖直','合力替代','弱秩融合','回退速度法','反向配对'];
const fmt=(x,d=3)=>Number.isFinite(x)?x.toFixed(d):'—';
const sign=(x,d=2)=>Number.isFinite(x)?(x>0?'+':'')+fmt(x,d):'—';
const mu=r=>r.mu<0?'禁切向':String(r.mu);
const noise=r=>r.sensor!=='S1'?'理想关节':(r.sigma>0?(r.rho>0?'相关':'白噪声')+(r.quantum?'＋量化':''):r.quantum?'纯量化':'仅角度');
const law=r=>r.law==='native'?'原生约束':'弹簧阻尼';
const filterKeys=[
 ['source','数据范围',r=>r.source],['method','控制方法',r=>r.method],
 ['shape','工件',r=>sh[r.family]],['path','路径',r=>pa[r.path]],
 ['law','接触模型',law],['mu','滑动参数 μ',mu],
 ['sensor','传感层',r=>r.sensor],['noise','角度噪声',noise],
 ['sigma','角噪声 σ / μrad',r=>Number((r.sigma*1e6).toFixed(4)).toString()],
 ['delay','观测 / 执行 ms',r=>r.group==='order_cluster'?'成段 / '+2*r.ex:r.group==='order_mix'?'乱序 / '+2*r.ex:r.group==='age_pulse'?'单次延迟 / 4':r.group==='age_bursts'?'多次延迟 / 4':r.ob*2+' / '+r.ex*2],
 ['seed','种子',r=>String(r.seed)],['result','回合状态',r=>!r.full?'提前停止':r.success?'联合成功':'未达标'],
 ['duration','路径时长 / s',r=>String(r.duration)],['has','记录类型',r=>r.trace==='none'?'仅指标':'可回放']
];
let items=[],matches=[],selected=null,trace=null,frame=0,active=false,last=0,carry=0,page=0,seq=0,token='',scaleMap=null;
let side=null,viewB=null,compareVersion=0;
const per=6;
const lookup=new Map();
const safe=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function warn(text){$('warn').textContent=text;$('warn').hidden=!text;}
function dialog(title,content){
 $('dialogTitle').textContent=title;
 if(typeof content==='string')$('dialogContent').innerHTML=content;
 else $('dialogContent').replaceChildren(content);
 if(!$('dialog').open)$('dialog').showModal();
}
function opt(value,label){return new Option(label,value);}
for(const [key,name] of filterKeys){
 let row=document.createElement('label'),select=document.createElement('select');
 row.append(name,select);select.id='f_'+key;select.add(opt('','全部'));select.onchange=()=>apply(true);
 $('filters').appendChild(row);
}
function setItems(data){
 items=data;
 if(live)$('serverMode').textContent='本机运行 · '+items.length.toLocaleString('zh-CN')+' 条';
 lookup.clear();
 for(const r of items){
   lookup.set(r.id,r);
   r.filters=filterKeys.map(x=>x[2](r));
   r.terms=[r.batch,r.index,r.group,r.label,r.id,...r.filters].join(' ').toLowerCase();
 }
}
function apply(rebuild){
 const flags=filterKeys.map(x=>$('f_'+x[0]).value),q=$('search').value.trim().toLowerCase();
 const sets=filterKeys.map(()=>new Set());
 matches=[];
 for(const r of items){
   if(q&&!r.terms.includes(q))continue;
   let missed=-1,skip=false;
   for(let i=0;i<flags.length;i++)if(flags[i]&&r.filters[i]!==flags[i]){
     if(missed>=0){skip=true;break;}
     missed=i;
   }
   if(skip)continue;
   if(missed<0){
     matches.push(r);
     if(rebuild)r.filters.forEach((val,j)=>sets[j].add(val));
   }else if(rebuild)sets[missed].add(r.filters[missed]);
 }
 if(rebuild)filterKeys.forEach(([key],j)=>{
    const el=$('f_'+key),value=flags[j];
    if(value)sets[j].add(value);
    const vs=Array.from(sets[j]).sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
    if(['sigma','mu','duration','seed'].includes(key))vs.sort((a,b)=>(Number(a)||0)-(Number(b)||0));
    const children=[opt('','全部'),...vs.map(v=>opt(v,v))];
    el.replaceChildren(...children);el.value=value;
 });
 if($('sort').value==='bad')matches.sort((a,b)=>b.cost-a.cost);
 if($('sort').value==='good')matches.sort((a,b)=>a.cost-b.cost);
 if($('sort').value==='loss')matches.sort((a,b)=>a.contact-b.contact);
 $('matches').textContent=matches.length.toLocaleString('zh-CN')+' 条记录';
 page=0;paintList();
}
function reset(){for(const [k]of filterKeys)$('f_'+k).value='';$('search').value='';$('sort').value='order';apply(true);}
function paintList(){
 const list=$('records');list.replaceChildren();
 if(!matches.length){let a=document.createElement('p');a.className='note';a.textContent='没有实跑记录。请调整筛选或启动新仿真。';list.append(a);}
 for(const r of matches.slice(per*page,per*(page+1))){
  const el=document.createElement('button');el.className='record'+(r===selected?' active':'');
  el.title=r.id+' / '+r.group+' / '+r.label;
  el.innerHTML='<strong>'+safe(r.method)+' · '+sh[r.family]+'</strong><b class="'+(r.success?'':'fail')+'">'+(r.full?'':'E* ')+fmt(r.cost,2)+' N</b><small>'+safe(pa[r.path])+' / μ '+mu(r)+' / '+r.sensor+' / '+r.label.slice(0,12).replace(/[^a-z0-9.× -]/ig,'')+'</small><small>'+law(r)+' · 种子 '+r.seed+' · '+(r.trace==='none'?'仅指标':r.full?'#'+r.index:'已停止')+'</small>';
  el.onclick=()=>openTrace(r);list.append(el);
 }
 $('pages').textContent=(matches.length?page+1:0)+' / '+Math.ceil(matches.length/per);
 $('next').disabled=(page+1)*per>=matches.length;$('prev').disabled=page===0;
}
function reveal(r){
 reset();const i=matches.indexOf(r);page=Math.max(0,Math.floor(i/per));paintList();openTrace(r);
}
$('search').oninput=()=>apply(true);$('sort').onchange=()=>apply(false);
$('reset').onclick=reset;
$('prev').onclick=()=>{page--;paintList();};$('next').onclick=()=>{page++;paintList();};
function examples(){
 const xs=[
 ['ablation',236,'几何融合 · 大摩擦'],['mechanism01',26,'原法 · 首次脱触'],['mechanism01',5,'原 D · 无摩擦球冠'],
 ['mechanism02',369,'真法向仍失载'],['lawcheck',60,'改接触律 · 无失载'],['mechanism01',29,'力峰值触发保护'],
 ['validation',163,'延迟 · 调优基线停止'],['validation',165,'同种子 · 几何融合'],['singlefactor',75,'编码器白噪声'],
 ['ablation',246,'去掉切向补偿'],['ablation',304,'停顿后反向'],['ablation',202,'一帧手算 · 2.400 s'],
 ['H3b04',247,'调度 · D12 保护反例'],['H3b04',242,'调度 · 同种子 F400'],
 ['R2b09',452,'复验 · 速度法成功'],['R2b10',632,'复验 · 碰撞力尖峰'],['R2b10',637,'复验 · 同种子 F400'],
 ['ageStudy',186,'突发延时 · 降低增益'],['ageStudy',184,'突发延时 · 原 G 早停'],
 ['excitation',103,'G 的 16 ms 失败'],['excitation',100,'同工况原版 B1']
 ];
 $('examples').replaceChildren(opt('','跳到典型案例…'));
 if(items.some(r=>r.source==='正式留出')){
   for(const [label,find] of [['正式 · 椭球八字',r=>r.family==='ellipsoid'&&r.path==='figure8'&&r.method==='G'&&r.law==='kv'],['正式 · 候选未达标',r=>r.method==='G'&&!r.success&&r.sensor==='S1'],['正式 · H106 早停',r=>r.label==='H1061k'&&r.method==='G'&&r.seed===710650],['正式 · H302 对照',r=>r.label==='H3021k'&&r.method==='G'&&r.seed===730250],['正式 · 候选成功',r=>r.method==='G'&&r.success&&r.sensor==='S1']]){
       const a=items.find(r=>r.source==='正式留出'&&find(r));if(a)$('examples').add(opt(a.id,label));
   }
 }
 for(const [label,s] of [['D10kc','成段延时'],['D10km','乱序延时']]){
    const pick=items.find(r=>r.source==='网络调度 H3'&&r.label===label&&r.seed===16801000&&r.method==='WF');
    if(pick)$('examples').add(opt(pick.id,'调度 · '+s+' WF'));
 }
 for(const [n,i,l] of xs){
  let a=items.find(r=>r.batch.startsWith(n+'-')&&r.index===i);if(a)$('examples').add(opt(a.id,l));
 }
}
$('examples').onchange=()=>{$('jumpExample').disabled=!$('examples').value;};
$('jumpExample').onclick=()=>{const record=lookup.get($('examples').value);if(record)reveal(record);};
const staticQueue=new Map();
window.feedTrace=data=>{
 const q=staticQueue.get(data.record.id);
 if(q){q.resolve(data);q.script.remove();staticQueue.delete(data.record.id);}
};
function readStatic(r){
 if(staticQueue.has(r.id))return staticQueue.get(r.id).p;
 const item={script:document.createElement('script')};
 item.p=new Promise((resolve,reject)=>{
   const script=item.script;script.src='offline/'+r.file;item.resolve=resolve;
   script.onerror=()=>{staticQueue.delete(r.id);reject(Error('静态数据缺失'));};
 });
 staticQueue.set(r.id,item);document.body.append(item.script);
 return item.p;
}
function pairCandidates(r){
 const list=items.filter(q=>(q.batch===r.batch||(r.source==='本机新仿真'&&q.source===r.source&&q.group===r.group&&q.method!==r.method))&&q.label===r.label&&q.id!==r.id&&q.seed===r.seed&&q.law===r.law&&
   q.path===r.path&&q.family===r.family&&q.sensor===r.sensor&&q.duration===r.duration&&q.mu===r.mu&&q.sigma===r.sigma&&
   q.ob===r.ob&&q.ex===r.ex&&q.trace!=='none'&&q.goal===r.goal);
 list.sort((a,b)=>a.method.localeCompare(b.method,'en'));
 $('compare').replaceChildren(opt('',list.length?'单回合 · 选择并排方法':'本批无同场回放'),
   ...list.map(q=>opt(q.id,q.method+'  /  '+q.group+'  #'+q.index+(q.priv?'  特权':''))));
 $('compare').disabled=!list.length||r.trace==='none';
 $('matchHelp').textContent=r.trace==='none'?'本回合仅保留指标':list.length?'可选 '+list.length+' 条 · 打开时核对配置和扰动指纹':'相同任务与种子才可比较';
}
function mirror(from,to){
 if(!to)return;
 to.yaw=from.yaw;to.pitch=from.pitch;to.radius=from.radius;to.near=from.near;
 if(!to.near)to.target.copy(from.target);
 to.draw();
}
function clearPair(){
 compareVersion++;side=null;$('compare').value='';
 $('opposing').hidden=true;$('otherKey').hidden=true;
 document.querySelector('.board').classList.remove('paired');
 if(viewB){viewB.onCamera=null;view.onCamera=null;}
}
function pairedFrame(){
 if(!side||!trace?.x||!viewB)return;
 const d=side,r=d.record;const past=frame>=d.steps;
 $('endB').hidden=!past;
 if(past){
   $('endB').textContent='该侧记录止于 '+fmt(d.metrics.exit_s,4)+' s。未延长或补帧。';
   $('secondTime').textContent='—';$('secondPhase').textContent='已结束';
 }else{
   const t=d.x.subarray(frame*d.width,(frame+1)*d.width);
   $('secondTime').textContent=fmt(t[0],d.interval<.001?5:3)+' s';
   $('secondPhase').textContent=fmt(t[22],2)+' N  ·  '+modes[t[29]];
   viewB.frame(t);
 }
 $('secondMetrics').innerHTML='<span>'+(r.full?'力 RMSE':'E*')+' <b>'+fmt(r.cost,3)+' N</b></span><span>XY <b>'+fmt(r.xy,3)+' mm</b></span><span>接触 <b>'+fmt(r.contact,2)+'%</b></span>';
}
$('compare').onchange=async()=>{
 const id=$('compare').value;
 pause();clearPair();$('compare').value=id;
 if(!id||!trace?.x){$('matchHelp').textContent='当前为单回合';series();display(frame);return;}
 const r=lookup.get(id),version=compareVersion;
 $('matchHelp').textContent='校验中…';
 try{
   const second=live?await (await fetch('/trace?id='+encodeURIComponent(id))).json():await readStatic(r);
   if(version!==compareVersion)return;
   if(!second.buffer||second.interval!==trace.interval||JSON.stringify(second.case)!==JSON.stringify(trace.case)||second.signals!==trace.signals)
      throw Error('两侧实际参数或扰动不完全一致，不能配对');
   second.width=second.fields.length;second.x=decode64(second.buffer,Float64Array);delete second.buffer;
   if(second.x.length!==second.width*second.steps)throw Error('数据长度不符');
   if(!viewB)viewB=new ArmView($('armB'));
   side=second;
   $('opposing').hidden=false;$('otherKey').hidden=false;
   document.querySelector('.board').classList.add('paired');
   $('secondTitle').textContent=r.method+' '+(methods[r.method]||'对照')+(r.priv?' · 特权':'');
   $('secondId').textContent='#'+r.index+' · '+(r.full?(r.success?'成功':'未达标'):'提前停止');
   $('matchHelp').textContent='同一工况与扰动 · 主时间轴 '+selected.method+'  /  紫色虚线 '+r.method;
   viewB.flags=view.flags;viewB.setTrace(second);
   view.onCamera=()=>mirror(view,viewB);viewB.onCamera=()=>mirror(viewB,view);
   mirror(view,viewB);view.fit();viewB.fit();series();display(frame);
 }catch(e){clearPair();$('matchHelp').textContent='对照未加载。'+e.message;series();display(frame);}
};
function metric(name,num,unit,digits){return '<div class="metric"><span>'+name+'</span><b>'+fmt(num,digits)+'</b><i>'+unit+'</i></div>';}
function setTitle(r){
 const kind=(live?(r.source==='本机新仿真'?'新仿真':'原始运行'):'预计算回放')+' · '+r.source;
 $('kind').textContent=kind;
 $('casecode').textContent=r.label+'  /  #'+String(r.index).padStart(6,'0')+'  /  种子 '+r.seed;
 $('result').textContent=(!r.full?'提前停止':r.success?'联合成功':'未达标')+(r.priv?' · 特权诊断':'');
 $('result').className='tag '+(r.success?'pass':'fail');
 $('title').textContent=r.method+' '+(methods[r.method]||'模块对照')+' · '+sh[r.family]+' / '+pa[r.path];
 $('facts').textContent=[law(r),'μ '+mu(r),r.sensor+' '+noise(r)+(r.sigma?' '+fmt(r.sigma*1e6,1)+' μrad':''),(r.group==='order_cluster'?'成段延迟 0–12 ms':r.group==='order_mix'?'乱序延迟 0–12 ms':r.group==='age_pulse'?'观测 2→12→2 ms':r.group==='age_bursts'?'观测 2↔14 ms':'观测 '+2*r.ob+' ms'),'执行 '+2*r.ex+' ms',r.duration+' s',r.goal+' N'].join('   ·   ');
 $('metrics').innerHTML=metric(r.full?'整窗力 RMSE':'失败计分 E*',r.cost,'N',3)+metric('同相 XY RMSE',r.xy,'mm',3)+metric('方向平均误差',r.angle,'°',2)+metric('接触时间占比',r.contact,'%',2)+metric('已测力峰值',r.peak,'N',2)+metric('路径覆盖率',r.coverage,'%',0);
}
async function openTrace(r){
 if(!r)return;
 pause();clearPair();let id=++seq;selected=r;paintList();setTitle(r);
 $('examples').value=Array.from($('examples').options).some(o=>o.value===r.id)?r.id:'';
 $('jumpExample').disabled=!$('examples').value;
 $('compare').disabled=true;
 warn('正在读取本机轨迹…');$('playground').hidden=true;trace=null;
 try{
   let d;
   if(live){
     const resp=await fetch('/trace?id='+encodeURIComponent(r.id));d=await resp.json();if(!resp.ok)throw Error(d.error);
   }else d=await readStatic(r);
   if(id!==seq)return;
   trace=d;pairCandidates(r);
   if(!d.buffer){warn('这条记录只保留指标和配置。没有可用回放，未插入任何模拟数据。可在“参数与出处”查看复跑命令。');return;}
   d.x=decode64(d.buffer,Float64Array);d.width=d.fields.length;delete d.buffer;
   if(d.x.length!==d.steps*d.width)throw Error('数据长度不符');
   const txt=[];
   if(!r.full)txt.push('提前停止于 '+fmt(d.metrics.exit_s,4)+' s。角度与峰值只含已观测部分，缺失力误差按 10 N 计入 E*。');
   if(r.priv)txt.push('使用特权真值，仅作诊断。');
   if(r.peak>40||d.metrics.pre_peak>40)txt.push('压力已超停止线。力箭头可能超出视野，幅值以数值为准。');
   if(d.case.scene.collision==='legacy')txt.push('旧回归屏蔽腕部碰撞。固定 Z 旧留出存在约 8.015 mm 几何重叠，不能当作可执行路径。');
   if(r.labels)txt.push(r.labels.split('|').map(k=>labels[k]||k).join(' · '));
   warn(txt.join('  '));
   $('playground').hidden=false;
   view.setTrace(d);view.fit();
   $('scrub').max=d.steps-1;
   all('[data-event]').forEach(el=>el.disabled=d.markers[el.dataset.event]<0);
   scaleMap=mapScale();series();
   const begin=r.batch.startsWith('ablation-')&&r.index===202?Math.round(2.4/d.interval):
      d.markers.loss>=0?Math.max(0,d.markers.loss-Math.round(.04/d.interval)):Math.round(d.steps*.60);
   display(begin);
   requestAnimationFrame(()=>{if(id===seq){view.fit();series();display(frame);}});
 }catch(e){if(id===seq){warn('无法显示记录。'+e.message);console.error(e);}}
}
function row(i){return trace.x.subarray(i*trace.width,(i+1)*trace.width);}
function canvas(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight;
 const r=Math.min(2,Math.max(1,devicePixelRatio||1));
 if(el.width!==Math.round(w*r)||el.height!==Math.round(h*r)){el.width=Math.round(w*r);el.height=Math.round(h*r);}
 const c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);
 c.font='10px "Segoe UI","Microsoft YaHei",sans-serif';c.lineWidth=1;c.lineJoin='round';
 return {c,w,h};
}
function line(c,a,b,color,sw=1){
 c.strokeStyle=color;c.lineWidth=sw;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
}
function dot(c,p,rad,color){
 c.beginPath();c.arc(p[0],p[1],rad,0,2*Math.PI);c.fillStyle=color;c.fill();
}
function mapScale(){
 const xy=[[],[]];const start=Math.max(0,trace.markers.start);
 for(let i=start;i<trace.steps;i+=2){
  const r=row(i);for(let j=0;j<2;j++)xy[j].push(r[7+j],r[10+j]);
 }
 const mid=xy.map(a=>(Math.min(...a)+Math.max(...a))*.5),span=Math.max(.025,...xy.map(a=>Math.max(...a)-Math.min(...a)));
 return {mid,span,start};
}
function mapDraw(r){
 const {c,w,h}=canvas('map');if(!w||!h)return;
 const {mid,span,start}=scaleMap,s=.76*Math.min(w,h)/span;
 const p=(a,j)=>[w*.50+s*(a[j]-mid[0]),h*.48-s*(a[j+1]-mid[1])];
 const q=Math.max(1,Math.floor((trace.steps-start)/260));
 for(const j of [10,7]){
  c.beginPath();c.setLineDash(j===10?[4,3]:[]);c.lineWidth=j===10?2.8:1.35;
  c.strokeStyle=j===10?'#c69730':'#143c53';
  for(let i=start;i<trace.steps;i+=q){const pt=p(row(i),j);if(i===start)c.moveTo(...pt);else c.lineTo(...pt);}
  c.stroke();c.setLineDash([]);
 }
 dot(c,p(r,10),4,'#d0a32b');dot(c,p(r,7),3,'#d55e00');
 const step=span>.07?.02:.005;
 line(c,[10,h-10],[10+step*s,h-10],'#4c6272',1.8);
 c.fillStyle='#4c6272';c.fillText(Math.round(step*1000)+' mm',16+step*s,h-7);
 c.fillText('+Y',5,16);c.fillText('+X',w-21,h-8);
}
function vec(c,a,b,color,sw=2){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1.5)return;
 const u=Math.atan2(b[1]-a[1],b[0]-a[0]);line(c,a,b,color,sw);
 for(const th of [.48,-.48])line(c,b,[b[0]-Math.min(.44*len,6)*Math.cos(u+th),b[1]-Math.min(.44*len,6)*Math.sin(u+th)],color,sw);
}
function cutDraw(r){
 const {c,w,h}=canvas('cut');if(!w||!h)return;
 const n=Array.from(r.slice(13,16)),u=Array.from(r.slice(16,19)),f=Array.from(r.slice(19,22)),fn=r[22];
 const t=f.map((v,j)=>v-n[j]*fn),ft=Math.hypot(...t),nu=n.reduce((s,v,j)=>s+v*u[j],0);
 const d=ft>1e-7?t.map(x=>x/ft):u.map((v,j)=>v-n[j]*nu);
 const du=d.reduce((s,v,j)=>s+v*u[j],0)/Math.max(1e-9,Math.hypot(...d));
 const a=[w*.42,h*.79],s=Math.min(h*.64/Math.max(13,Math.abs(fn)),w*.44/Math.max(9,ft));
 line(c,[7,a[1]],[w-7,a[1]],'#8fa8af');line(c,[a[0],8],[a[0],h-17],'#d1dade');
 vec(c,a,[a[0],a[1]-10*s],'#0072b2',3.5);
 vec(c,a,[a[0]+du*10*s,a[1]-nu*10*s],'#d55e00',2.1);
 if(fn>.00001){
   vec(c,a,[a[0]+ft*s,a[1]-fn*s],'#168057',1.6);
   vec(c,a,[a[0]+ft*s,a[1]],'#9e4390',2.8);
 }
 dot(c,a,3,'#162d3d');c.fillStyle='#456175';c.fillText('n',a[0]-12,14);c.fillText('t',w-11,a[1]+13);
 c.fillText('10 N = 1 单位方向',8,h-5);
}
function series(){
 if(!trace?.x)return;
 const {c,w,h}=canvas('series');if(!w)return;
 const left=34,top=10,right=w-12,bottom=h-22,bw=Math.max(1,Math.floor(right-left));
 let hi=1,lo=-1;
 const lows=new Float64Array(bw).fill(Infinity),highs=new Float64Array(bw).fill(-Infinity),flags=new Uint8Array(bw);
 for(let i=0;i<trace.steps;i++){
   const r=row(i),y=r[22]-r[23],k=Math.min(bw-1,Math.floor(i*bw/trace.steps));
   lo=Math.min(lo,y);hi=Math.max(hi,y);lows[k]=Math.min(lows[k],y);highs[k]=Math.max(highs[k],y);
   if(r[22]<=.5&&r[0]>=1)flags[k]|=1;
   if(r[27])flags[k]|=2;
 }
 if(side){
   for(let j=0;j<Math.min(side.steps,trace.steps);j++){
     const y=side.x[j*side.width+22]-side.x[j*side.width+23];lo=Math.min(lo,y);hi=Math.max(hi,y);
   }
 }
 hi=Math.ceil(hi);lo=Math.floor(lo);
 const y=a=>bottom-(a-lo)*(bottom-top)/(hi-lo);
 c.fillStyle='#ecf1f4';c.fillRect(left,top,Math.min(1,1/(trace.steps*trace.interval))*bw,bottom-top);
 for(let k=0;k<bw;k++){if(flags[k]&1){c.fillStyle='#fbe0db';c.fillRect(left+k,top,1,bottom-top);}
  if(flags[k]&2){c.fillStyle='#d55e00';c.fillRect(left+k,top,1,5);}
 }
 for(const v of [hi,0,lo]){
  line(c,[left,y(v)],[right,y(v)],v===0?'#99b1bb':'#dce6ea');
  c.textAlign='right';c.fillStyle='#4b6474';c.fillText(String(v),left-6,y(v)+3);
 }
 c.beginPath();c.strokeStyle='#087463';c.lineWidth=1.22;
 for(let i=0;i<bw;i++)if(Number.isFinite(lows[i])){c.lineTo(left+i,y(lows[i]));c.lineTo(left+i,y(highs[i]));}
 c.stroke();
 if(side){
    c.save();c.beginPath();c.strokeStyle='#9a397d';c.lineWidth=1.18;c.setLineDash([4,3]);
    for(let j=0;j<Math.min(side.steps,trace.steps);j++)c.lineTo(left+bw*j/Math.max(1,trace.steps-1),y(side.x[j*side.width+22]-side.x[j*side.width+23]));
    c.stroke();c.restore();
 }
 c.textAlign='center';
 const tmax=(trace.steps-1)*trace.interval;
 for(let i=0;i<=6;i++){
  c.textAlign=i===0?'left':i===6?'right':'center';
  c.fillText(fmt(tmax*i/6,tmax>.1?2:4)+(i===6?' s':''),left+bw*i/6,h-7);
 }
}
const valueNames=['目标力','真实法向力','切向力模','方向夹角','XY 偏差','力矩占限'];
$('instant').innerHTML=valueNames.map((k,j)=>'<div class="value"><span>'+k+'</span><b id="v'+j+'"></b></div>').join('');
function display(i){
 if(!trace?.x)return;
 frame=Math.max(0,Math.min(trace.steps-1,Math.round(i)));
 const r=row(frame),fc=r[22],ft=Math.hypot(...[0,1,2].map(j=>r[19+j]-fc*r[13+j]));
 $('timer').textContent=fmt(r[0],trace.interval<.001?5:3)+' s';
 $('regime').textContent=r[0]<1?'建立接触':'主评价窗';
 $('loadFlag').textContent=r[27]?'已饱和':fc>.5?'有效接触':'低载 / 脱触';
 $('loadFlag').className='right tag '+(fc>.5&&!r[27]?'pass':'fail');
 [fmt(r[23],2)+' N',fmt(fc,2)+' N',fmt(ft,2)+' N',fmt(r[24],2)+'°',fmt(r[25],3)+' mm',fmt(r[26]*100,1)+'%'].forEach((v,j)=>$('v'+j).textContent=v);
 $('statusLine').textContent=stages[r[28]]+' · '+modes[r[29]];
 $('statusHelp').textContent=(Number.isFinite(r[33])?'方向融合权重 '+fmt(r[33],2)+'   /   方向年龄 '+fmt(1000*r[34],1)+' ms':'精简回放未保存方向权重')+(r[29]===12?' · 横坡仍靠力先验':'');
 if(r.length>=38)$('statusHelp').textContent+=' · 包年龄 '+fmt(r[35],0)+' ms · Kxy '+fmt(r[36],1)+' s⁻² · 发送延迟 '+fmt(r[37],0)+' ms';
 $('errorHere').textContent=sign(fc-r[23],3)+' N';
 $('scrub').value=frame;$('step').textContent='物理步 '+frame+' / '+(trace.steps-1)+'  ·  步长 '+Number((trace.interval*1000).toFixed(4))+' ms  ·  控制 2 ms';
 $('cursor').style.left=(34+frame/Math.max(1,trace.steps-1)*($('plot').clientWidth-46))+'px';
 view.frame(r);pairedFrame();mapDraw(r);cutDraw(r);
}
function pause(){active=false;$('play').textContent='播放';}
function advance(t){
 if(!active||!trace?.x)return;
 if(!last)last=t;
 carry+=(t-last)*.001*Number($('speed').value)/trace.interval;last=t;
 let diff=Math.floor(carry);carry-=diff;
 if(diff)display(frame+diff);
 if(frame>=trace.steps-1)pause();else requestAnimationFrame(advance);
}
function play(){
 if(!trace?.x)return;
 if(active){pause();return;}
 if(frame>=trace.steps-1)display(0);
 active=true;last=0;carry=0;$('play').textContent='暂停';requestAnimationFrame(advance);
}
function seek(i){pause();display(i);}
$('play').onclick=play;$('scrub').oninput=e=>seek(Number(e.target.value));
$('stepL').onclick=()=>seek(frame-1);$('stepR').onclick=()=>seek(frame+1);
$('series').onclick=e=>seek((e.offsetX-34)/($('series').clientWidth-46)*(trace.steps-1));
all('[data-event]').forEach(el=>el.onclick=()=>seek(trace.markers[el.dataset.event]));
all('[data-v]').forEach(el=>el.onclick=()=>{
 const k=el.dataset.v;view.flags[k]=!view.flags[k];el.setAttribute('aria-pressed',String(view.flags[k]));display(frame);
});
$('near').onclick=()=>{view.reset(true);if(side)mirror(view,viewB);};$('home').onclick=()=>{view.reset(false);if(side)mirror(view,viewB);};
document.addEventListener('keydown',e=>{
 if($('dialog').open||/INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName)||!trace?.x)return;
 if(e.code==='Space'){e.preventDefault();play();}
 if(e.key==='ArrowLeft')seek(frame-1);if(e.key==='ArrowRight')seek(frame+1);
});
new ResizeObserver(()=>{if(trace?.x){series();display(frame);}}).observe($('plot'));


function info(){
 if(!trace)return {};
 const {x,buffer,work,record,...data}=trace;
 const {filters,terms,file,...entry}=record;
 return {record:entry,...data};
}
function download(blob,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=selected.batch+'_'+selected.index+ext;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$('csv').onclick=()=>{
 if(!trace?.x)return;
 const lines=[trace.fields.join(',')];
 for(let k=0;k<trace.steps;k++)lines.push(Array.from(row(k)).map(x=>Number.isFinite(x)?String(x):'').join(','));
 download(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),'.csv');
};
$('json').onclick=()=>{if(trace)download(new Blob([JSON.stringify(info(),null,2)],{type:'application/json'}),'.json');};
$('snap').onclick=()=>{
 if(!trace?.x)return;pause();view.draw();
 const c=document.createElement('canvas'),g=c.getContext('2d');
 const w=view.canvas.width,h=view.canvas.height;
 c.width=w;c.height=h+76;g.fillStyle='#edf4f6';g.fillRect(0,0,w,h+76);g.drawImage(view.canvas,0,0);
 g.fillStyle='#163447';g.font='bold 17px "Microsoft YaHei"';
 g.fillText(selected.method+' / '+sh[selected.family]+' · '+law(selected)+' · '+$('timer').textContent+' · '+$('v1').textContent,16,h+25);
 g.font='13px "Microsoft YaHei"';g.fillText(selected.id+' · 世界系 · 80 mm / 单位方向 · 8 mm/N',16,h+53);
 c.toBlob(b=>download(b,'_k'+frame+'.png'),'image/png');
};
$('sources').onclick=()=>{
 if(!trace)return;pause();
 const art=document.createElement('article');
 art.innerHTML='<h3>运行记录</h3><p>控制版本 '+safe(trace.version)+'。真实仿真和归档回放共享同一回合编号。配置、指标和事件保存在项目内。</p>';
 const code=document.createElement('pre');code.textContent='回合标识  '+selected.batch+' #'+selected.index+'\n\n公开版复现步骤见仓库 REPRODUCE.md。';
 const details=document.createElement('pre');details.textContent=JSON.stringify(info(),null,2);
 art.append(code,details);dialog('参数与出处',art);
};
$('close').onclick=()=>$('dialog').close();
$('help').onclick=()=>{pause();dialog('读图说明',$('instructions').content.cloneNode(true));};
async function post(path,data){
 const resp=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-ContactLab':token},body:JSON.stringify(data)});
 const j=await resp.json();if(!resp.ok)throw Error(j.error||'本机服务不可用');return j;
}
$('simulate').onclick=()=>{
 pause();
 if(!live){dialog('本机新仿真','<article><p>当前是静态预计算回放。请从项目页打开 GitHub 复现说明。计算只在本机进行。</p></article>');return;}
 const form=document.createElement('form');
 const grid=document.createElement('div');grid.className='newForm';form.append(grid);
 function add(name,label,options,val,lo,hi,step){
   let el=document.createElement(options?'select':'input');el.name=name;el.id='new_'+name;
   if(options)for(const [v,text]of Object.entries(options))el.add(opt(v,text));
   else{el.type='number';el.required=true;el.min=lo;el.max=hi;el.step=step;}
   el.value=String(val);
   const line=document.createElement('label');line.append(label,el);grid.appendChild(line);
 }
 const r=selected;
 const methods2=Object.fromEntries(['G','A','B2','B1','B0','C','GF','O1','F400','A400','G400','F700','SF','SA','SG','WF'].map(k=>[k,k+' '+methods[k]]));
 add('method','算法',methods2,r&&methods2[r.method]?r.method:'G');
 add('shape','工件',sh,r?.family||'cap');add('path','轨迹',pa,r?.path||'circle');
 add('law','接触模型',{native:'原生约束',kv:'弹簧阻尼'},r?.law||'kv');
 add('mu','滑动参数 μ（0 至 0.5）',null,Math.max(0,r?.mu??.15),0,.5,.0001);
 add('duration','轨迹时长 / s',null,Math.min(8,Math.max(1.5,r?.duration||3)),1.5,8,.002);
 add('sensor','测量条件',{S0:'S0 角度和速度',S1:'S1 仅角度',S2:'S2 特权合力'},r?.sensor||'S0');
 add('sigma','角度白噪声 / μrad（仅 S1）',null,Number(((r?.sigma||.00001)*1e6).toFixed(2)),0,100,.01);
 add('observe','观测延迟 / 控制拍',null,r?.ob||0,0,8,1);add('execute','执行延迟 / 控制拍',null,r?.ex||0,0,8,1);
 add('seed','随机种子',null,r?.source==='本机新仿真'?r.seed:42001,0,999999999,1);
 add('profile','通信模板',{constant:'固定延迟',cluster:'成段延迟（S1）',mix:'乱序延迟（S1）'},r?.group?.startsWith('order_')?r.group.slice(6):'constant');
 const adjust=()=>{
    const p=form.elements,variable=p.profile.value!=='constant';
    p.observe.disabled=variable;
    if(variable)p.sensor.value='S1';
    p.sensor.setAttribute('aria-describedby','profileHelp');
 };
 form.elements.profile.onchange=adjust;
 form.elements.method.onchange=()=>{
    const f=form.elements;
    if(['SF','SA','SG','WF'].includes(f.method.value)&&f.profile.value==='constant')f.profile.value='cluster';
    adjust();
 };
 adjust();
 let note=document.createElement('p');
 note.id='profileHelp';note.className='formHint';note.textContent='新模板用 10 N、40 mm 延长杆、80 mm 尺度。S1 加白噪声。固定模板原生步长 2 ms，KV 为 0.5 ms。时变模板仅限 S1 普通方法，步长 0.5 ms，驱动响应 2 ms，丢包率 0.5%，替换固定观测延迟。相同种子可对比成段与乱序。重放原实验请用参数页命令。';
 const submit=document.createElement('button');submit.id='submitSim';submit.type='submit';submit.textContent='运行 1 个新回合';
 const error=document.createElement('p');error.className='formError';form.append(note,error,submit);
 form.onsubmit=async e=>{
   e.preventDefault();const data=Object.fromEntries(new FormData(form));
   for(const k of ['mu','seed','duration','sigma','observe','execute'])data[k]=Number(data[k]??0);
   submit.disabled=true;submit.textContent='正在本机计算…';
   try{
     const nr=await post('/simulate',data);
     setItems([nr,...items]);$('dialog').close();examples();reveal(nr);
   }catch(ex){error.textContent=ex.message;}finally{submit.disabled=false;submit.textContent='运行 1 个新回合';}
 };
 dialog('本机新仿真',form);
};
$('shutdown').onclick=async()=>{
 pause();try{await post('/exit',{});$('serverMode').textContent='服务已结束';$('shutdown').hidden=true;$('simulate').disabled=true;warn('本机服务已结束。当前轨迹仍可查看，切换记录请重新启动。');}
 catch(e){warn('本机服务已关闭或暂时不可达');}
};
async function boot(){
 try{
  if(live){
   const resp=await fetch('/catalog');if(!resp.ok)throw Error('请从项目根目录启动本机服务');
   const p=await resp.json();token=p.token;setItems(p.items);$('shutdown').hidden=false;
   $('serverMode').textContent='本机运行 · '+items.length.toLocaleString('zh-CN')+' 条';
   $('listNote').textContent='回合均来自本机。仅指标的记录可查参数，不补造轨迹。筛选只更新左栏，点选回合后更新主视图。';
  }else{
   setItems(window.PRECOMPUTED);$('serverMode').textContent='静态回放 · '+items.length+' 条';
   $('listNote').textContent='在线精选 6 条，项目页可下载 125 条离线回放。';
  }
  examples();
  const requested=new URLSearchParams(location.search).get('id');
  const choice=lookup.get(requested)||items.find(r=>r.batch.startsWith('ablation-')&&r.index===236)||items.find(r=>r.trace!=='none');
  if(!choice)throw Error('暂无可用记录');
  if(requested&&!lookup.has(requested)){
    $('listNote').textContent='未在当前目录找到链接指定的编号。已展示本地默认示例，请确认回合编号及运行模式。';
  }
  if(Array.from($('examples').options).some(o=>o.value===choice.id))$('examples').value=choice.id;
  reveal(choice);
 }catch(e){warn(e.message);console.error(e);}
}
boot();

