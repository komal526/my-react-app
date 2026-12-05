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
})();
/* v186: forms that came with the page (AI pages, imported HTML, clones) send their entries to Leads too.
   A form with no action of its own is handled fully by LaunchBuilder; a form that posts somewhere else keeps working
   and a copy of the entry is saved in Leads. Add data-lb-noleads to a form to leave it alone. */
(function(){
var d=document,W=window;if(W.__lbAdopt)return;W.__lbAdopt=1;
function nm(f){var h=f.querySelector('h1,h2,h3,h4,legend'),p=f.previousElementSibling,i=0;
 while(!h&&p&&i<4){if(/^H[1-4]$/.test(p.tagName))h=p;else if(p.querySelector)h=p.querySelector('h1,h2,h3,h4');p=p.previousElementSibling;i++}
 if(!h&&f.parentElement)h=f.parentElement.querySelector('h1,h2,h3,h4');
 var t=(h&&h.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40);return t||((d.title||'Website').slice(0,30)+' form')}
function fields(f){return f.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]),textarea,select')}
function adopt(f){
 if(!f||f.tagName!=='FORM'||f.hasAttribute('data-lb-form')||f.hasAttribute('data-lb-noleads')||f.hasAttribute('data-lb-copy'))return;
 var l=fields(f);if(!l.length||f.getAttribute('role')==='search'||(l.length===1&&(l[0].type==='search'||/search|q$/i.test(l[0].name||''))))return;
 var a=(f.getAttribute('action')||'').trim();
 if(a&&!/^#/.test(a)&&!/^javascript:/i.test(a)&&!/^mailto:/i.test(a)&&a!==location.pathname){f.setAttribute('data-lb-copy',nm(f));return}
 f.setAttribute('data-lb-form',nm(f));f.setAttribute('data-lb-auto','1');
 if(!f.querySelector('[type=submit]')){var b=f.querySelector('button:not([type])');if(b)b.type='submit'}}
function all(){var l=d.querySelectorAll('form');for(var i=0;i<l.length;i++)adopt(l[i])}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',all);else all();
W.addEventListener('submit',function(e){var f=e.target;adopt(f);
 if(!f.hasAttribute||!f.hasAttribute('data-lb-copy'))return;
 var data={},l=fields(f);for(var i=0;i<l.length;i++){var el=l[i],k=el.name||el.id||el.placeholder||('field'+(i+1));if((el.type==='checkbox'||el.type==='radio')&&!el.checked)continue;if(el.value!=='')data[k]=el.value}
 var lead={lid:'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),form:f.getAttribute('data-lb-copy'),formId:'',page:W.LB_PAGE||location.pathname,url:location.href,data:data,ts:Date.now()};
 try{if(W.LB_PREVIEW&&W.parent!==W)parent.postMessage({lb:'lead',lead:lead},'*');
  if(W.LB_LEAD_URL&&W.fetch)fetch(W.LB_LEAD_URL,{method:'POST',keepalive:true,body:JSON.stringify({action:'lead',lead:Object.assign({site:W.LB_SITE||''},lead)})})}catch(_){}},true);
})();
/* v182: navbar menu button (set per device in the builder) — open / close, close on link click, outside click or Esc */
(function(){
var d=document;if(window.__lbMenu)return;window.__lbMenu=1;
function shut(h){h.classList.remove('lb-mopen');var b=h.querySelector('[data-lb-mbtn]');if(b)b.setAttribute('aria-expanded','false')}
d.addEventListener('click',function(e){var t=e.target;if(!t.closest)return;var b=t.closest('[data-lb-mbtn]');
 if(b){e.preventDefault();var h=b.closest('[data-lb-menu]');if(!h)return;var o=h.classList.toggle('lb-mopen');b.setAttribute('aria-expanded',o?'true':'false');return}
 var a=t.closest('[data-lb-menu].lb-mopen [data-lb-mnav] a');if(a&&!a.closest('.lbw-dd>a:first-child')){shut(a.closest('[data-lb-menu]'));return}
 var l=d.querySelectorAll('[data-lb-menu].lb-mopen');for(var i=0;i<l.length;i++)if(!l[i].contains(t))shut(l[i])});
d.addEventListener('keydown',function(e){if(e.key==='Escape'){var l=d.querySelectorAll('[data-lb-menu].lb-mopen');for(var i=0;i<l.length;i++)shut(l[i])}});
})();
/* v179: a picture that fails to load never shows as a broken icon: stock photo → another photo → a designed placeholder (initials for people) */
(function(){
var d=document,W=window;if(W.__lbImgFix)return;W.__lbImgFix=1;
var PERSON=/(host|speaker|coach|mentor|founder|trainer|teacher|doctor|ceo|author|instructor|portrait|profile|avatar|headshot|photo of|testimonial|student|team|komal|mr\\.|ms\\.|dr\\.)/i;
function hash(t){var h=0;for(var i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return Math.abs(h)}
function esc(t){return String(t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var PAL=[['#6d28d9','#db2777'],['#0f766e','#22c55e'],['#1d4ed8','#06b6d4'],['#b45309','#f59e0b'],['#be123c','#f97316'],['#334155','#64748b']];
function svg(im,person){
 var r=im.getBoundingClientRect(),w=Math.round(r.width||+im.getAttribute('width')||800),h=Math.round(r.height||+im.getAttribute('height')||(person?w:w*0.62));
 if(w<40)w=800;if(h<40)h=person?w:Math.round(w*0.62);
 var alt=(im.getAttribute('alt')||'').trim(),c=PAL[hash(alt||'x')%PAL.length],m=Math.min(w,h);
 var words=alt.replace(/[^A-Za-z\\u0900-\\u097F ]/g,' ').split(/\\s+/).filter(function(x){return x.length>1&&!/^(photo|image|picture|of|the|and|with|for)$/i.test(x)});
 var ini=words.length?(words[0][0]+(words.length>1?words[words.length-1][0]:'')).toUpperCase():'';
 var body=person&&ini?
  '<circle cx="'+w/2+'" cy="'+(h/2-m*0.04)+'" r="'+m*0.27+'" fill="rgba(255,255,255,.18)"/><text x="50%" y="'+(h/2+m*0.06)+'" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="'+m*0.2+'" fill="#fff">'+esc(ini)+'</text>'+(alt&&h>220?'<text x="50%" y="'+(h/2+m*0.4)+'" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="'+Math.max(13,m*0.065)+'" fill="rgba(255,255,255,.92)">'+esc(alt.slice(0,40))+'</text>':'')
  :'<g fill="rgba(255,255,255,.22)"><circle cx="'+w*0.82+'" cy="'+h*0.2+'" r="'+m*0.32+'"/><circle cx="'+w*0.12+'" cy="'+h*0.9+'" r="'+m*0.42+'"/></g><path d="M'+(w/2-m*0.12)+' '+(h/2+m*0.08)+'l'+m*0.08+'-'+m*0.1+' '+m*0.06+' '+m*0.07+' '+m*0.04+'-'+m*0.04+' '+m*0.06+' '+m*0.07+'z" fill="rgba(255,255,255,.85)"/><circle cx="'+(w/2+m*0.06)+'" cy="'+(h/2-m*0.07)+'" r="'+m*0.03+'" fill="rgba(255,255,255,.85)"/>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>'+body+'</svg>');
}
function heal(im){
 if(!im||im.tagName!=='IMG'||im.__lbHealed>2)return;var src=im.getAttribute('src')||'',alt=im.getAttribute('alt')||'';
 if(/^data:image\\/svg/.test(src))return;
 im.__lbHealed=(im.__lbHealed||0)+1;im.removeAttribute('srcset');
 var person=PERSON.test(alt)||/portrait|woman|man,|person|face|people/i.test(src)||(/^[A-Z][a-z]+( [A-Z][a-z]+){1,2}$/.test(alt.trim()));
 if(im.__lbHealed===1&&!person&&/^https?:/.test(src)&&!/picsum\\.photos/.test(src)){var r=im.getBoundingClientRect(),w=Math.round(r.width||1000),h=Math.round(r.height||w*0.62);if(w<60)w=1000;if(h<60)h=Math.round(w*0.62);im.src='https://picsum.photos/seed/'+hash(src+alt)+'/'+Math.min(w,1600)+'/'+Math.min(h,1200);return}
 im.__lbHealed=3;im.src=svg(im,person);if(!im.style.objectFit)im.style.objectFit='cover';
}
d.addEventListener('error',function(e){heal(e.target)},true);
function scan(){var l=d.images;for(var i=0;i<l.length;i++){var im=l[i];if(im.complete&&im.naturalWidth===0&&(im.getAttribute('src')||'')!=='' )heal(im);else if(!im.getAttribute('src'))heal(im)}}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',scan);else scan();
W.addEventListener('load',scan);setTimeout(scan,4000);
})();`;
