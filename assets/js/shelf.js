/* App shelf: a 3D shelf of app "boxes". The centred one turns out to show its
   screenshot; clicking it grows a full-screen sheet with an ink-bleed reveal.
   Data is read from the app cards already on the page, so the cards stay the
   single source of truth (and keep working without JS). */
(function(){
  var root=document.getElementById('shelf');
  if(!root||!('requestAnimationFrame' in window))return;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(pointer:fine)').matches;
  function t(s){return window.__t?window.__t(s):s}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
  function txt(el){return el?el.textContent.replace(/\s+/g,' ').trim():''}

  /* ---------- data from the cards ---------- */
  var COL={takkeh:'#f2b01e',gxper:'#8a1550',nathefah:'#2f7f9e',udh:'#4f97c9',codency:'#b4132c',asl:'#0f6447',falkool:'#1c3c7c',dobzz:'#d9737a',gazzer:'#5a2ab8'};
  var apps=[];
  [].forEach.call(document.querySelectorAll('#apps article.app'),function(a){
    var icon=a.querySelector('.app-head img'),src=icon?icon.getAttribute('src'):'';
    var key=(src.match(/img\/([a-z]+)-icon/)||[])[1]||'';
    var shots=[].map.call(a.querySelectorAll('.shots img, .shots video'),function(m){return m.tagName==='VIDEO'?m.getAttribute('poster'):m.getAttribute('src')});
    apps.push({name:txt(a.querySelector('h3')),cat:txt(a.querySelector('.cat')),desc:txt(a.querySelector('.app-head + p, p')),
      bullets:[].map.call(a.querySelectorAll('ul:not(.app-tags) li'),txt),tags:[].map.call(a.querySelectorAll('.app-tags li'),txt),
      stores:a.querySelector('.stores')?a.querySelector('.stores').innerHTML:'',soon:txt(a.querySelector('.soon')),
      more:a.querySelector('.more-links')?a.querySelector('.more-links').innerHTML:'',
      icon:src,color:COL[key]||'#4f8cff',shots:shots});
  });
  [].forEach.call(document.querySelectorAll('#apps .mini'),function(m){
    var icon=m.querySelector('.mini-icon'),letter=m.querySelector('.letter'),src=icon?icon.getAttribute('src'):'';
    var key=(src.match(/img\/([a-z]+)-icon/)||[])[1]||'';
    apps.push({name:txt(m.querySelector('h4')),cat:txt(m.querySelector('.cat')),desc:txt(m.querySelector('p')),bullets:[],
      tags:[].map.call(m.querySelectorAll('.app-tags li'),txt),stores:m.querySelector('.stores')?m.querySelector('.stores').innerHTML:'',soon:'',more:'',
      icon:src,letter:letter?txt(letter):'',color:COL[key]||(letter?letter.style.background:'')||'#4f8cff',shots:[]});
  });
  var N=apps.length;if(N<3)return;
  root.hidden=false;

  /* ---------- DOM ---------- */
  var stageWrap=root.querySelector('.sh-stage-wrap'),stage=root.querySelector('.sh-stage');
  var cap=root.querySelector('.sh-cap'),ring=root.querySelector('.sh-play');
  var COPIES=3,TOT=N*COPIES,tapes=[];
  function iconHTML(a,cls){return a.icon?'<img class="'+cls+'" src="'+esc(a.icon)+'" alt="" draggable="false">':'<span class="'+cls+' sh-letter" style="background:'+esc(a.color)+'">'+esc(a.letter)+'</span>'}
  for(var v=0;v<TOT;v++){
    var a=apps[v%N],el=document.createElement('div');
    el.className='sh-tape';el.style.setProperty('--c',a.color);
    var cover=a.shots[0]?'<img src="'+esc(a.shots[0])+'" alt="" draggable="false" loading="'+(v<N*2&&v>=N?'eager':'lazy')+'">':
      '<div class="sh-gen">'+iconHTML(a,'sh-gen-ic')+'<b>'+esc(a.name)+'</b><span>'+esc(a.cat)+'</span></div>';
    el.innerHTML='<div class="sh-face sh-sp">'+iconHTML(a,'sh-sp-ic')+'<span class="sh-sp-name">'+esc(a.name.replace(/\s*\(.*\)/,''))+'</span><span class="sh-sp-badge">APP</span></div>'+
      '<div class="sh-face sh-cv">'+cover+'</div>';
    el.dataset.v=v;stage.appendChild(el);
    tapes.push({el:el,v:v,lift:0,liftT:0,sp:el.children[0],cv:el.children[1]});
  }

  /* ---------- geometry ---------- */
  var H,ws,d,gap,W,cy;
  var probe=document.createElement('div');probe.style.cssText='position:absolute;visibility:hidden;height:var(--H)';root.appendChild(probe);
  function measure(){
    H=probe.offsetHeight;ws=H*0.17;d=H*0.46;gap=H*0.035;W=stageWrap.clientWidth;
    stage.style.setProperty('--ws',ws+'px');stage.style.setProperty('--d',d+'px');stage.style.setProperty('--Hp',H+'px');
  }
  measure();
  var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(measure,120)});

  function B(r){return Math.abs(r)<1?(r+Math.sin(Math.PI*r)/Math.PI)/2:(r>0?.5:-.5)}
  function sstep(x){return x*x*(3-2*x)}
  function clamp(x,a,b){return Math.max(a,Math.min(b,x))}

  /* ---------- state ---------- */
  var s=N+2,T=s,active=-1,tiltX=0,tiltY=0,mx=-1e4,my=-1e4,onCover=false,isOpen=false,hovering=false;
  var dragging=false,downX=0,T0=0,moved=false,visible=false;

  /* ---------- caption (mask slides) ---------- */
  var lines=[].slice.call(cap.querySelectorAll('.sh-mask'));
  function capContent(i,a){
    if(i===0)return '<span class="sh-n">'+String((active%N)+1).padStart(2,'0')+'</span> / '+String(N).padStart(2,'0');
    if(i===1)return esc(t(a.name));
    if(i===2)return esc(t(a.cat));
    return a.tags.map(function(x){return '<i>'+esc(t(x))+'</i>'}).join('');
  }
  function swapLine(mask,html,dir){
    var nu=document.createElement('span');nu.className='sh-ln';nu.innerHTML=html;
    var olds=[].slice.call(mask.children).filter(function(o){return !o.dataset.leaving});
    mask.appendChild(nu);
    if(reduce||!nu.animate||!olds.length){olds.forEach(function(o){o.remove()});return}
    nu.animate([{transform:'translateY('+(dir*105)+'%)'},{transform:'none'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
    olds.forEach(function(o){o.dataset.leaving=1;var an=o.animate([{transform:getComputedStyle(o).transform==='none'?'none':getComputedStyle(o).transform},{transform:'translateY('+(-dir*105)+'%)'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});an.onfinish=function(){o.remove()}});
  }
  function setActive(i,dir){
    active=((i%N)+N)%N;var a=apps[active];
    lines.forEach(function(m,k){swapLine(m,capContent(k,a),dir||1)});
  }
  function refreshCaption(){lines.forEach(function(m,k){m.innerHTML='';swapLine(m,capContent(k,apps[active]),1)})}

  /* ---------- frame loop ---------- */
  var last=performance.now();
  function frame(now){
    var dt=Math.min((now-last)/1000,.05);last=now;
    var k=reduce?1:(dragging?18:5.2);
    s+=(T-s)*(reduce?1:(1-Math.exp(-k*dt)));if(Math.abs(T-s)<1e-4)s=T;
    if(s>N*4||s<-N*4){var sh=Math.round(s/N)*N;s-=sh;T-=sh}
    var idx=Math.round(s);if(((idx%N)+N)%N!==active)setActive(idx,T>=s?1:-1);
    // tilt
    var r0=stageWrap.getBoundingClientRect();cy=r0.top+r0.height/2;var cx0=r0.left+r0.width/2;
    onCover=!isOpen&&Math.abs(mx-cx0)<.55*d&&Math.abs(my-cy)<.55*H&&Math.abs(T-s)<.3;
    var tY=onCover?(mx-cx0)/(.55*d)*9:(hovering?(mx-cx0)/W*5:0),tX=onCover?-(my-cy)/(H/2)*6:0;
    var e7=reduce?1:1-Math.exp(-7*dt);tiltY+=(tY-tiltY)*e7;tiltX+=(tX-tiltX)*e7;
    if(visible||isOpen){
      for(var j=0;j<tapes.length;j++){
        var tp=tapes[j],r=((tp.v-s)%TOT+TOT)%TOT;if(r>TOT/2)r-=TOT;
        var x=r*(ws+gap)+(d-ws+1.6*gap)*B(r);
        if(Math.abs(x)>W/2+1.5*d){if(tp.vis!==false){tp.el.style.visibility='hidden';tp.vis=false}continue}
        if(tp.vis!==true){tp.el.style.visibility='';tp.vis=true}
        tp.lift+=(tp.liftT-tp.lift)*(reduce?1:1-Math.exp(-12*dt));
        var o=sstep(Math.max(0,1-Math.abs(r)));
        tp.el.style.transform='translate3d('+x.toFixed(2)+'px,'+(-o*.025*H-tp.lift*.05*H).toFixed(2)+'px,'+(o*.2*H).toFixed(2)+'px) rotateZ('+(-4*o).toFixed(3)+'deg) rotateX('+(tiltX*o).toFixed(3)+'deg) rotateY('+(-90*o+tiltY*o).toFixed(3)+'deg)';
        tp.el.style.zIndex=Math.round(100-Math.abs(r)*4);
        tp.sp.style.setProperty('--shade',(o*.6).toFixed(3));tp.cv.style.setProperty('--shade',((1-o)*.8).toFixed(3));
        tp.r=r;
      }
      var pr=reduce?(Math.abs(T-s)<.01?1:0):sstep(clamp(1-Math.abs(T-s)*3,0,1));
      ring.style.transform='translate(-50%,-50%) scale('+(isOpen?0:pr).toFixed(3)+')';
      ring.style.left=(W/2+.5*d*.92)+'px';ring.style.top=(stageWrap.clientHeight/2+.38*H)+'px';
      // cursor
      if(cur){cxs+=(mx-cxs)*(reduce?1:1-Math.exp(-16*dt));cys+=(my-cys)*(reduce?1:1-Math.exp(-16*dt));
        cur.style.transform='translate3d('+cxs+'px,'+cys+'px,0)';
        cur.classList.toggle('open',onCover);cur.classList.toggle('spine',!onCover&&hoverTape>=0);}
    }
    requestAnimationFrame(frame);
  }

  /* ---------- custom cursor (only over the shelf) ---------- */
  var cur=null,cxs=0,cys=0,hoverTape=-1;
  if(fine&&!reduce){
    cur=document.createElement('div');cur.className='sh-cursor';cur.setAttribute('aria-hidden','true');
    cur.innerHTML='<i class="sh-ring"></i><i class="sh-dot"></i><b class="sh-open">'+esc(t('VIEW'))+'</b>';document.body.appendChild(cur);
  }
  stageWrap.addEventListener('pointerenter',function(e){hovering=true;if(cur){cxs=e.clientX;cys=e.clientY;cur.classList.add('on');root.classList.add('sh-nocursor')}});
  stageWrap.addEventListener('pointerleave',function(){hovering=false;hoverTape=-1;tapes.forEach(function(tp){tp.liftT=0});if(cur){cur.classList.remove('on','open','spine');root.classList.remove('sh-nocursor')}});
  window.addEventListener('pointermove',function(e){mx=e.clientX;my=e.clientY;
    if(dragging||(downX!==null&&e.buttons===1&&down)){var dx=e.clientX-downX;if(!dragging&&Math.abs(dx)>5){dragging=true;moved=true}if(dragging){T=T0-dx/(ws+gap)}}
  },{passive:true});
  stage.addEventListener('pointerover',function(e){var el=e.target.closest('.sh-tape');if(!el)return;var tp=tapes[+el.dataset.v];
    tapes.forEach(function(o){o.liftT=0});if(Math.abs(tp.r)>.5){tp.liftT=1;hoverTape=tp.v}else hoverTape=-1});

  /* ---------- input ---------- */
  var down=false;
  stageWrap.addEventListener('pointerdown',function(e){if(e.button!==0)return;down=true;downX=e.clientX;T0=T;moved=false});
  window.addEventListener('pointerup',function(){if(dragging){T=Math.round(T)}dragging=false;down=false});
  stageWrap.addEventListener('click',function(e){
    if(moved){moved=false;return}
    var el=e.target.closest('.sh-tape');
    if(!el){if(onCover)open();return}
    var tp=tapes[+el.dataset.v];
    if(Math.abs(tp.r)<.5)open();else T=Math.round(T+tp.r);
  });
  root.querySelector('.sh-prev').addEventListener('click',function(){T=Math.round(T)-1});
  root.querySelector('.sh-next').addEventListener('click',function(){T=Math.round(T)+1});
  ring.addEventListener('click',function(e){e.stopPropagation();open()});
  stageWrap.addEventListener('keydown',function(e){
    if(e.key==='ArrowLeft'){T=Math.round(T)-1;e.preventDefault()}
    else if(e.key==='ArrowRight'){T=Math.round(T)+1;e.preventDefault()}
    else if(e.key==='Enter'||e.key===' '){open();e.preventDefault()}
  });
  var wt;stageWrap.addEventListener('wheel',function(e){
    if(isOpen||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return; // vertical wheel keeps scrolling the page
    e.preventDefault();T+=e.deltaX/(ws+gap)*.5;clearTimeout(wt);wt=setTimeout(function(){T=Math.round(T)},160);
  },{passive:false});
  if('IntersectionObserver' in window)new IntersectionObserver(function(es){visible=es[0].isIntersecting},{rootMargin:'100px'}).observe(root);else visible=true;

  /* ---------- detail sheet ---------- */
  var dlg=document.getElementById('sh-detail'),body=dlg.querySelector('.shd-body'),closeBtn=dlg.querySelector('.shd-close'),lastFocus=null,inkRaf=0,sheetAnim=null;
  function curCoverRect(){
    var best=null;tapes.forEach(function(tp){if(tp.vis&&Math.abs(tp.r)<.5)best=tp});
    return best?best.cv.getBoundingClientRect():{left:innerWidth/2-50,top:innerHeight/2-80,right:innerWidth/2+50,bottom:innerHeight/2+80};
  }
  function inset(r){return 'inset('+Math.max(0,r.top)+'px '+Math.max(0,innerWidth-r.right)+'px '+Math.max(0,innerHeight-r.bottom)+'px '+Math.max(0,r.left)+'px round 12px)'}
  function render(){
    var a=apps[active],shots=a.shots.slice(0,3),n=shots.length,vh=1044;
    if(n){var im=null;tapes.forEach(function(tp){if(!im&&tp.v%N===active){var q=tp.cv.querySelector('img');if(q&&q.naturalWidth)im=q}});if(im)vh=Math.round(480*im.naturalHeight/im.naturalWidth)}
    var vw=n?n*480+(n-1)*40:480;
    var art=n?shots.map(function(src,i){return '<image href="'+esc(src)+'" x="'+(i*520)+'" y="0" width="480" height="'+vh+'" preserveAspectRatio="xMidYMid slice" clip-path="url(#shd-r)"/>'}).join(''):
      '<rect x="0" y="0" width="480" height="'+vh+'" rx="40" fill="'+esc(a.color)+'"/>'+(a.icon?'<image href="'+esc(a.icon)+'" x="120" y="380" width="240" height="240"/>':'<text x="240" y="580" text-anchor="middle" font-size="200" font-weight="800" fill="#fff">'+esc(a.letter)+'</text>');
    var blobs=[[.32,.32,0],[.72,.58,120],[.5,.12,220],[.18,.76,300],[.85,.24,360],[.55,.86,420],[.46,.46,180],[.95,.7,260],[.05,.2,340]];
    var mask=blobs.map(function(b){return '<circle cx="'+(b[0]*vw)+'" cy="'+(b[1]*vh)+'" r="0" data-d="'+b[2]+'"/>'}).join('');
    var L=[];
    L.push('<span class="shd-cat">'+esc(t(a.cat))+'</span>');
    L.push('<h3 class="shd-title">'+esc(t(a.name))+'</h3>');
    L.push('<p class="shd-desc">'+esc(t(a.desc))+'</p>');
    a.bullets.forEach(function(b){L.push('<p class="shd-li">'+esc(t(b))+'</p>')});
    if(a.tags.length)L.push('<div class="shd-tags">'+a.tags.map(function(x){return '<i>'+esc(t(x))+'</i>'}).join('')+'</div>');
    if(a.stores)L.push('<div class="stores">'+a.stores+'</div>');
    if(a.soon)L.push('<span class="soon">'+esc(t(a.soon))+'</span>');
    if(a.more)L.push('<p class="more-links">'+a.more+'</p>');
    body.innerHTML='<div class="shd-text">'+L.map(function(h){return '<div class="shd-m"><div class="shd-r">'+h+'</div></div>'}).join('')+'</div>'+
      '<div class="shd-art" style="--ar:'+vw+'/'+vh+'"><svg viewBox="0 0 '+vw+' '+vh+'" aria-hidden="true"><defs>'+
      '<clipPath id="shd-r" clipPathUnits="objectBoundingBox"><rect width="1" height="1" rx=".06" ry=".028"/></clipPath>'+
      '<filter id="shd-ink" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="120" xChannelSelector="R" yChannelSelector="G"/></filter>'+
      '<mask id="shd-mask" maskUnits="userSpaceOnUse" x="-200" y="-200" width="'+(vw+400)+'" height="'+(vh+400)+'"><g filter="url(#shd-ink)" fill="#fff">'+mask+'</g></mask></defs>'+
      '<g mask="url(#shd-mask)">'+art+'</g></svg></div>';
  }
  function open(){
    if(isOpen)return;T=Math.round(T);isOpen=true;lastFocus=document.activeElement;render();
    var r=curCoverRect(),cxr=(r.left+r.right)/2,cyr=(r.top+r.bottom)/2;
    dlg.hidden=false;document.documentElement.classList.add('shd-lock');
    dlg.style.transformOrigin=cxr+'px '+cyr+'px';
    if(sheetAnim)sheetAnim.cancel();
    var D=reduce?1:1050;
    if(dlg.animate)sheetAnim=dlg.animate([{clipPath:inset(r),transform:'rotate(-4deg)'},{clipPath:'inset(0px 0px 0px 0px round 0px)',transform:'none'}],{duration:D,easing:'cubic-bezier(.76,0,.18,1)',fill:'both'});
    [].forEach.call(body.querySelectorAll('.shd-r'),function(el,i){
      if(el.animate)el.animate([{transform:'translateY(110%)'},{transform:'none'}],{duration:reduce?1:900,delay:reduce?0:620+i*75,easing:'cubic-bezier(.2,.8,.2,1)',fill:'both'});
    });
    var circles=[].slice.call(body.querySelectorAll('mask circle')),t0=performance.now()+(reduce?-5000:520);
    var RMAX=Math.max(720,body.querySelector('svg').viewBox.baseVal.width*.55);
    cancelAnimationFrame(inkRaf);
    (function ink(now){var done=true;circles.forEach(function(c){var p=clamp((now-t0-(+c.dataset.d))/1250,0,1);if(p<1)done=false;c.setAttribute('r',(RMAX*(1-Math.pow(1-p,3))).toFixed(1))});if(!done)inkRaf=requestAnimationFrame(ink)})(performance.now());
    setTimeout(function(){closeBtn.focus({preventScroll:true})},reduce?0:400);
    if(cur)cur.classList.remove('on','open','spine');
  }
  function close(){
    if(!isOpen)return;var r=curCoverRect();
    var D=reduce?1:850;
    var fin=function(){dlg.hidden=true;document.documentElement.classList.remove('shd-lock');isOpen=false;if(sheetAnim){sheetAnim.cancel();sheetAnim=null}cancelAnimationFrame(inkRaf);if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true})};
    if(!dlg.animate){fin();return}
    if(sheetAnim)sheetAnim.cancel();
    sheetAnim=dlg.animate([{clipPath:'inset(0px 0px 0px 0px round 0px)',transform:'none'},{clipPath:inset(r),transform:'rotate(-4deg)'}],{duration:D,easing:'cubic-bezier(.76,0,.18,1)',fill:'both'});
    sheetAnim.onfinish=fin;
  }
  closeBtn.addEventListener('click',close);
  document.addEventListener('keydown',function(e){if(isOpen&&e.key==='Escape')close();
    if(isOpen&&e.key==='Tab'){var f=[].slice.call(dlg.querySelectorAll('a,button'));if(!f.length)return;var a0=f[0],z=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a0){z.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===z){a0.focus();e.preventDefault()}}});

  /* language switch: re-render captions/detail in the new language */
  var lb=document.getElementById('lang');
  if(lb)lb.addEventListener('click',function(){setTimeout(function(){refreshCaption();if(cur)cur.querySelector('.sh-open').textContent=t('VIEW');if(isOpen){render();
    [].forEach.call(body.querySelectorAll('mask circle'),function(c){c.setAttribute('r',2000)})}},0)});

  setActive(Math.round(s),1);
  document.addEventListener('DOMContentLoaded',function(){setTimeout(refreshCaption,0)});
  requestAnimationFrame(frame);
})();
