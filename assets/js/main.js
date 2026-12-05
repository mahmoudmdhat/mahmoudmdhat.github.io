(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // drop-in reveal
  var drops=document.querySelectorAll('.drop');
  if(!('IntersectionObserver' in window)||reduce){drops.forEach(function(d){d.classList.add('in')});}
  else{
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var i=[].indexOf.call(e.target.parentNode.children,e.target);e.target.style.animationDelay=Math.min(i,6)*70+'ms';e.target.classList.add('in');io.unobserve(e.target);}})},{threshold:.15});
    drops.forEach(function(d){io.observe(d)});
  }
  // gravity skills
  if(reduce||!window.Matter)return;
  var box=document.getElementById('gravity'),stat=document.getElementById('skills-static'),legend=document.getElementById('legend');
  var groups=[].slice.call(stat.querySelectorAll('.skill'));
  box.hidden=false;legend.hidden=false;stat.style.display='none';setTimeout(function(){window.__i18nApply&&window.__i18nApply()},0);
  var items=[];
  groups.forEach(function(g,gi){
    var name=g.querySelector('h4').textContent;
    legend.insertAdjacentHTML('beforeend','<span><i class="c'+gi+'"></i>'+name.replace(/&/g,'&amp;')+'</span>');
    g.querySelectorAll('.chip').forEach(function(c){
      var el=document.createElement('div');el.className='g c'+gi;el.textContent=c.textContent;box.appendChild(el);items.push(el);
    });
  });
  var M=Matter,engine=M.Engine.create({positionIterations:10,velocityIterations:8}),world=engine.world;engine.gravity.y=1;
  var W,H,walls=[],bodies=[],started=false;
  function build(){
    W=box.clientWidth;H=box.clientHeight;
    walls.forEach(function(w){M.Composite.remove(world,w)});
    var t=400;
    walls=[M.Bodies.rectangle(W/2,H+t/2,W*2,t,{isStatic:true}),M.Bodies.rectangle(-t/2,(H-4000)/2,t,H+4400,{isStatic:true}),M.Bodies.rectangle(W+t/2,(H-4000)/2,t,H+4400,{isStatic:true}),M.Bodies.rectangle(W/2,-4000,W*2,t,{isStatic:true})];
    M.Composite.add(world,walls);
  }
  function start(){
    if(started)return;started=true;build();
    items.forEach(function(el,i){
      var w=el.offsetWidth,h=el.offsetHeight;
      var b=M.Bodies.rectangle(w/2+10+Math.random()*Math.max(1,W-w-20),-60-i*30,w,h,{chamfer:{radius:h/2},restitution:.35,friction:.4,density:.002,angle:(Math.random()-.5)*.6});
      b.el=el;b.w=w;b.h=h;bodies.push(b);
    });
    M.Composite.add(world,bodies);
    var mouse=M.Mouse.create(box);
    mouse.element.removeEventListener('wheel',mouse.mousewheel);mouse.element.removeEventListener('mousewheel',mouse.mousewheel);mouse.element.removeEventListener('DOMMouseScroll',mouse.mousewheel);
    var mc=M.MouseConstraint.create(engine,{mouse:mouse,constraint:{stiffness:.2,render:{visible:false}}});
    M.Composite.add(world,mc);
    var last=performance.now();
    (function loop(now){
      var dt=Math.min(now-last,32);last=now;M.Engine.update(engine,dt);
      for(var i=0;i<bodies.length;i++){var b=bodies[i];b.el.style.transform='translate('+(b.position.x-b.w/2)+'px,'+(b.position.y-b.h/2)+'px) rotate('+b.angle+'rad)';}
      requestAnimationFrame(loop);
    })(last);
  }
  items.forEach(function(el){el.style.transform='translate(-999px,-999px)'});
  if('IntersectionObserver' in window){new IntersectionObserver(function(es,o){if(es[0].isIntersecting){start();o.disconnect();}},{threshold:.3}).observe(box);}else start();
  var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(started)build();},200)});
})();
