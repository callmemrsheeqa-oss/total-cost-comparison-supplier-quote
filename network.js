// Decorative canvas. The calculator owns every quote and amount.
(() => {
  const canvas = document.getElementById('network');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const assistant = document.getElementById('explainBtn');
  const tau = Math.PI * 2;
  let width, height, compact, spacing, gutter, ratio;
  let nodes = [], links = [], amounts = [];
  let frame, previous = 0, clock = 0, slowFrames = 0, economy = false;
  let pointer = null, wave = null, processing = false, focus = null;
  const random = (low,high) => low + Math.random() * (high-low);
  const clamp = (n,lo,hi) => Math.max(lo, Math.min(n,hi));

  // Moving anchors keep the mesh distributed even after long periods of attraction.
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    gutter = document.getElementById('workspace').getBoundingClientRect().left;
    compact = width < 830 || navigator.hardwareConcurrency <= 2;
    ratio = Math.min(devicePixelRatio || 1, economy || compact ? 1 : 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const limit = economy ? 64 : compact ? 54 : 194;
    spacing = Math.max(compact ? 92 : 85, Math.sqrt(width*height/limit));
    const cols = Math.ceil(width/spacing);
    const rows = Math.ceil(height/spacing);
    nodes = [];
    links = [];
    for (let row=0; row<rows; row++) {
      for (let column=0; column<cols; column++) {
        const x = (column+random(.11,.89))*width/cols;
        const y = (row+random(.11,.89))*height/rows;
        const node = {x,y,homeX:x,homeY:y,vx:0,vy:0,heat:0,phase:random(0,tau),
          size:random(1.4,3.8),speed:random(.26,.59), response:random(.55,1.45)};
        for (const other of nodes) {
          const length = Math.hypot(other.x-x,other.y-y);
          if (length < spacing*1.42) links.push({a:node,b:other,length});
        }
        nodes.push(node);
      }
    }
    refreshFocus();
    wake();
  }
  function refreshFocus() {
    const box = assistant.getBoundingClientRect();
    focus = {x:box.left+box.width/2,y:box.top+box.height/2};
  }
  function simulate(dt) {
    const reach = compact ? 125 : 205;
    for (const n of nodes) {
      const angle = clock*n.speed+n.phase;
      n.ax = (n.homeX+Math.sin(angle)*21-n.x)*4.8;
      n.ay = (n.homeY+Math.cos(angle*1.21)*18-n.y)*4.8;
      n.heat = 0;
      if (pointer) {
        const dx=pointer.x-n.x, dy=pointer.y-n.y, d=Math.hypot(dx,dy);
        if (d<reach && d>0) {
          const pull = (1-d/reach)**2;
          const force = (d-19)*54*pull*n.response;
          n.ax += dx/d*force;
          n.ay += dy/d*force;
          n.heat = Math.sqrt(pull);
        }
      }
      if (processing) n.heat += .3 + .65*Math.max(0,1-Math.hypot(n.x-focus.x,n.y-focus.y)/320);
      if (wave) {
        const distance = Math.hypot(n.x-wave.x,n.y-wave.y);
        const delta = distance-(clock-wave.start)*920;
        n.heat += Math.exp(-(delta*delta)/18000);
      }
    }
    // Mechanical bonds are persistent. The visible proximity graph can gain edges.
    for (const {a,b,length} of links) {
      const dx=b.x-a.x, dy=b.y-a.y;
      const d=Math.hypot(dx,dy)||.01;
      const spring=2.1*(d-length)/d;
      a.ax+=dx*spring; a.ay+=dy*spring;
      b.ax-=dx*spring; b.ay-=dy*spring;
    }
    const damping = Math.exp(-5.2*dt);
    for (const n of nodes) {
      n.vx = (n.vx+n.ax*dt)*damping;
      n.vy = (n.vy+n.ay*dt)*damping;
      n.x = clamp(n.x+n.vx*dt,4,width-4);
      n.y = clamp(n.y+n.vy*dt,4,height-4);
    }
    for (let i=0;i<nodes.length;i++) {
      const a=nodes[i];
      for (let j=0;j<i;j++) {
        const b=nodes[j], dx=b.x-a.x, dy=b.y-a.y, square=dx*dx+dy*dy;
        if (square>=32*32) continue;
        const d=Math.sqrt(square)||.01;
        const push=(32-d)*dt*16/d;
        a.vx-=dx*push; a.vy-=dy*push;
        b.vx+=dx*push; b.vy+=dy*push;
        if (d<16) {
          const shift=(16-d)/d*.5;
          a.x-=dx*shift; a.y-=dy*shift;
          b.x+=dx*shift; b.y+=dy*shift;
        }
      }
    }
  }

  function circle(x,y,r,fill) {
    ctx.fillStyle=fill;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function line(x,y,endX,endY) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX,endY);ctx.stroke();
  }
  function glow(x,y,r,alpha) {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'rgba(93,216,128,'+alpha+')');
    gradient.addColorStop(1,'rgba(93,216,128,0)');
    circle(x,y,r,gradient);
  }
  function drawNetwork() {
    const reach=spacing*1.7;
    ctx.lineWidth=.9;
    ctx.strokeStyle='#329862';
    if (pointer) glow(pointer.x,pointer.y,102,.17);
    if (wave) {
      ctx.strokeStyle='#53b48248';
      ctx.lineWidth=2;
      ctx.beginPath();
      ctx.arc(wave.x,wave.y,(clock-wave.start)*920,0,tau);
      ctx.stroke();
      ctx.strokeStyle='#329862';
      ctx.lineWidth=.9;
    }
    for (let i=0;i<nodes.length;i++) {
      const a=nodes[i];
      const edge = a.x<gutter+32 || a.x>width-gutter-32;
      const alpha = edge ? .42 : .095;
      for (let j=0;j<i;j++) {
        const b=nodes[j], dx=b.x-a.x,dy=b.y-a.y,square=dx*dx+dy*dy;
        if (square>=reach*reach) continue;
        const fade=1-square/(reach*reach);
        ctx.globalAlpha=clamp((alpha+(a.heat+b.heat)*.26)*fade,0,.88);
        line(a.x,a.y,b.x,b.y);
        const seed=i*37+j*7;
        if (seed%(processing||wave?4:13)===0) {
          const t=(clock*(processing ? .83 : .29)+seed*.037)%1;
          ctx.globalAlpha=fade*Math.sin(t*Math.PI)*.9;
          circle(a.x+dx*t,a.y+dy*t,2.1,'#39b879');
        }
      }
      const radius=a.size*(1+.13*Math.sin(clock*1.3+a.phase))+a.heat*1.2;
      ctx.globalAlpha=Math.min(1,alpha*1.6+a.heat*.6);
      if (edge||a.heat>.12) glow(a.x,a.y,radius*4,.42);
      circle(a.x,a.y,radius,'#3ab96e');
      if (radius>3) circle(a.x,a.y,radius*.5,'#ffffff');
    }
    ctx.globalAlpha=1;
  }

  // Draw in local coordinates so the hardware-independent panels scale with the margins.
  function hologram(side,y,scale,kind,phase) {
    const x=side==='left'?gutter*.5:width-gutter*.5;
    const float=clock*.66+phase;
    ctx.save();
    ctx.translate(x+Math.sin(float)*4,height*y+Math.cos(float)*7);
    ctx.scale(scale,scale);
    ctx.transform(1,-.078*Math.sin(phase),.07*Math.cos(phase),1,0,0);
    ctx.globalAlpha=(wave ? .93 : .7)+.05*Math.cos(float);
    glow(0,0,98,.22);
    ctx.strokeStyle='#ffffff';
    ctx.lineWidth=1.7;
    ctx.fillStyle='rgba(199,243,228,.53)';
    ctx.shadowColor='#60d69e85';
    ctx.shadowBlur=economy?0:12;
    if (kind!=='dial') {
      ctx.beginPath();ctx.roundRect(-68,-44,136,88,10);ctx.fill();ctx.stroke();
    }
    ctx.shadowBlur=0;
    ctx.strokeStyle='#4ca67d';
    ctx.lineWidth=2;
    ctx.lineJoin='round';
    ctx.lineCap='round';
    if (kind==='bars' || kind==='trend') {
      const actual=kind==='bars'&&amounts.length;
      const values=actual?amounts:[.18,.31,.44,.36,.55,.7,.63,.89];
      const max=actual?Math.max(1,values[values.length-1]):1;
      const step=108/values.length;
      ctx.fillStyle='#277355';ctx.font='bold 11px system-ui';
      ctx.fillText(kind==='bars'?'PKR':'∑',-54,-23);
      line(-54,30,54,30);
      for (let i=0;i<values.length;i++) {
        const h=actual?values[i]/max*47:values[i]*(42+5*Math.sin(clock+i));
        ctx.fillStyle=actual&&i===0?'#277355':'#ffffff';
        ctx.fillRect(-54+step*i+step*.13,29-h,step*.72,h);
      }
      if (kind==='trend') {
        ctx.beginPath();ctx.moveTo(-54,14);
        ctx.bezierCurveTo(-28,-38,4,26+Math.sin(clock)*8,51,-27);
        ctx.stroke();circle(51,-27,3,'#277355');
      }
    } else if (kind==='dial') {
      const highest=amounts[amounts.length-1];
      const fraction=amounts.length>=2 && highest>0 ? (highest-amounts[0])/highest : null;
      circle(0,0,53,'#ffffff80');
      ctx.lineWidth=8;ctx.strokeStyle='#ffffff';
      ctx.beginPath();ctx.arc(0,0,45,0,tau);ctx.stroke();
      const start=fraction===null?clock*.35:-Math.PI/2;
      ctx.strokeStyle='#45b379';
      ctx.beginPath();ctx.arc(0,0,45,start,start+tau*(fraction??.32));ctx.stroke();
      ctx.fillStyle='#173e32';ctx.textAlign='center';ctx.font='bold 17px system-ui';
      ctx.fillText(fraction===null?'PKR':(fraction*100).toFixed(1)+'%',0,4);
      if (fraction!==null) {ctx.font='10px system-ui';ctx.fillText('vs highest',0,19);}
    } else if (kind==='document') {
      ctx.strokeRect(-22,-29,44,58);
      for(let i=0;i<4;i++)line(-13,-16+9*i,12,-16+9*i);
      circle(22,19,12,'#43b17a');ctx.strokeStyle='white';
      line(16,19,20,23);line(20,23,28,15);
    } else if (kind==='cart') {
      ctx.lineWidth=3;
      line(-34,-24,-24,-24);line(-24,-24,-14,15);line(-14,15,22,15);
      line(-21,-15,30,-15);line(30,-15,22,6);line(-16,6,22,6);
      line(-18,-5,26,-5);line(1,-15,1,6);
      circle(-10,24,4,'#277355');circle(18,24,4,'#277355');
    } else {
      for(let i=0;i<5;i++) {
        const angle=i*tau/5+clock*.08;
        const dx=48*Math.cos(angle),dy=31*Math.sin(angle);
        line(0,0,dx,dy);circle(dx,dy,5,'#fff');
      }
      circle(0,0,10,'#277355');circle(0,0,5,'white');
    }
    ctx.restore();
  }
  function paint() {
    ctx.clearRect(0,0,width,height);
    drawNetwork();
    if (width<1100||gutter<85||height<420||!ctx.roundRect) return;
    const size=Math.min(gutter/168,height/650,1.25);
    hologram('left',.29,size,'trend',1);
    hologram('right',.34,size,'bars',2);
    hologram('right',.59,size,'dial',3);
    hologram('left',.72,size*.76,'document',3.7);
    if (!economy && height>580) {
      hologram('left',.51,size*.66,'cart',4.4);
      hologram('right',.84,size*.75,'suppliers',5.8);
    }
  }
  function tick(now) {
    frame=0;
    if (document.hidden) return;
    if (reduced.matches) {paint();return;}
    const elapsed=previous?now-previous:16;
    if (previous && (compact||economy) && elapsed<30) {wake();return;}
    previous=now;
    if (!economy && !compact) {
      slowFrames=elapsed>27?slowFrames+1:Math.max(0,slowFrames-1);
      if (slowFrames>55) {economy=true;resize();}
    }
    const dt=Math.min(.033,elapsed/1000);
    clock+=dt;
    if (wave && clock-wave.start>2.2) wave=null;
    simulate(dt);
    paint();
    wake();
  }
  function wake() {
    if (!frame&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function release() {pointer=null;}
  window.addEventListener('pointermove',e=>{
    if (!reduced.matches) pointer={x:e.clientX,y:e.clientY};
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',release);
  window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release();});
  window.addEventListener('pointercancel',release);
  window.addEventListener('blur',release);
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',()=>{if(processing)refreshFocus();},{passive:true});
  document.addEventListener('visibilitychange',()=>{
    previous=0;release();
    if (document.hidden) {cancelAnimationFrame(frame);frame=0;}
    else wake();
  });
  reduced.addEventListener('change',()=>{release();wave=null;previous=0;resize();});
  new MutationObserver(()=>{
    processing=assistant.disabled;
    if (processing) refreshFocus();
    wake();
  }).observe(assistant,{attributes:true,attributeFilter:['disabled']});
  new MutationObserver(()=>{
    amounts=comparedOffers.filter(o=>o.total).map(o=>o.total.cents);
    if (!reduced.matches && amounts.length) {
      const box=document.getElementById('compare').getBoundingClientRect();
      wave={x:box.left+box.width/2,y:clamp(box.top,0,height),start:clock};
    } else wave=null;
    wake();
  }).observe(document.getElementById('rows'),{childList:true});
  document.getElementById('add').addEventListener('click',()=>{
    const card=document.getElementById('cards').lastElementChild;
    if (!card||reduced.matches) return;
    card.classList.add('supplierEntrance');
    card.addEventListener('animationend',()=>card.classList.remove('supplierEntrance'),{once:true});
  });
  resize();
})();
