/* Fame Living Showcase — shared behaviour for every project page.
   Loaded in <head> before the page script. The page script registers itself with
   window.FL_PAGE = {open, cur, has, plan, word, project, units, ld} so this file can add:
   skip link, privacy line on forms, analytics consent, links to a single home,
   a printable sheet for each home, structured data, the summary by type and the location map. */
(function(){
  'use strict';
  var PRIVACY='../privacy/';
  var OFFICE='Suite 4, International Base, Greenwell Road, Aberdeen AB12 3AX';
  var CKEY='fl-consent';
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}

  /* ---------- analytics consent: only asked when analytics is switched on ---------- */
  var waiting=[];
  function consent(){try{return localStorage.getItem(CKEY)}catch(e){return null}}
  window.FL_consent=function(go){
    var c=consent();
    if(c==='yes'){go();return}
    if(c==='no')return;
    waiting.push(go);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',banner);else banner();
  };
  function banner(){
    if($('.fl-cookie'))return;
    var b=document.createElement('div');b.className='fl-cookie';b.setAttribute('role','region');b.setAttribute('aria-label','Analytics choice');
    b.innerHTML='<p>Can we count visits with privacy-friendly analytics? It shows us which homes people look at. Nothing is used for advertising. <a href="'+PRIVACY+'">Privacy notice</a></p><div><button type="button" class="fl-btn" data-c="yes">Accept</button><button type="button" class="fl-btn ghost" data-c="no">Decline</button></div>';
    b.addEventListener('click',function(e){var t=e.target.closest('[data-c]');if(!t)return;
      try{localStorage.setItem(CKEY,t.dataset.c)}catch(x){}
      if(t.dataset.c==='yes')waiting.splice(0).forEach(function(f){try{f()}catch(x){}});
      b.remove()});
    document.body.appendChild(b);
  }

  /* ---------- links to a single home: #flat-12, #room-4 ---------- */
  function slug(){var P=window.FL_PAGE;return (P&&P.word||'unit').toLowerCase()}
  function hashFor(n){var P=window.FL_PAGE;return '#'+slug()+'-'+(P&&P.id?P.id(n):n)}
  function fromHash(){var m=location.hash.match(/^#([a-z]+)-([\w.]+)$/i);if(!m||m[1].toLowerCase()!==slug())return null;
    var n=isNaN(+m[2])?m[2]:+m[2];return window.FL_PAGE.has(n)?n:null}
  function clean(){return location.pathname+location.search}
  function linkFor(n){return location.origin+clean()+hashFor(n)}

  function toast(btn,txt){var o=btn.textContent;btn.textContent=txt;btn.disabled=true;setTimeout(function(){btn.textContent=o;btn.disabled=false},1800)}
  function copy(text,btn){
    if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(text).then(function(){toast(btn,'Link copied')},function(){window.prompt('Copy this link',text)})}
    else window.prompt('Copy this link',text);
  }

  /* ---------- printable sheet for one home ---------- */
  function sheet(n){
    var P=window.FL_PAGE,css=$$('style').map(function(s){return s.textContent}).join('\n');
    var t=function(id){var e=document.getElementById(id);return e?e.innerHTML:''};
    var foot=$('.foot-txt'),proj=P.project||document.title;
    var w=window.open('','_blank');
    if(!w){alert('Allow pop-ups for this site to print the sheet.');return}
    w.document.write('<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><title>'+esc(proj)+' · '+esc($('#d-title').textContent)+'</title><style>'+css+
      '\nhtml,body{background:#fff!important;color:#111}body{margin:0;padding:14mm 14mm 10mm;font-family:var(--f-body)}'+
      '.sh-top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid var(--deep);padding-bottom:3mm;margin-bottom:5mm}'+
      '.sh-top b{font-family:var(--f-display);font-size:26pt;text-transform:uppercase;letter-spacing:.02em;line-height:1}.sh-top span{color:var(--muted);font-size:9pt;text-align:right}'+
      '.sh-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:7mm;align-items:start}.sh-plan svg{width:100%;height:auto;max-height:150mm;border:1px solid #ddd;border-radius:3px;background:#fff}'+
      '.sh-grid h1{font-family:var(--f-display);font-size:30pt;margin:1mm 0 2mm;text-transform:uppercase;line-height:1}.sh-grid .eyebrow{margin:0}'+
      '.d-price{margin:2mm 0}.d-price .fx{display:none}.dl{margin:4mm 0}.d-rooms{margin:0 0 4mm}'+
      '.sh-foot{margin-top:7mm;padding-top:3mm;border-top:1px solid #ccc;font-size:8.5pt;color:#555;display:flex;justify-content:space-between;gap:6mm}'+
      '.sh-btn{position:fixed;bottom:5mm;right:5mm}@media print{.sh-btn{display:none}@page{size:A4;margin:0}}'+
      '</style></head><body>'+
      '<button class="btn sh-btn" onclick="print()">Print or save as PDF</button>'+
      '<div class="sh-top"><b>'+esc(proj)+'</b><span>Fame Living<br>info@fameliving.co.uk · +44 1224 600160</span></div>'+
      '<div class="sh-grid"><div class="sh-plan">'+P.plan(n)+'</div><div>'+
      '<p class="eyebrow">'+t('d-eyebrow')+'</p><h1>'+t('d-title')+'</h1>'+t('d-pill')+
      '<div class="d-price">'+t('d-price')+'</div><p class="d-yield">'+t('d-yield')+'</p>'+
      '<dl class="dl">'+t('d-specs')+'</dl><ul class="d-rooms">'+t('d-rooms')+'</ul>'+
      '<p class="d-src">'+t('d-src')+'</p></div></div>'+
      '<div class="sh-foot"><span>'+(foot?foot.textContent:'')+'</span><span>'+esc(linkFor(n))+'</span></div>'+
      '</body></html>');
    w.document.close();
    setTimeout(function(){try{w.focus();w.print()}catch(e){}},600);
  }

  /* ---------- summary by type (homes for sale) ---------- */
  function summary(){
    var P=window.FL_PAGE,box=document.getElementById('fl-sum');if(!box||!P||!P.units)return;
    var U=P.units(),g={};
    U.forEach(function(u){var k=u.beds||0;(g[k]=g[k]||[]).push(u)});
    var gbp=function(v){return '£'+Math.round(v).toLocaleString('en-GB')};
    box.innerHTML=Object.keys(g).sort().map(function(k){var L=g[k],p=L.map(function(u){return u.price}).filter(Boolean),a=L.filter(function(u){return u.status==='Available'}).length;
      var lo=Math.min.apply(null,p),hi=Math.max.apply(null,p),ar=L.map(function(u){return u.area});
      return '<div><b>'+k+' bedroom</b><span>'+L.length+' '+(L.length>1?'flats':'flat')+' · '+Math.min.apply(null,ar)+'–'+Math.max.apply(null,ar)+' m²</span><span>'+(p.length?(lo===hi?gbp(lo):gbp(lo)+' – '+gbp(hi)):'Price on request')+'</span><span class="'+(a?'ok':'no')+'">'+a+' available</span></div>'}).join('');
  }

  /* ---------- structured data for search engines ---------- */
  function ld(obj){var s=document.createElement('script');s.type='application/ld+json';s.textContent=JSON.stringify(obj);document.head.appendChild(s)}

  /* ---------- location map: OpenStreetMap with walking estimates ---------- */
  function walk(a,b){var R=6371000,r=Math.PI/180,dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r,x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)*Math.sin(dn/2);
    var m=2*R*Math.asin(Math.sqrt(x))*1.3;return {m:m,min:Math.max(1,Math.round(m/80))}}
  function loadLeaflet(cb){
    if(window.L)return cb();
    var c=document.createElement('link');c.rel='stylesheet';c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.appendChild(c);
    var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';s.onload=cb;s.onerror=function(){};document.head.appendChild(s);
  }
  function map(el){
    var D;try{D=JSON.parse(el.dataset.map)}catch(e){return}
    var list=document.createElement('ul');list.className='fl-poi';
    var P=D.poi.map(function(p){var w=walk(D.at,p.at);return {name:p.name,at:p.at,min:w.min,m:w.m,tram:p.t}}).sort(function(a,b){return a.m-b.m});
    list.innerHTML=P.map(function(p){return '<li><span>'+esc(p.name)+'</span><b>'+(p.min>25?(p.m/1000).toFixed(1)+' km':'about '+p.min+' min walk')+'</b></li>'}).join('');
    var wrap=document.createElement('div');wrap.className='fl-mapwrap';el.parentNode.insertBefore(wrap,el);wrap.appendChild(el);wrap.appendChild(list);
    var note=document.createElement('p');note.className='note fl-poi-note';note.textContent='Walking times are estimates from straight-line distance. Map © OpenStreetMap contributors.';wrap.appendChild(note);
    var io=new IntersectionObserver(function(es){if(!es[0].isIntersecting)return;io.disconnect();loadLeaflet(function(){
      var L=window.L,box=document.createElement('div');box.className='fl-map';el.classList.add('has-map');el.appendChild(box);
      var m=L.map(box,{scrollWheelZoom:false,attributionControl:true,zoomControl:true}).setView(D.at,D.z||16);m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
      var pts=[D.at];
      P.forEach(function(p){pts.push(p.at);L.circleMarker(p.at,{radius:6,color:'#fff',weight:2,fillColor:'#3a4a5a',fillOpacity:1}).addTo(m).bindTooltip(esc(p.name)+' · '+(p.min>25?(p.m/1000).toFixed(1)+' km':p.min+' min'),{direction:'top'})});
      L.circleMarker(D.at,{radius:10,color:'#fff',weight:3,fillColor:getComputedStyle(document.documentElement).getPropertyValue('--beacon').trim()||'#c9a227',fillOpacity:1}).addTo(m).bindTooltip(esc(D.name),{permanent:true,direction:'right',className:'fl-tip'});
      m.fitBounds(L.latLngBounds(pts).pad(.12),{maxZoom:17});
      m.on('click',function(){m.scrollWheelZoom.enable()});m.on('mouseout',function(){m.scrollWheelZoom.disable()});
    })},{rootMargin:'300px'});
    io.observe(el);
  }

  /* ---------- wire everything up once the page is parsed ---------- */
  function init(){
    var P=window.FL_PAGE;
    // skip link
    var main=$('#homes')||$('main')||$('section');
    if(main&&!$('.fl-skip')){var a=document.createElement('a');a.className='fl-skip';a.href='#'+(main.id||(main.id='main'));a.textContent='Skip to content';document.body.insertBefore(a,document.body.firstChild)}
    // privacy line on every form
    $$('form').forEach(function(f){if($('.fl-consent',f))return;var p=document.createElement('p');p.className='fl-consent'+(f.classList.contains('form')?' full':'');
      p.innerHTML='We use your details only to reply about this project. See our <a href="'+PRIVACY+'">privacy notice</a>.';
      var s=$('.sent',f)||$('.pack-msg',f);if(s)f.insertBefore(p,s);else f.appendChild(p)});
    // footer: privacy link
    var ft=$('.foot-txt');if(ft&&!$('.fl-priv',ft))ft.insertAdjacentHTML('beforeend',' · <a class="fl-priv" href="'+PRIVACY+'" style="color:inherit">Privacy</a>');
    // contact block: office address
    var cb=$('.contact-block');if(cb&&!$('.fl-office',cb)){var d=document.createElement('div');d.className='fl-office';d.innerHTML='<b>Office</b>Fame Living, '+esc(OFFICE);var v=cb.children[1];cb.insertBefore(d,v||null)}
    // maps
    $$('.map[data-map]').forEach(map);
    if(!P)return;
    // dialog: share and print buttons, hash in the address bar
    var dlg=$('#dlg'),acts=$('#dlg .d-actions');
    if(acts&&!$('.fl-share',acts)){
      var row=document.createElement('div');row.className='fl-share';
      row.innerHTML='<button type="button" class="fl-link">Copy link to this '+slug()+'</button><button type="button" class="fl-print">Print or save as PDF</button>';
      acts.insertAdjacentElement('afterend',row);
      $('.fl-link',row).onclick=function(){var n=P.cur();if(n==null)return;
        if(navigator.share&&matchMedia('(pointer:coarse)').matches){navigator.share({title:document.title,url:linkFor(n)}).catch(function(){})}else copy(linkFor(n),this)};
      $('.fl-print',row).onclick=function(){var n=P.cur();if(n!=null)sheet(n)};
    }
    if(dlg){new MutationObserver(function(){
      if(dlg.open){var n=P.cur();if(n!=null&&location.hash.toLowerCase()!==hashFor(n).toLowerCase())history.replaceState(null,'',hashFor(n))}
      else if(fromHash()!=null)history.replaceState(null,'',clean());
    }).observe(dlg,{attributes:true,attributeFilter:['open']})}
    var go=function(){var n=fromHash();if(n!=null)P.open(n)};
    setTimeout(go,250);window.addEventListener('hashchange',go);
    // summary by type, kept in step with availability
    summary();var grid=$('#grid');if(grid)new MutationObserver(summary).observe(grid,{childList:true});
    // structured data
    if(P.ld)setTimeout(function(){try{ld(P.ld())}catch(e){}},2000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
