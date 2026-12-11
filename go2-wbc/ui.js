"use strict";
const D=window.GO2_DATA, $=id=>document.getElementById(id), n=(v,k=3)=>Number(v).toFixed(k);
const options=(id,labels)=>$(id).replaceChildren(...labels.map((t,i)=>new Option(t,i)));
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const timed=Object.fromEntries(D.timing.map(r=>[r.module,r]));
const cards=[['原生闭环',D.total,D.completed+' 组走满预定时限'],['复杂地形完成',D.terrain_ok+'/'+D.terrain_total,'斜坡、冰面、阶梯、块面'],['含 MPC 帧 P99',n(timed.frame_with_MPC.p99_us,1),'µs / 2,000 µs 周期'],['热路径堆分配',D.heap,D.heap_steps+' 个完整盲走控制帧'],['动力学最大项差',Math.max(...Object.values(D.metrics)).toExponential(2),'MuJoCo 逐分量对拍'],['QP 最大解差',D.qp.toExponential(2),D.qp_n+' 组独立 KKT 对拍']];
$('cards').innerHTML=cards.map(([name,v,scope])=>'<div class="card"><b>'+name+'</b><strong>'+v+'</strong><small>'+scope+'</small></div>').join('');
const keys=Object.keys(D.waves), modes=[['盲走 EKF','Oracle 真值'],['水平假设','坡面估计'],['水平假设','坡面估计'],['雅可比转置','WBC-QP'],['雅可比转置','WBC-QP'],['Plain EKF','Slip-aware EKF'],['关闭观测器','渐入观测器'],['Raw','RoboGuard']];
const signals=[['速度 · 真值与估计','m/s','vx','ekf'],['估计坡面俯仰','°','terrain'],['机身相对地形倾角','°','tilt'],['机身世界高度','m','height'],['最大关节指令力矩','N·m','tau'],['最大关节力矩变化率','N·m/s','shock'],['足端法向力','N','normal'],['足端摩擦余量','N','friction']];
options('case',keys);options('channel',signals.map(c=>c[0]));
function draw(){
 const idx=+$('case').value,pair=D.waves[keys[idx]],k=+$('channel').value,c=signals[k],v=+$('variant').value,j=$('foot').selectedIndex;
 $('footLabel').hidden=k<6;
 const traces=[];
 for(const m of v===2?[0,1]:[v])for(const key of c.slice(2)){
   const s=pair[m].signals[key];
   traces.push({v:k>=6?s[j]:s,title:modes[idx][m]+(k===0?(key==='vx'?' · 真值':' · 状态反馈'):'')});
 }
 const width=Math.max(320,$('plot').clientWidth),h=202,left=68,right=width-14,top=18,bottom=174;
 const vs=traces.flatMap(t=>t.v.map(p=>p[1])),end=Math.max(...traces.map(t=>t.v.at(-1)[0]));
 let lo=Math.min(...vs),hi=Math.max(...vs),pad=Math.max((hi-lo)*.08,.0001);lo-=pad;hi+=pad;
 const x=t=>left+(right-left)*t/end,y=a=>bottom-(a-lo)*(bottom-top)/(hi-lo);
 const colors=['#168174','#cb601f','#355f9a','#95639c'];
 let svg='<svg role="img" aria-label="'+c[0]+'" viewBox="0 0 '+width+' '+h+'"><g font-size="11" font-family="monospace" fill="#50666c">';
 for(let i=0;i<5;i++){let z=lo+(hi-lo)*i/4;svg+='<path d="M'+left+' '+y(z)+'H'+right+'" stroke="#e3e9e9"/><text x="3" y="'+(y(z)+4)+'">'+n(z,hi-lo>100?0:2)+'</text>';}
 for(let i=0;i<=4;i++)svg+='<text text-anchor="middle" x="'+x(end*i/4)+'" y="192">'+n(end*i/4,1)+'</text>';
 svg+='<text x="4" y="11">'+c[1]+'</text><text x="'+(right-2)+'" y="158">s</text>';
 traces.forEach((t,i)=>svg+='<path class="series" fill="none" stroke-width="1.7" stroke="'+colors[i]+'" d="'+t.v.map(([a,b],j)=>(j?'L':'M')+x(a).toFixed(2)+' '+y(b).toFixed(2)).join(' ')+'"/>');
 $('plot').innerHTML=svg+'</g></svg>';
 $('legend').innerHTML=traces.map((t,i)=>'<span><i class="key" style="background:'+colors[i]+'"></i>'+t.title+'</span>').join('');
 $('waveNote').textContent=pair.map((r,i)=>modes[idx][i]+' '+n(r.frames*.002,3)+' s · '+r.label).join('　/　')+'。逐通道保留时间桶的最高与最低点。'+(k===7?'摩擦余量取接触点 μFn − |Ft| 之和，离地时为零。':'');
}
function choose(){options('variant',[...modes[+$('case').value],'两分支叠加']);$('variant').value='2';draw();}
$('case').onchange=choose;for(const id of ['variant','channel','foot'])$(id).onchange=draw;
choose();new ResizeObserver(draw).observe($('plot'));
const pkNames=['阶跃速度 RMSE','纯 MPC CPU','MPC＋WBC CPU','恒推横漂 · 关','恒推横漂 · 开','60 N IAE · 关','80 N IAE · 关','60 N IAE · 开','80 N IAE · 开'];
function pk(){const i=$('gait').selectedIndex,rs=D.pk[i];
 const ratio=rs[1].pympc/rs[1].cpp_blind;
 const coverage=rs.slice(5).every(r=>r.cpp_blind!=='' && r.cpp_oracle!=='')?'8/8':'见缺测行';
 $('pkNote').textContent=(i?'两侧匹配 1.4 Hz、占空比 0.65。0.25 s 预测窗只覆盖约 35% 步态周期；节律影响与控制器差异共存，单项归因仍需独立视界消融。':'C++ 使用 480 ms 设计步态，归档使用 1.4 Hz。相位比例与评分窗口对齐，物理支撑时长不同。')+' 原项目与盲走纯求解 CPU 比 '+n(ratio,2)+'×。';
 $('pkTable').innerHTML=table(['指标','单位','原项目','本项目盲走','本项目 Oracle'],rs.map((r,j)=>[pkNames[j],r.unit,...['pympc','cpp_blind','cpp_oracle'].map(k=>r[k]!==''?n(r[k],j===1||j===2?2:4):r[k+'_observed_IAE_lower_bound_m']?'≥'+n(r[k+'_observed_IAE_lower_bound_m'],4)+'¹':k==='pympc'?'未归档':'提前跌倒')]))+(i?'<p class="note">¹ 八相位包含截断窗口，已积绝对速度差的中位数是完整 IAE 的下界。20 N 恒推四个 C++ 分支在末段评分窗之前跌倒。</p>':'<p class="note">60 / 80 N · 完整评分窗 '+coverage+'。完整窗口与全程无跌倒分别判定。</p>');}
$('gait').onchange=pk;pk();
const abNames={slope_10deg:'10° 斜坡',slope_15deg:'15° 斜坡',stairs:'4 cm 台阶',rough:'起伏块面',slippery_0_25:'冰面 μ 0.25',slippery_0_35:'冰面 μ 0.35',ballast_2_5kg:'2.5 kg 配重'};
const scenes=[...new Set(D.ablations.map(r=>r.scene))];options('ablation',scenes.map(s=>abNames[s.replaceAll('.','_')]||s));
function ab(){const rs=D.ablations.filter(r=>r.scene===scenes[+$('ablation').value]);$('abTable').innerHTML=table(['开关','跌倒/组数','净距离 m','速度 RMSE m/s','姿态 RMSE °','峰值变化率 N·m/s'],rs.map(r=>[r.switch+' '+(r.enabled==='True'?'开':'关'),r.fell+'/'+r.trials,n(r.end_x_m,2),n(r.xy_rmse_m_s,4),n(r.terrain_tilt_rmse_deg,2),n(r.peak_dtau_Nm_s,0)]));}
$('ablation').onchange=ab;ab();
const mods=['dynamics','EKF','MPC','torque_stage'],names=['浮动基动力学','状态估计','足力规划','全身逆动力学'],sum=mods.reduce((t,k)=>t+Number(timed[k].p50_us),0);
$('timing').innerHTML=mods.map((k,i)=>{let r=timed[k],pct=100*r.p50_us/sum;return '<div class="line"><b>'+names[i]+'</b><code>'+n(r.p50_us,2)+' / '+n(r.p99_us,2)+' µs</code></div><div class="bar" title="模块 P50 归一化占比 '+n(pct,1)+'%"><i style="width:'+pct+'%"></i></div>';}).join('')+'<p class="note">条长按各模块 P50 归一化，整拍分位数单独计量。</p>';
$('certs').innerHTML=[['动力学分项最大绝对误差',Math.max(...Object.values(D.metrics)).toExponential(3)],['动力学最大项差',Math.max(...Object.values(D.metrics)).toExponential(2),'MuJoCo 逐分量对拍'],['QP 最大解差',D.qp.toExponential(3)],...D.ros.map((r,i)=>['DDS '+(i?'＋8':'0')+' ms 逐帧一致',r.frames])].map(([k,v])=>'<div class="line"><span>'+k+'</span><code>'+v+'</code></div>').join('');
$('sources').textContent=Object.entries(D.sources).map(([p,h])=>p+'　'+h).join('　•　');
