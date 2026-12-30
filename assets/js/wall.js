/* App wall: each app stands in a lit niche. Click one and the camera dollies in
   on it while the rest of the wall dims, and a side panel tells its story.
   Data comes from the project cards, which stay as the mobile / no-JS view. */
(function(){
  var wall=document.getElementById('wall');
  if(!wall||!wall.animate)return;
  var cards=[].slice.call(document.querySelectorAll('#projects .proj'));
  if(cards.length<3)return;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var desk=matchMedia('(min-width:900px)');
  function D(ms){return reduce?0:ms}
  var T=function(s){return window.__t?window.__t(s):s};
  function txt(el){return el?el.textContent.replace(/\s+/g,' ').trim():''}
  var apps=cards.map(function(c){
    var img=c.querySelector('.shot img');
    return {img:img.getAttribute('src'),w:+img.getAttribute('width'),h:+img.getAttribute('height'),
      tint:c.style.getPropertyValue('--tint')||'#1E2A44',role:txt(c.querySelector('.role')),name:txt(c.querySelector('h3')),
      desc:txt(c.querySelector('.pbody>p:not(.role):not(.stores)')),
      tags:[].map.call(c.querySelectorAll('.tags li'),txt),stores:c.querySelector('.stores').innerHTML};
  });
  var N=apps.length;
  var camera=wall.querySelector('.w-cam'),row=wall.querySelector('.w-row'),shade=wall.querySelector('.w-shade');
  var panel=wall.querySelector('.w-panel'),groups=[].slice.call(panel.querySelectorAll('.w-g'));
  var copy=wall.querySelector('.w-copy');
  var niches=apps.map(function(a,i){
    var b=document.createElement('button');b.type='button';b.className='w-niche';b.style.setProperty('--tint',a.tint);
    b.setAttribute('aria-label',a.name+', '+a.role);
    b.innerHTML='<span class="w-glow" aria-hidden="true"></span><img src="'+a.img+'" width="'+a.w+'" height="'+a.h+'" alt="" loading="lazy" decoding="async"><span class="w-label"><b></b><small></small></span>';
    b.querySelector('b').textContent=a.name;b.querySelector('small').textContent=String(i+1).padStart(2,'0')+' · '+a.role;
    b.addEventListener('click',function(){state==='wall'?open(i):(state==='detail'&&i!==cur&&step(i-cur))});
    row.appendChild(b);return b;
  });
  var state='wall',cur=-1,camT=null,camAnim=null;
  var IDENT='translate(0px,0px) scale(1)';

  function fade(el,to,ms,delay,extra){
    var from=getComputedStyle(el).opacity,kf=[{opacity:from},{opacity:to}];
    if(extra){kf[0].transform=extra[0];kf[1].transform=extra[1]}
    return el.animate(kf,{duration:D(ms),delay:D(delay||0),easing:'ease-out',fill:'forwards'}).finished;
  }
  function target(i){
    // layout boxes ignore transforms, so this works at rest and mid-zoom
    var n=niches[i],rx=0,ry=0,el=n;
    while(el&&el!==camera){rx+=el.offsetLeft;ry+=el.offsetTop;el=el.offsetParent}
    var rw=n.offsetWidth,rh=n.offsetHeight,W=wall.clientWidth,H=wall.clientHeight;
    var rtl=document.documentElement.dir==='rtl',S=Math.min(W*.3/rw,H*.86/rh),tx=W*(rtl?.3:.7)-(rx+rw/2)*S,ty=H*.5-(ry+rh/2)*S;
    return {S:S,tx:tx,ty:ty,str:'translate('+tx+'px,'+ty+'px) scale('+S+')'};
  }
  function moveCamera(from,to,ms,ease){
    if(camAnim)camAnim.cancel();
    camAnim=camera.animate([{transform:from},{transform:to}],{duration:D(ms),easing:ease,fill:'forwards'});
    return camAnim.finished.catch(function(){});
  }
  var DIM_IN=[{filter:'brightness(1) blur(0px)'},{filter:'brightness(.6) blur(4px)',offset:.4},{filter:'brightness(.32) blur(1.5px)'}];
  var DIM_OUT=[{filter:'brightness(.32) blur(1.5px)'},{filter:'brightness(.6) blur(3px)',offset:.5},{filter:'brightness(1) blur(0px)'}];
  var CLEAR=[{filter:'brightness(1) blur(0px)'}];
  function dim(i,kf,ms){niches.forEach(function(n,k){n.animate(k===i?CLEAR:kf,{duration:D(ms),easing:'ease-in-out',fill:'forwards'})})}
  function fill(i){
    var a=apps[i];
    panel.querySelector('.w-role').textContent=T(a.role);
    panel.querySelector('.w-name').textContent=T(a.name);
    panel.querySelector('.w-desc').textContent=T(a.desc);
    var tg=panel.querySelector('.w-tags');tg.innerHTML='';a.tags.forEach(function(x){var li=document.createElement('li');li.textContent=T(x);tg.appendChild(li)});
    var st=panel.querySelector('.w-stores');st.innerHTML=a.stores;
    [].forEach.call(st.querySelectorAll('a,span'),function(el){el.textContent=T(el.textContent.trim())});
    panel.querySelector('.w-count').textContent=String(i+1).padStart(2,'0')+' / '+String(N).padStart(2,'0');
  }
  function panelIn(){panel.classList.add('on');return Promise.all(groups.map(function(g,k){return fade(g,1,420,k*110,['translateY(10px)','translateY(0)'])}))}
  function panelOut(){return Promise.all(groups.map(function(g){return fade(g,0,200)})).then(function(){panel.classList.remove('on')})}

  function open(i){
    if(state!=='wall')return;state='busy';cur=i;wall.classList.add('zoomed');
    fill(i);fade(copy,0,300);fade(shade,1,1300,200);dim(i,DIM_IN,1400);
    niches.forEach(function(n,k){n.classList.toggle('lit',k===i)});
    camT=null;var t=target(i);
    moveCamera(IDENT,t.str,1400,'cubic-bezier(.55,0,.22,1)').then(function(){camT=t;return new Promise(function(r){setTimeout(r,D(80))})})
      .then(panelIn).then(function(){state='detail';panel.querySelector('.w-back').focus({preventScroll:true})});
  }
  function back(){
    if(state!=='detail')return;state='busy';
    panelOut().then(function(){
      fade(shade,0,900);dim(cur,DIM_OUT,1250);niches.forEach(function(n){n.classList.remove('lit')});
      return moveCamera(camT.str,IDENT,1250,'cubic-bezier(.5,0,.3,1)');
    }).then(function(){
      if(camAnim)camAnim.cancel();camT=null;wall.classList.remove('zoomed');
      var n=niches[cur];return fade(copy,1,300).then(function(){state='wall';n.focus({preventScroll:true});cur=-1});
    });
  }
  function step(dir){
    if(state!=='detail')return;state='busy';
    var next=((cur+dir)%N+N)%N;
    panelOut().then(function(){
      niches.forEach(function(n,k){n.classList.toggle('lit',k===next)});
      niches.forEach(function(n,k){n.animate(k===next?CLEAR:[{filter:'brightness(.32) blur(1.5px)'},{filter:'brightness(.5) blur(4px)',offset:.4},{filter:'brightness(.32) blur(1.5px)'}],{duration:D(1300),easing:'ease-in-out',fill:'forwards'})});
      cur=next;fill(next);var t=target(next);
      return moveCamera(camT.str,t.str,1300,'cubic-bezier(.55,0,.22,1)').then(function(){camT=t});
    }).then(panelIn).then(function(){state='detail'});
  }
  panel.querySelector('.w-back').addEventListener('click',back);
  panel.querySelector('.w-prev').addEventListener('click',function(){step(-1)});
  panel.querySelector('.w-next').addEventListener('click',function(){step(1)});
  document.addEventListener('keydown',function(e){
    if(state!=='detail')return;
    if(e.key==='Escape'){back();e.preventDefault()}
    else if(e.key==='ArrowRight'){step(document.documentElement.dir==='rtl'?-1:1);e.preventDefault()}
    else if(e.key==='ArrowLeft'){step(document.documentElement.dir==='rtl'?1:-1);e.preventDefault()}
  });
  function reset(){
    if(camAnim)camAnim.cancel();camT=null;state='wall';cur=-1;
    niches.forEach(function(n){n.getAnimations().forEach(function(a){a.cancel()});n.classList.remove('lit')});
    [shade,copy].concat(groups).forEach(function(el){el.getAnimations().forEach(function(a){a.cancel()})});
    panel.classList.remove('on');wall.classList.remove('zoomed');
  }
  function sync(){
    var on=desk.matches;document.documentElement.classList.toggle('wall-on',on);wall.hidden=!on;if(!on)reset();
  }
  (desk.addEventListener?desk.addEventListener('change',sync):desk.addListener(sync));
  var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(state==='detail'){if(camAnim)camAnim.cancel();camT=null;var t=target(cur);camT=t;camera.animate([{transform:t.str}],{duration:0,fill:'forwards'})}},150)});
  var lb=document.getElementById('lang');if(lb)lb.addEventListener('click',function(){setTimeout(function(){if(state==='detail'){fill(cur);if(camAnim)camAnim.cancel();camT=target(cur);camera.animate([{transform:camT.str}],{duration:0,fill:'forwards'})}},0)});
  sync();
})();
