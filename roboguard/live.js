"use strict";
(() => {
  const {modes,names,palette,fmt,legend,select,states,bandColors}=RG;
  const templates=[["UR5e","UR5e · 腕部近限位冲击"],["Go2","Go2 · 规划断连与重放"],["G1","G1 · 单脚落地腰俯仰"]];
  const parameters=[
    ["delay","通信延迟",0,80,1,0,"ms"],["loss","随机丢包率",0,40,1,0,"%"],
    ["alpha1","一级增益 α₁",1,40,1,8,"s⁻¹"],["alpha2","二级增益 α₂",1,40,1,8,"s⁻¹"],
    ["dtau_max","允许力矩变化率",100,5000,100,1800,"N·m/s"],["inertia","等效惯量倍率",.25,4,.05,1,"×"]
  ];
  const values=Object.fromEntries(parameters.map(([key,,,,,v])=>[key,v]));
  let factory,model="UR5e",hocbf=true,channel="torque",observer,drawLast;
  const qs=s=>document.querySelector(s);
  function context(id){
    const c=qs("#"+id), w=c.clientWidth,h=c.clientHeight,scale=devicePixelRatio||1;
    if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){c.width=Math.round(w*scale);c.height=Math.round(h*scale);}
    const g=c.getContext("2d");
    g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h);g.font="11px Consolas, monospace";
    return {g,w,h};
  }
  function line(g,x1,y1,x2,y2,color,dash=[]){
    g.strokeStyle=color;g.setLineDash(dash);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.setLineDash([]);
  }
  function plot(id,xmin,xmax,ymin,ymax,xunit,yunit,dark=false){
    const {g,w,h}=context(id),l=52,r=w-16,t=20,b=h-32;
    const x=v=>l+(v-xmin)*(r-l)/(xmax-xmin),y=v=>b-(v-ymin)*(b-t)/(ymax-ymin);
    const ink=dark?"#cadced":"#435d74",grid=dark?"#46617d":"#d1dfe9";
    function axes(){
      g.textAlign="right";g.fillStyle=ink;
      for(let i=0;i<=4;i++){
        const v=ymin+(ymax-ymin)*i/4;
        line(g,l,y(v),r,y(v),grid,[2,4]);g.fillText(fmt(v,1),l-5,y(v)+3);
      }
      g.textAlign="center";
      for(let i=0;i<=4;i++){
        const v=xmin+(xmax-xmin)*i/4;
        line(g,x(v),t,x(v),b,grid,[2,4]);g.fillText(fmt(v,2),x(v),b+14);
      }
      g.textAlign="left";g.fillText(yunit,l,12);g.textAlign="right";g.fillText(xunit,r,h-3);
    }
    function curve(xs,ys,color,dash=[]){
      g.save();g.beginPath();g.rect(l,t,r-l,b-t);g.clip();g.strokeStyle=color;g.lineWidth=1.6;g.setLineDash(dash);
      g.beginPath();
      for(let i=0;i<ys.length;i++){const px=x(xs(i)),py=y(ys[i]);if(i===0)g.moveTo(px,py);else g.lineTo(px,py);}
      g.stroke();g.restore();
    }
    return {g,l,r,t,b,x,y,axes,curve};
  }
  function limits(result,key){
    const all=modes.map(m=>result.modes[m][key]);
    const lo=Math.min(...all.map(a=>Math.min(...a))),hi=Math.max(...all.map(a=>Math.max(...a)));
    const pad=(hi-lo)*.055||.1;
    return [lo-pad,hi+pad];
  }
  function paint(result){
    const data=result.modes, last=(result.steps-1)*result.dt;
    const scope=plot("live-wave",0,last,...limits(result,channel),"t / s",channel==="torque"?"τ / N·m":"dτ/dt / N·m·s⁻¹",true);
    for(const [a,b,s] of data.roboguard_v2.bands){
      scope.g.fillStyle=["#283a52","#303e50","#143f51","#554631","#394068","#563539"][s];
      scope.g.fillRect(scope.x(a*result.dt),scope.t,scope.x(Math.min(last,b*result.dt))-scope.x(a*result.dt),scope.b-scope.t);
    }
    scope.axes();
    modes.forEach((m,i)=>scope.curve(k=>k*result.dt,data[m][channel],RG.darkPalette[m],i===1?[5,3]:[]));
    let [lo,hi]=limits(result,"q");hi=Math.max(hi,result.qmax+.025);
    const [vmin,vmax]=limits(result,"dq");
    const phase=plot("phase-plane",lo,hi,vmin,vmax,"q / rad","dq / rad·s⁻¹");
    phase.axes();
    const limit=phase.x(result.qmax);
    phase.g.fillStyle="#dc71531b";phase.g.fillRect(limit,phase.t,phase.r-limit,phase.b-phase.t);
    for(const edge of [result.qmin,result.qmax]){
      if(edge>=lo&&edge<=hi)line(phase.g,phase.x(edge),phase.t,phase.x(edge),phase.b,"#b55035",[5,3]);
    }
    // Clip the analytical line to the visible axes, just like the measured trajectories.
    phase.curve(i=>i?hi:lo,[values.alpha1*(result.qmax-lo),values.alpha1*(result.qmax-hi)],"#80549d",[5,4]);
    modes.forEach((m,i)=>phase.curve(k=>data[m].q[k],data[m].dq,palette[m],i===1?[5,3]:[]));
    const {g,w,h}=context("live-metrics");
    const fields=[["peak","峰值变化率","N·m/s"],["hits","越界","拍"],["active_ms","HOCBF 松弛","ms"],
                  ["step_us","平均单步","µs"],["D_rel","相对损伤","p=3"]];
    const cell=(w-16)/4,dy=(h-5)/fields.length;
    fields.forEach(([key,title,unit],i)=>{
      const y=13+i*dy,top=Math.max(...modes.map(m=>data[m][key]),1e-12);
      g.textAlign="left";g.fillStyle="#394e67";g.font="11px system-ui";g.fillText(title+" · "+unit,4,y);
      modes.forEach((m,j)=>{
        const val=data[m][key],x=4+j*cell;
        g.font="11px Consolas, monospace";g.fillStyle=palette[m];g.fillText(fmt(val,2),x,y+15);
        g.fillRect(x,y+19,Math.max(0,(cell-9)*val/top),3);
      });
    });
    qs("#live-state").innerHTML=[...new Set(data.roboguard_v2.bands.map(b=>b[2]))].map(s=>'<span style="background:'+bandColors[s]+'">'+states[s]+'</span>').join("");
    qs("#phase-axis").textContent=result.axis+" · qmax "+fmt(result.qmax,3)+" rad";
  }

  RG.views.live=async function(){
    const main=qs("main");
    observer?.disconnect();
    const input=([key,title,min,max,step,,unit])=>`<label class="slider" for="p-${key}"><span>${title}<output id="v-${key}">${values[key]} ${unit}</output></span><input type="range" id="p-${key}" min="${min}" max="${max}" step="${step}" value="${values[key]}"></label>`;
    main.innerHTML=RG.mast("LIVE C++20 SANDBOX","WASM 实时内核实验台","在浏览器中重算四组独立闭环。每组 2,000 个 1 ms 伺服周期，使用相同初态与投递日程。")+
      `<div class="lab-status"><span id="kernel-badge" role="status">正在实例化 WebAssembly…</span><span><span id="live-runtime"></span>　<a class="proof" href="wasm_parity.json" download>对拍记录 ↓</a></span></div>
      <div class="lab-grid"><section class="panel lab-controls"><h2>实验参数</h2><div class="preset-block"><span>机型模板</span><div class="seg" role="group" aria-label="机型模板">${templates.map(([m])=>'<button type="button" data-preset="'+m+'">'+m+'</button>').join("")}</div><small id="preset-name"></small></div>
      <h3>通信链路</h3>${parameters.slice(0,2).map(input).join("")}
      <h3>安全滤波</h3><label class="toggle"><input id="hocbf" type="checkbox" ${hocbf?"checked":""}> 启用 V2 二阶 HOCBF</label>
      ${parameters.slice(2).map(input).join("")}
      <p class="rule">模型使用逐轴等效惯量与柔性止挡。G1 加入腰部外矩脉冲，Go2 在固定时段断连并重放旧包。</p></section>
      <div class="lab-plots"><section class="panel scope"><div class="lab-heading"><h2>力矩示波器</h2>${select("live-channel","通道",[["torque","执行器力矩"],["rate","力矩变化率"]],channel)}</div>
      ${legend(modes.map(m=>[m,names[m]]),RG.darkPalette)}<canvas id="live-wave" aria-label="四模式时序叠图"></canvas>
      <div class="wave-metadata"><div class="keys" id="live-state"></div><small>底纹 · RoboGuard V2</small></div></section>
      <div class="lab-pair"><section class="panel"><h2>相平面安全包络</h2><p class="sub" id="phase-axis"></p><canvas id="phase-plane" aria-label="角度与角速度相图"></canvas>
      <small class="caption">红虚线为硬边界，紫虚线为 dq = α₁(qmax − q)。</small></section>
      <section class="panel"><h2>实时指标</h2>${legend(modes.map(m=>[m,names[m]]),palette)}<canvas id="live-metrics" aria-label="四模式五项指标比较"></canvas>
      <small class="caption">按行同尺度，列序同图例。损伤为显示轴全帧雨流，相对同工况 Raw。</small></section></div></div></div>`;
    const badge=qs("#kernel-badge");
    try{
      factory??=createRoboGuardWasm();
      const api=await factory;
      if(!badge.isConnected)return;
      badge.textContent=`●　C++20 → WASM 已就绪　·　x86_64 对拍 ${RG.data.wasm.frames} 帧　·　最大差 ${fmt(RG.data.wasm.max_error)}`;
      badge.dataset.ready="true";
      let previous,revision=0;
      const run=()=>{
        const start=performance.now();
        previous=api.runScenario(model,JSON.stringify({...values,loss:values.loss/100,hocbf}));
        const compute=performance.now()-start;
        paint(previous);
        const total=performance.now()-start;
        const stat=qs("#live-runtime");stat.textContent=`${model} · ${previous.dof} 轴　/　闭环 ${fmt(compute,1)} ms`;
        Object.assign(stat.dataset,{revision:++revision,model,compute,total,steps:previous.steps,v1Hits:previous.modes.roboguard.hits,
          v2Hits:previous.modes.roboguard_v2.hits,peak:previous.modes.roboguard_v2.peak});
      };
      const markPreset=()=>{
        document.querySelectorAll("[data-preset]").forEach(b=>{const on=b.dataset.preset===model;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));});
        qs("#preset-name").textContent=templates.find(([m])=>m===model)[1].split(" · ")[1];
      };
      document.querySelectorAll("[data-preset]").forEach(b=>b.onclick=()=>{model=b.dataset.preset;markPreset();run();});
      markPreset();
      qs("#hocbf").onchange=e=>{hocbf=e.target.checked;run();};
      qs("#live-channel").onchange=e=>{channel=e.target.value;paint(previous);};
      parameters.forEach(([key,,,,,,unit])=>qs("#p-"+key).oninput=e=>{
        values[key]=Number(e.target.value);qs("#v-"+key).textContent=values[key]+" "+unit;run();
      });
      run();
      drawLast=()=>{if(badge.isConnected)paint(previous);else observer?.disconnect();};
      observer=new ResizeObserver(drawLast);observer.observe(qs(".lab-plots"));
    }catch(error){badge.textContent="内核加载或计算失败 · "+error;throw error;}
  };
})();

