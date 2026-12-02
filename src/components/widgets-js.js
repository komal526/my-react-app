/* v171: makes a cloned page's menus and widgets work without the original site's JavaScript:
   dropdowns + mega menus (hover AND click/tap), mobile menu buttons, accordions / FAQs, tabs.
   Plain ES5, no template expressions — it runs inside the page (preview, editor preview and the live site). */
export const WIDGETS_JS = `(function(){
var d=document,W=window;if(W.__lbWidgets)return;W.__lbWidgets=1;
function all(s,r){try{return Array.prototype.slice.call((r||d).querySelectorAll(s))}catch(e){return []}}
function shown(el){if(!el)return false;var s=W.getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&parseFloat(s.opacity)>0.05&&r.height>2&&r.width>2}
var OPEN=['lb-hov','open','show','is-open','is-active','active','w--open','opened','expanded','hover'];
/* 1. every :hover rule of the page also works with the class lb-hov (so click / tap opens exactly what hover opens) */
try{var css=[];function mirror(rules,pre,post){for(var i=0;i<rules.length&&css.length<3000;i++){var r=rules[i];
 if(r.selectorText&&r.selectorText.indexOf(':hover')>=0){var parts=r.selectorText.split(',').filter(function(p){return p.indexOf(':hover')>=0}).map(function(p){return p.split(':hover').join('.lb-hov')});if(parts.length)css.push(pre+parts.join(',')+'{'+r.style.cssText+'}'+post)}
 else if(r.cssRules&&r.media){mirror(r.cssRules,'@media '+r.media.mediaText+'{','}')}}}
 for(var i=0;i<d.styleSheets.length;i++){var rs=null;try{rs=d.styleSheets[i].cssRules}catch(e){}if(rs)mirror(rs,'','')}
 if(css.length){var st=d.createElement('style');st.id='lb-hov-css';st.textContent=css.join('');d.head.appendChild(st)}}catch(e){}
var fx=d.createElement('style');fx.textContent='.lb-force{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important;max-height:none!important;clip:auto!important;clip-path:none!important;height:auto!important}.lb-hov>.lb-ddp,.lb-ddp.lb-force{pointer-events:auto!important}';d.head.appendChild(fx);
function setOpen(item,trig,panel,on){
 [item,trig,panel].forEach(function(x){if(!x)return;OPEN.forEach(function(c){if(x===trig&&c==='active')return;x.classList.toggle(c,on)})});
 if(trig)trig.setAttribute('aria-expanded',on?'true':'false');
 if(panel){panel.classList.remove('lb-force');if(on){if(panel.hasAttribute('hidden')){panel.removeAttribute('hidden');panel.__lbHid=1}setTimeout(function(){if(item.__lbOn&&!shown(panel))panel.classList.add('lb-force')},40)}else if(panel.__lbHid){panel.setAttribute('hidden','')}}
 item.__lbOn=on}
/* 2. dropdowns and mega menus in the header / navigation */
var items=[];
all('header,nav,[role=navigation],[class*=navbar],[class*=nav-],[class*=menu],[class*=header]').slice(0,20).forEach(function(root){
 all('li,div',root).forEach(function(it){if(it.__lbdd||items.length>80)return;var trig=null,panel=null;
  for(var i=0;i<it.children.length;i++){var c=it.children[i];
   if(!trig&&/^(A|BUTTON|SPAN|P)$/.test(c.tagName)&&c.textContent.trim().length>0&&c.textContent.trim().length<40)trig=c;
   else if(trig&&!panel&&/^(UL|DIV|NAV|SECTION)$/.test(c.tagName)&&c.querySelector('a'))panel=c}
  if(!trig&&it.children[0]&&it.children[0].children[0]&&/^(A|BUTTON)$/.test(it.children[0].children[0].tagName)&&it.children[1]&&it.children[1].querySelector&&it.children[1].querySelector('a')){trig=it.children[0];panel=it.children[1]}
  if(trig&&panel&&!shown(panel)){it.__lbdd=1;it.setAttribute('data-lb-dd','');panel.classList.add('lb-ddp');items.push([it,trig,panel])}})});
function closeAll(except){items.forEach(function(x){if(x[0]!==except&&x[0].__lbOn&&!(except&&x[0].contains(except)))setOpen(x[0],x[1],x[2],false)})}
items.forEach(function(x){var it=x[0],trig=x[1],panel=x[2],t=0;
 it.addEventListener('mouseenter',function(){if(W.matchMedia&&W.matchMedia('(hover: none)').matches)return;clearTimeout(t);if(!it.__lbOn)it.__lbT=Date.now();closeAll(it);setOpen(it,trig,panel,true)});
 it.addEventListener('mouseleave',function(){if(W.matchMedia&&W.matchMedia('(hover: none)').matches)return;t=setTimeout(function(){setOpen(it,trig,panel,false)},260)});
 trig.addEventListener('click',function(e){var h=(trig.getAttribute('href')||'').trim();var dead=!h||h==='#'||h.indexOf('javascript:')===0||trig.tagName!=='A';
  var justHover=it.__lbOn&&Date.now()-(it.__lbT||0)<700;if(dead||!it.__lbOn){e.preventDefault();e.stopPropagation();var on=justHover?true:!it.__lbOn;closeAll(it);setOpen(it,trig,panel,on)}},true)});
d.addEventListener('click',function(e){if(!(e.target.closest&&e.target.closest('[data-lb-dd]')))closeAll(null)});
d.addEventListener('keydown',function(e){if(e.key==='Escape')closeAll(null)});
/* 3. mobile menu (hamburger) buttons */
all('header button,header [role=button],header a,nav button,[class*=navbar] button,[class*=burger],[class*=hamburger],[class*=menu-toggle],[class*=nav-toggle],[class*=menu-btn],[class*=menu-button],[aria-label*=enu],[aria-controls]').slice(0,40).forEach(function(b){
 if(b.__lbmb||b.closest('[data-lb-dd]')||b.getAttribute('data-lb-ab')!==null)return;
 var lab=((b.getAttribute('aria-label')||'')+' '+(b.className&&b.className.baseVal!==undefined?b.className.baseVal:b.className||'')+' '+(b.id||'')).toLowerCase();
 var txt=(b.textContent||'').trim();if(!/menu|burger|hamb|toggle|nav-btn|navbar-toggler|mobile/.test(lab)&&!(b.getAttribute('aria-controls')&&txt.length<20))return;
 var sel=b.getAttribute('aria-controls')?'#'+b.getAttribute('aria-controls'):(b.getAttribute('data-target')||b.getAttribute('data-bs-target')||'');var tg=null;try{tg=sel?d.querySelector(sel):null}catch(e){}
 if(!tg){var hd=b.closest('header,nav,[class*=header],[class*=navbar]')||d.body;var c=all('nav,ul,[class*=menu],[class*=nav]',hd).filter(function(x){return x!==b&&!x.contains(b)&&!shown(x)&&x.querySelector('a')});tg=c[0]||null}
 if(!tg)return;b.__lbmb=1;
 b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();var on=!b.__lbOn;b.__lbOn=on;
  [b,tg].forEach(function(x){OPEN.forEach(function(c){x.classList.toggle(c,on)})});b.setAttribute('aria-expanded',on?'true':'false');d.body.classList.toggle('lb-menu-open',on);
  if(tg.hasAttribute('hidden')&&on){tg.removeAttribute('hidden');tg.__lbHid=1}else if(!on&&tg.__lbHid)tg.setAttribute('hidden','');
  tg.classList.remove('lb-force');if(on)setTimeout(function(){if(b.__lbOn&&!shown(tg))tg.classList.add('lb-force')},40)},true)});
/* 4. accordions / FAQs: aria-controls, Bootstrap collapse, or a question followed by a hidden answer */
all('[aria-expanded][aria-controls],[data-bs-toggle=collapse],[data-toggle=collapse],.accordion-button,.accordion-header,.faq-question,[class*=accordion] button,[class*=faq] button,[class*=faq-q],[class*=accordion-title],[class*=accordion__title],[class*=toggle-title]').slice(0,120).forEach(function(q){
 if(q.__lbac||q.closest('header,nav,[data-lb-dd]'))return;
 var sel=q.getAttribute('aria-controls')?'#'+q.getAttribute('aria-controls'):(q.getAttribute('data-bs-target')||q.getAttribute('data-target')||((q.getAttribute('href')||'').charAt(0)==='#'&&q.getAttribute('href').length>1?q.getAttribute('href'):''));var p=null;try{p=sel?d.querySelector(sel):null}catch(e){}
 if(!p){var n=q.nextElementSibling||(q.parentElement&&q.parentElement.nextElementSibling);if(n&&n.textContent.trim().length>0)p=n}
 if(!p)return;q.__lbac=1;q.style.cursor='pointer';
 q.addEventListener('click',function(e){e.preventDefault();var on=!shown(p);var item=q.closest('[class*=item],[class*=accordion],[class*=faq],li')||q.parentElement;
  [q,p,item].forEach(function(x){if(x)['open','show','active','is-open','is-active','expanded','w--open'].forEach(function(c){x.classList.toggle(c,on)})});q.setAttribute('aria-expanded',on?'true':'false');
  if(on){p.removeAttribute('hidden');p.classList.remove('collapse');setTimeout(function(){if(!shown(p))p.classList.add('lb-force')},40)}else{p.classList.remove('lb-force');if(!shown(p))return;p.setAttribute('hidden','')}})});
/* 5. tabs: role=tab + aria-controls, Bootstrap tabs, Webflow tabs */
all('[role=tab],[data-bs-toggle=tab],[data-toggle=tab],.w-tab-link').slice(0,80).forEach(function(t){
 t.addEventListener('click',function(e){var sel=t.getAttribute('aria-controls')?'#'+t.getAttribute('aria-controls'):(t.getAttribute('data-bs-target')||t.getAttribute('href')||'');var p=null;
  if(t.getAttribute('data-w-tab')){var tabs=t.closest('.w-tabs');p=tabs&&tabs.querySelector('.w-tab-pane[data-w-tab="'+t.getAttribute('data-w-tab')+'"]')}
  else{try{p=sel&&sel.charAt(0)==='#'?d.querySelector(sel):null}catch(er){}}
  if(!p)return;e.preventDefault();
  var list=t.parentElement;all('[role=tab],[data-bs-toggle=tab],[data-toggle=tab],.w-tab-link',list.parentElement||list).forEach(function(o){o.classList.remove('active','w--current','is-active');o.setAttribute('aria-selected','false')});
  t.classList.add('active','w--current','is-active');t.setAttribute('aria-selected','true');
  var sib=p.parentElement?Array.prototype.slice.call(p.parentElement.children):[];sib.forEach(function(s){s.classList.remove('active','show','w--tab-active','lb-force');if(s!==p&&s.getAttribute('role')==='tabpanel')s.setAttribute('hidden','')});
  p.removeAttribute('hidden');p.classList.add('active','show','w--tab-active');setTimeout(function(){if(!shown(p))p.classList.add('lb-force')},40)})});
})();`;
