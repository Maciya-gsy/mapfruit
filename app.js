'use strict';
const D=window.FRUIT_DATA, $=s=>document.querySelector(s);
const world=$('#world'), main=$('main'), stats=$('#stats'), options=$('#options'), actions=$('#actions'), dialog=$('dialog'), content=$('#content');
const rad=Math.PI/180;
// Albers equal-area projection. Both province rings and city anchors use this function.
function project([lon,lat]){
 const n=.6, theta=n*(lon-105)*rad, rho=Math.sqrt(1.25-2*n*Math.sin(lat*rad))/n;
 return [500+1100*rho*Math.sin(theta),1100*rho*Math.cos(theta)-650];
}
const rings=D.mapGeometry.flatMap(g=>g.type==='Polygon'?[g.coordinates]:g.coordinates).flat();

const path=rings.map(r=>'M'+r.map(pt=>project(pt).map(v=>v.toFixed(2)).join(',')).join('L')+'Z').join('');

// Tonal ramps recolour the mountains by ink density, keeping bright mist and dark ridges.
const palettes=[
 ['#fff0c9','254765 38678d 5987aa 7ba6b9 96b9b7 b6cdbd d3decf eeead9 fffaf0'],
 ['#f9e5eb','463850 704769 945775 b4778b d896aa e9b8c4 f4d2d6 fceae7 fffbfa'],
 ['#e0f1e8','163a41 235551 36756c 4a8d80 6aa894 91c2a8 b7dac4 daeee0 f9fffb'],
 ['#fcf0d0','563c43 83503b 9f643e b97a44 d99950 eabd70 f2d796 fbecc6 fffdf3'],
 ['#e8eef6','283752 405778 587491 7590ac 9cacc5 c2d1e2 dfe8f3 f4f8ff ffffff']
];
function ink([,ramp],i){
 const stops=ramp.split(' ');
 const channels=['R','G','B'].map((c,j)=>'<feFunc'+c+' type="table" tableValues="'+stops.map(x=>parseInt(x.slice(j*2,j*2+2),16)/255).join(' ')+'"/>').join('');
 return `<filter id="ink${i}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
 <feColorMatrix type="saturate" values="0"/><feComponentTransfer>${channels}</feComponentTransfer>
 <feComposite in2="SourceGraphic" operator="arithmetic" k2="${i===4?.94:.78}" k3="${i===4?.06:.22}"/></filter>`;
}
world.innerHTML=`<svg viewBox="50 280 820 840" preserveAspectRatio="none" aria-hidden="true">
<defs>${palettes.map(ink).join("")}<path id="land" d="${path}"/><clipPath id="cut"><use href="#land"/></clipPath>
<clipPath id="north"><rect x="45" y="270" width="845" height="842"/></clipPath>
<filter id="mist"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation=".65"/></filter></defs>
<g clip-path="url(#north)"><use href="#land" fill="#948559" stroke="#aca176" stroke-width="5" opacity=".34" filter="url(#mist)"/>
<use href="#land" fill="#e2ebdc" stroke="#fff5cd" stroke-width="3"/>
<g clip-path="url(#cut)">${palettes.map((_,i)=>`<image class="wash" filter="url(#ink${i})" href="landscape.png" x="48" y="280" width="830" height="850" preserveAspectRatio="none"/>`).join('')}</g>
<use href="#land" fill="none" stroke="#735938" opacity=".13" stroke-width="1.2" filter="url(#soft)"/></g>
<svg x="751" y="942" width="103" height="158" viewBox="500 938 260 420" style="overflow:hidden"><rect x="501" y="940" width="257" height="415" fill="#faf8ff" fill-opacity=".55" stroke="#bfae95" stroke-width="3"/><use href="#land" fill="#8fa99a" stroke="#738d7e" stroke-width="2"/></svg></svg>`;
const washes=[...world.querySelectorAll('.wash')];
const haze=palettes.map((_,i)=>{
 const layer=document.createElement('div');
 layer.className='haze';
 if(!i)layer.style.filter='url(#ink0)';
 else layer.style.filter='saturate(.4)';
 document.body.prepend(layer);return layer;
});
const skies=['spring','summer','autumn','winter'].map(name=>{
 const sky=document.createElement('div');
 sky.className='sky sky-'+name;
 sky.setAttribute('aria-hidden','true');
 document.body.prepend(sky);
 return sky;
});
// The overlay stays in screen coordinates when the map pans or zooms.
// Small independent sprites avoid repainting a full-screen transparent canvas.
const weather=(()=>{
 const layer=document.createElement('div');
 layer.className='weather';
 layer.setAttribute('aria-hidden','true');
 main.insertBefore(layer,$('#tools'));
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const paths=['','M12 21 C9 18 0 5 9 3 Q11 3 12 6 Q15 1 18 5 C22 10 16 18 12 21',
  'M12 22 Q1 14 13 1 Q22 13 12 22',
  'M12 20 L5 21 6 18 1 13 5 13 4 8 9 11 8 5 10 6 12 0 15 6 17 5 16 11 21 8 20 13 23 13 18 18 19 21 Z'];
 const colors=[null,['#ffdae0','#ce6080'],['#def19c','#65a153'],['#ffdb80','#b9603d']];
 function texture(k){
  if(k===4)return 'radial-gradient(circle,#fff 20%,#ffffff99 50%,transparent 70%)';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 26"><linearGradient id="paint" x2="1" y2="1"><stop stop-color="${colors[k][0]}"/><stop offset="1" stop-color="${colors[k][1]}"/></linearGradient><path fill="url(#paint)" d="${paths[k]}"/><path stroke="${k===1?'#fff8':'#70513180'}" fill="none" stroke-width=".8" d="M12 ${k===1?20:25} Q11 15 13 6 ${k===3?'M6 14L12 19L18 14':''}"/></svg>`;
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
 }
 let kind=0;
 function rebuild(){
  layer.replaceChildren();
  if(!kind||motion.matches||document.hidden)return;
  const height=layer.clientHeight;
  const count=Math.max(12,Math.min(31,Math.round(height*layer.clientWidth/24000)))*(kind===4?2:1);
  const fill=texture(kind);
  for(let i=0;i<count;i++){
   const leaf=document.createElement('span'),depth=.48+.52*Math.random();
   const size=(kind===4?8:25)*depth,amplitude=(kind===4?10:28)*depth;
   leaf.style.cssText='position:absolute;top:0;left:'+Math.random()*98+'%;width:'+size+'px;height:'+size+'px;background:'+fill+' center/contain no-repeat';
   layer.append(leaf);
   const phase=Math.random()*6.28,speed=depth*(32+36*Math.random());
   const duration=1000*(height+size)/speed;
   const frames=Array.from({length:33},(_,j)=>{
    const t=j/32,angle=phase+t*duration*.0013;
    return {transform:'translate3d('+amplitude*Math.sin(angle)+'px,'+((height+size)*t-size)+'px,0) rotate('+(angle*.6+Math.sin(angle))+'rad) scaleX('+(kind===4?1:.7+.3*Math.cos(angle))+')',opacity:depth*Math.min(1,t*9,(1-t)*9)};
   });
   leaf.animate(frames,{duration,iterations:Infinity,delay:-duration*(i+Math.random())/count});
  }
 }
 let resize;
 new ResizeObserver(()=>{clearTimeout(resize);resize=setTimeout(rebuild,160)}).observe(layer);
 motion.addEventListener('change',rebuild);
 document.addEventListener('visibilitychange',rebuild);
 return next=>{if(next!==kind){kind=next;rebuild()}};
})();

function landscape(i){
 weather(i);
 skies.forEach((sky,n)=>sky.style.opacity=+(n+1===i));
 document.body.classList.toggle('atlas',i===0);
 document.body.style.setProperty('--tone',palettes[i][0]);
 haze.forEach((layer,n)=>layer.style.opacity=i===n?(i?.21:.29):0);
 washes.forEach((el,n)=>el.style.opacity=+(i===n));
}
const points=D.fruits.map(f=>({f,xy:project([f.lng,f.lat])}));
const fallback='placeholder.svg';
function img(src,alt){
 const el=new Image();el.draggable=false;el.alt=alt;el.onerror=()=>{el.onerror=null;el.src=fallback;el.alt='图片待补充'};el.src=src||fallback;return el;
}
function art(f){return img(f.missingImages?.includes('watercolor')?fallback:f.watercolor,f.fruit)}
function btn(parent,text,fn,on=false){
 const b=document.createElement('button');b.textContent=text;b.onclick=fn;b.classList.toggle('active',on);parent.append(b);return b;
}
let mode=0,month=0,cumulative=false,all=false,season=0,category='',timer,yearTimer,seen=new Set();
let scale=1,dx=0,dy=0,w,h;
function position(){
 const limitX=Math.max(0,(w-main.clientWidth)/2+60),limitY=Math.max(0,(h-main.clientHeight)/2+60);
 dx=Math.min(limitX,Math.max(-limitX,dx));dy=Math.min(limitY,Math.max(-limitY,dy));
 world.style.transform='translate('+((main.clientWidth-w)/2+dx)+'px,'+((main.clientHeight-h)/2+dy)+'px)';
}
function render(){
 renderedWidth=main.clientWidth;renderedHeight=main.clientHeight;
 const base=Math.min(main.clientWidth*1.078,main.clientHeight*1.275);
 w=base*scale;h=w/1.26;world.style.width=w+'px';world.style.height=h+'px';position();
 const preview=!mode&&!month&&!all;
 const visible=points.filter(({f})=>mode===1?f.season===D.seasonSummary[season].season:mode===2?f.category===category:all||preview||f.months.some(m=>cumulative?m<=month:m===month));
 const label=mode===1?D.seasonSummary[season].season+'季':mode===2?category||'请选择品类':yearTimer?'全年总览 · '+D.monthOptions[month-1]:all?'全年总览':preview?'产区预览':(cumulative?'累计至':'')+D.monthOptions[month-1].slice(0,-2);
 stats.textContent=preview?label+'　·　'+points.length+' 条记录':label+'　·　已结果 '+visible.length+' / '+points.length;
 if(!mode&&all)stats.textContent='全年总览 · '+points.length+' 条（含待核）';
 const fullSize=Math.min(59,Math.max(29,base/22)*Math.pow(scale,.30));
 const size=preview?Math.max(17,fullSize*.58):fullSize;
 // Store projected anchors separately so collision resolution never modifies geography.
 const layout=visible.map(({f,xy})=>{
  const ax=(xy[0]-50)*w/820,ay=(xy[1]-280)*h/840;
  return {f,ax,ay,x:ax,y:ay};
 });
 const gap=Math.min(size*(preview?.95:.76),w*.041);
 {
  const edge=Math.max(0,(w-main.clientWidth*scale)/2)+size*.43;
  for(let pass=0;pass<55;pass++){
   for(let i=0;i<layout.length;i++){
    const a=layout[i];
    if(pass<38){a.x+=(a.ax-a.x)*.07;a.y+=(a.ay-a.y)*.07}
    for(let j=0;j<i;j++){
     const b=layout[j];
     let x=a.x-b.x,y=a.y-b.y;
     if(Math.abs(x)>=gap||Math.abs(y)>=gap)continue;
     if(!x&&!y){x=Math.cos(i*2.4);y=Math.sin(i*2.4)}
     const dist=Math.hypot(x,y);
     if(dist>=gap)continue;
     const push=(gap-dist)*.5/dist;
     a.x+=x*push;a.y+=y*push;b.x-=x*push;b.y-=y*push;
    }
    a.x=Math.max(edge,Math.min(w-edge,a.x));
    a.y=Math.max(size*.53,Math.min(h-size*.53,a.y));
   }
  }
 }
 const old=new Map([...world.querySelectorAll('.pin:not(.leaving)')].map(b=>[b.dataset.key,b]));
 for(const {f,ax,ay,x,y} of layout){
  const key=(preview?'e':'f')+f.id;
  let b=old.get(key);
  if(!b){
   b=btn(world,'',null);b.className='pin';b.dataset.key=key;
   const icon=img(f.marker||f.watercolor,f.fruit);
   icon.decoding='async';
   if(f.marker)icon.onerror=()=>{icon.onerror=()=>{icon.onerror=null;icon.src=fallback};icon.src=f.watercolor};
   b.append(document.createElement('i'),icon);
   b.setAttribute('aria-label',f.city+' · '+f.fruit);
   b.onclick=()=>{
    const same=visible.filter(v=>v.f.province===f.province&&v.f.city===f.city).map(v=>v.f);
    if(preview&&same.length>1)list(same);else detail(f);
   };
  }
  old.delete(key);
  b.style.left=x+'px';b.style.top=y+'px';
  const hit=preview?Math.max(16,size):Math.max(16,Math.min(size,gap*1.23));
  b.style.width=b.style.height=hit+'px';
  {
   const diameter=visible.length>90?Math.min(size,gap*1.34):size;
   b.lastChild.style.width=b.lastChild.style.height=diameter+'px';
   b.lastChild.style.left=b.lastChild.style.bottom=(hit-diameter)/2+'px';
  }
  {
   const len=Math.hypot(ax-x,ay-y);
   const stem=b.firstChild;
   stem.style.width=len+'px';
   stem.style.transform='rotate('+Math.atan2(ay-y,ax-x)+'rad)';
   stem.style.visibility=len>size*.32?'visible':'hidden';
   b.lastChild.style.transformOrigin=(parseFloat(b.lastChild.style.width)/2+ax-x)+'px '+(parseFloat(b.lastChild.style.height)/2+ay-y)+'px';
  }
 }
 old.forEach(b=>{
  if(!b.isConnected){b.remove();return}
  b.classList.add('leaving');b.disabled=true;
  b.animate([{opacity:1},{opacity:0}],{duration:360,fill:'forwards'}).finished.then(()=>b.remove());
 });
}
function panel(title){
 $('h2').textContent=title;content.replaceChildren();if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function list(rows){
 panel(rows.every(f=>f.monthUncertain)?'成熟期待核对':new Set(rows.map(r=>r.city)).size===1?rows[0].city:'附近产区 · '+rows.length);
 for(const f of rows){let b=btn(content,'',()=>detail(f));b.className='item';b.append(art(f),document.createTextNode(f.city+' · '+f.fruit+'　'+f.variety))}
}
function line(title,value){
 const p=document.createElement('p'),s=document.createElement('strong');s.textContent=title+'　';p.append(s,document.createTextNode(value));content.append(p);
}

function node(parent,tag,cls,text){
 const el=document.createElement(tag);el.className=cls;if(text!=null)el.textContent=text;
 parent.append(el);return el;
}
function gallery(f){
 const stage=node(content,'div','stage'),track=node(stage,'div','track');
 const images=[art(f),...[...new Set([f.photo,...(f.photos||[])])].filter(Boolean).map(src=>img(src,'鲜果实拍'))];
 images.forEach(el=>{el.draggable=false;track.append(el)});
 const tag=node(stage,'span','sourceTag','AI 生成');
 const row=node(content,'div','pager');
 let i=0,start=null;
 const prev=btn(row,'‹',()=>move(i-1)),caption=node(row,'span','caption'),next=btn(row,'›',()=>move(i+1));
 prev.ariaLabel='上一张';next.ariaLabel='下一张';
 function move(n){
  i=Math.max(0,Math.min(images.length-1,n));
  track.style.transition='transform .38s ease';track.style.transform='translateX('+(-100*i)+'%)';
  tag.hidden=i!==0||f.watercolorSource!=='AI';prev.disabled=i===0;next.disabled=i===images.length-1;
  caption.textContent=(i?images[i].alt:f.missingImages?.includes('watercolor')?'水彩图待补 · 左滑看鲜果实拍':'水彩图 · 左滑看鲜果实拍')+'　'+(i+1)+' / '+images.length;
 }
 stage.onpointerdown=e=>{if(!e.isPrimary)return;start=e.clientX;if(e.isTrusted)stage.setPointerCapture(e.pointerId);track.style.transition='none'};
 stage.onpointermove=e=>{if(start===null||!e.isPrimary)return;
  const delta=e.clientX-start;
  track.style.transform='translateX(calc('+(-100*i)+'% + '+delta+'px))';
 };
 stage.onpointerup=e=>{if(start===null||!e.isPrimary)return;const d=start-e.clientX;start=null;move(i+(Math.abs(d)>34?Math.sign(d):0))};
 stage.onpointercancel=()=>{start=null;move(i)};
 stage.tabIndex=0;stage.onkeydown=e=>{if(e.key==='ArrowRight')move(i+1);if(e.key==='ArrowLeft')move(i-1)};
 move(0);
}
function comparison(f){
 const pool=new Map();
 for(const r of [f,...D.fruits.filter(r=>r.category===f.category)])
  for(const v of r.compare?.varieties||[])pool.set(v.name,v);
 const variants=[...pool.values()];
 if(variants.length<2)return;
 node(content,'h3','','同源异果 · 品种对照');
 const primary=f.compare?.primary;
 if(!primary)node(content,'p','note','原表未收录这个品种的辨析，以下可任选同类品种对照。');
 const box=node(content,'section','compare'),heads=node(box,'div','pair');
 const selects=[0,1].map((i)=>{
  const s=node(heads,'select','');s.ariaLabel=i?'右侧品种':'左侧品种';
  variants.forEach(v=>s.add(new Option(v.name,v.name)));
  s.selectedIndex=i;return s;
 });
 if(primary&&pool.has(primary))selects[0].value=primary;
 const body=node(box,'div','');
 function paint(changed){
  const other=selects[1-changed];
  if(other.value===selects[changed].value)other.selectedIndex=variants.findIndex(v=>v.name!==selects[changed].value);
  body.replaceChildren();
  for(const [key,title] of [['memory','一句话记忆'],['feature','怎么认'],['texture','果肉口感'],['origin','代表产区'],['monthText','原辨析表时令（仅供参考）']]){
   node(body,'h4','',title);const pair=node(body,'div','pair '+key);
   selects.forEach(s=>node(pair,'div','',pool.get(s.value)?.[key]||'暂无记录'));
  }
 }
 selects.forEach((s,i)=>s.onchange=()=>paint(i));paint(0);
}
function cite(label,ref){
 if(!ref)return;
 const el=node(content,'p','reference',label+' · ');
 if(!ref[1]){el.append(ref[0]);return}
 const link=node(el,'a','',ref[0]);link.href=ref[1];link.target='_blank';link.rel='noopener noreferrer';
}
function detail(f){
 panel(f.fruit+' · '+f.city);
 gallery(f);
 line('代表品种',f.variety);line('产区',f.province+' · '+f.city);line('成熟期',f.months.length?f.monthText:'—');
 cite('定位依据',f.coordSource);
 
 if(mode===2)comparison(f);
 node(content,'h3','','风土与文化');
 for(const [title,k] of Object.entries({'土壤类型':'soil','昼夜温差':'tempDiff','光照与气候':'light','为什么这里产的好吃':'geoWhy','文化印记':'culture'}))line(title,f[k]);
 line('坐标',f.lng+'°E · '+f.lat+'°N （'+f.precision+'）');
}
$('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
function stopYear(){clearInterval(yearTimer);yearTimer=null}
function stop(){clearInterval(timer);timer=null;stopYear()}
function playYear(){
 stop();month=0;all=false;cumulative=true;seen.clear();
 world.querySelectorAll('.pin,.leaving').forEach(b=>b.remove());
 function advance(){
  if(dialog.open)return;
  seen.add(++month);
  if(month===12)all=true;
  controls();
  if(all){clearInterval(yearTimer);yearTimer=null;stats.textContent='全年总览 · '+points.length+' 条（含待核）'}
 }
 yearTimer=setInterval(advance,860);advance();
}
function controls(){
 options.replaceChildren();actions.replaceChildren();
 landscape(mode===1?season+1:0);
 [...$('nav').children].forEach((b,i)=>{b.classList.toggle('active',i===mode);b.onclick=()=>{stop();mode=i;controls()}});
 if(mode===0){
  D.monthOptions.forEach((name,i)=>{
   const m=i+1;
   const b=btn(options,name,()=>{stopYear();cumulative=false;month=m;all=false;seen.add(m);controls()},m===month);
   if(seen.has(m))b.classList.add('done');
  });
  btn(actions,'全年总览',playYear,!!yearTimer||all);
  btn(actions,'下一月结果',()=>{stopYear();month=month%12+1;all=false;cumulative=true;if(month===1)seen.clear();for(let k=1;k<=month;k++)seen.add(k);controls()});
  btn(actions,'清空重来',()=>{stopYear();month=0;cumulative=all=false;seen.clear();options.scrollLeft=0;controls()});
  const uncertain=D.fruits.filter(f=>f.monthUncertain);
  if(uncertain.length)btn(actions,'待核 '+uncertain.length,()=>list(uncertain));
 }else if(mode===1){
  D.seasonSummary.forEach((s,i)=>btn(options,s.season,()=>{stop();season=i;controls()},season===i));
  btn(actions,timer?'暂停流转':'自动流转',()=>{if(timer)stop();else{season=0;timer=setInterval(()=>{if(dialog.open)return;season=(season+1)%4;controls()},5000)}controls()});
 }else (D.comparisonCategories||D.categorySummary.slice(0,5).map(s=>s.category)).forEach(c=>btn(options,c,()=>{category=c;controls()},category===c));
 const chosen=options.querySelector('.active');if(chosen)options.scrollLeft=chosen.offsetLeft-options.clientWidth/2+chosen.offsetWidth/2;
 render();
}
function zoom(next,x=0,y=0){
 next=Math.max(1,Math.min(10,next));dx=x-(x-dx)*next/scale;dy=y-(y-dy)*next/scale;scale=next;
 if(scale===1)dx=dy=0;render();
}
const tools=$('#tools').children;
tools[0].onclick=()=>zoom(scale*1.45);tools[1].onclick=()=>zoom(scale/1.45);tools[2].onclick=()=>zoom(1);
main.onwheel=e=>{e.preventDefault();zoom(scale*Math.exp(-e.deltaY*.0015),e.clientX-main.clientWidth/2,e.clientY-main.getBoundingClientRect().top-main.clientHeight/2)};
const touch=new Map();let dragged=false;
function distance(){const [a,b]=touch.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
main.onpointerdown=e=>{if(e.target.closest('#tools'))return;if(!touch.size)dragged=false;touch.set(e.pointerId,e);(e.target.closest('.pin')||main).setPointerCapture(e.pointerId)};
main.onpointermove=e=>{
 const prev=touch.get(e.pointerId);if(!prev)return;
 const x=e.clientX-prev.clientX,y=e.clientY-prev.clientY;
 if(!dragged&&Math.hypot(x,y)<4)return;dragged=true;
 const dist=touch.size===2?distance():0;touch.set(e.pointerId,e);
 if(dist){zoom(scale*distance()/dist)}else{dx+=x;dy+=y;position()}
};
main.onpointerup=main.onpointercancel=e=>touch.delete(e.pointerId);
main.addEventListener('click',e=>{if(e.detail&&dragged&&!e.target.closest('#tools'))e.stopPropagation()},true);
const footer=$('footer');
function resizeMap(){
 main.style.bottom=(footer.offsetHeight+3)+'px';
}
new ResizeObserver(resizeMap).observe(footer);
// Resize only when the viewport dimensions actually change.
let renderedWidth=0,renderedHeight=0;
new ResizeObserver(()=>{
 if(main.clientWidth===renderedWidth&&main.clientHeight===renderedHeight)return;
 render();
}).observe(main);
controls();resizeMap();


