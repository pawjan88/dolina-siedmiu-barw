import {paintGarden} from './garden.js';
import {miniMap} from './minimap.js';
import {mapMarks} from './story.js';
import {rideMeter} from './performance.js';
import { STAR_TOTAL, starCount, ACCESSORIES, CRYSTALS, REGIONS, PATHS, LAKE, BRIDGES, rainbowPath } from './valley.js';

export const $=(id)=>document.getElementById(id);
const icon=window.icon;
const touch=matchMedia('(pointer:coarse)').matches;
const mapColors=['#f5e0a4','#b5d19f','#97c8d1','#cabeda','#dcc398'];
const regionVoices=['meadow','forest','lake','hills','castle'];

export function makeUI(state, callbacks){
  const overlay=$('overlay'),panel=$('panel'),content=$('panel-content');
  const cover=$('cover'),hud=$('hud'),play=$('play'),newGame=$('new-game');
  let mapPoint=null,dialog='',focusBefore=null,noticeTimer=0;
  const updateMap=miniMap($('map-button'),state),meter=rideMeter($('meter'));
  let lastRegion=-1;
  $('crystal-slots').innerHTML=CRYSTALS.map(g=>'<span class="slot" data-gem="'+g.id+'" style="--gem:'+g.color+'">'+icon('crystal')+'</span>').join('');
  function startButtons(){
    $('play-label').textContent=state.started?'Graj dalej':'Nowa gra';
    newGame.hidden=!state.started;
  }
  startButtons();
  function sync(){
    const n=starCount(state.items);
    $('stars').textContent=n+' / '+STAR_TOTAL;
    $('stars').parentElement.classList.toggle('complete',n===STAR_TOTAL);
    $('stars').parentElement.setAttribute('aria-label','Gwiazdki, zebrano '+n+' z '+STAR_TOTAL);
    $('crystal-count').textContent=state.crystals.length+' / 7';
    document.querySelectorAll('.slot').forEach(el=>el.classList.toggle('owned',state.crystals.includes(el.dataset.gem)));
    document.querySelectorAll('.sound').forEach(el=>{
      el.innerHTML=icon(state.sound?'sound':'mute');
      el.setAttribute('aria-label',state.sound?'Wycisz dźwięk':'Włącz dźwięk');
      el.setAttribute('aria-pressed',String(!state.sound));
    });
    $('collection').setAttribute('aria-label','Kryształy, zebrano '+state.crystals.length+' z 7');
  }

  const pending=[];
  function flash(text,symbol='star',ms=2550){
    const notice=$('notice');
    if(notice.classList.contains('show')){
      if(pending.length>=4)pending.shift();
      if(!pending.some(row=>row[0]===text))pending.push([text,symbol,ms]);
      return;
    }
    notice.replaceChildren();
    const prefix=document.createElement('span');prefix.innerHTML=icon(symbol);
    notice.append(prefix, document.createTextNode(text));
    notice.classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{notice.classList.remove('show');if(pending.length)flash(...pending.shift())},ms);
  }
  function toggleSound(){
    state.sound=!state.sound;callbacks.sound();sync();
    if(dialog==='pause')open('pause');
  }
  // The choice of layers lasts until the page is closed.
  const layers=[['tasks','Zadania'],['gates','Bramy krain'],['gems','Kryształy'],['stars','Gwiazdki']];
  const shown=new Set(layers.map(a=>a[0]));
  function drawMark(g,m,x,y,k,guided){
    const path=pts=>{g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(x+a*k,y+b*k):g.moveTo(x+a*k,y+b*k));g.closePath();};
    if(guided||m.main){
      g.beginPath();g.arc(x,y,16*k,0,Math.PI*2);g.fillStyle=guided?'#fff3a0':'#ffd3ef';g.fill();
      g.strokeStyle=guided?'#805237':'#934775';g.lineWidth=2*k;g.stroke();
    }
    g.lineWidth=2;g.strokeStyle='#4b6a57';
    if(m.kind==='gems'){
      path([[0,-9],[7,0],[0,9],[-7,0]]);g.fillStyle=m.done?m.color:'#fff8e4';g.fill();g.stroke();
    }else if(m.kind==='stars'){
      path(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,r=i%2?3.8:8.5;return [Math.cos(a)*r,Math.sin(a)*r];}));
      g.fillStyle='#ffc93f';g.fill();g.strokeStyle='#8a5a14';g.lineWidth=1.5;g.stroke();
    }else if(m.kind==='gates'){
      g.beginPath();g.moveTo(x-8*k,y+9*k);g.lineTo(x-8*k,y-1*k);g.arc(x,y-1*k,8*k,Math.PI,0);g.lineTo(x+8*k,y+9*k);g.closePath();
      g.fillStyle=m.done?'#8fbf9a':'#5a4fae';g.fill();g.strokeStyle='#fff8e4';g.stroke();
      if(m.done){g.beginPath();g.moveTo(x-4*k,y+1*k);g.lineTo(x-1*k,y+4*k);g.lineTo(x+5*k,y-4*k);g.strokeStyle='#1d4a34';g.lineWidth=2.5*k;g.stroke();}
    }else if(m.kind==='home'){
      path([[-9,0],[0,-9],[9,0],[7,0],[7,8],[-7,8],[-7,0]]);g.fillStyle='#b0603a';g.fill();g.strokeStyle='#fff8e4';g.stroke();
    }else{
      g.beginPath();g.arc(x,y,9*k,0,Math.PI*2);g.fillStyle='#d2561f';g.fill();g.strokeStyle='#fff8e4';g.stroke();
      g.fillStyle='#fff8e4';g.beginPath();g.rect(x-1.5*k,y-5*k,3*k,6*k);g.fill();
      g.beginPath();g.arc(x,y+4*k,1.8*k,0,Math.PI*2);g.fill();
    }
  }
  function renderMap(point){
    const old=content.querySelector('.map-canvas'),map=makeMap(point);
    if(old)old.replaceWith(map);else content.append(map);
    for(const b of content.querySelectorAll('[data-layer]'))b.setAttribute('aria-pressed',String(shown.has(b.dataset.layer)));
  }
  function makeMap(point){
    const c=document.createElement('canvas');
    // A portrait phone gets a taller drawing with larger labels and crystals.
    const tall=innerWidth<620&&innerHeight>innerWidth,zoom=tall?1.6:1,sz=tall?3.9:2.17;
    c.width=760;c.height=tall?850:460;c.className='map-canvas';
    c.setAttribute('aria-label','Mapa pięciu krain z położeniem Iskry, zadaniami i skarbami. Te same cele znajdziesz w dzienniku');
    const g=c.getContext('2d');
    const X=x=>380+x*3.55,Z=z=>tall?580+z*sz:317+z*sz;
    const bg=g.createLinearGradient(0,0,0,c.height);bg.addColorStop(0,'#c7dab5');bg.addColorStop(1,'#e1e8c2');
    g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
    for(let i=0;i<REGIONS.length;i++){
      const r=REGIONS[i];
      g.fillStyle=mapColors[i];g.globalAlpha=.60;
      g.beginPath();g.ellipse(X(r.x),Z(r.z),[131,117,129,111,118][i],[76,89,82,63,61][i]*sz/2.17,0,0,Math.PI*2);g.fill();
    }
    g.globalAlpha=1;
    g.strokeStyle='#fcf1d0';g.lineWidth=7;g.lineCap='round';g.lineJoin='round';
    for(const a of PATHS){
      g.beginPath();a.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke();
    }
    g.fillStyle='#82b8c6';g.beginPath();g.ellipse(X(LAKE.x),Z(LAKE.z),LAKE.rx*3.55,LAKE.rz*sz,0,0,Math.PI*2);g.fill();
    g.strokeStyle='#876748'; g.lineWidth=5;
    for(const b of BRIDGES){
      g.beginPath();g.moveTo(X(b.a[0]), Z(b.a[1]));g.lineTo(X(b.b[0]),Z(b.b[1]));g.stroke();
    }
    paintGarden(g,X,Z);
    if(state.crystals.length===7){
      g.strokeStyle='#a368b5';g.lineWidth=5;g.setLineDash([6,7]);g.beginPath();
      for(const v of rainbowPath)g.lineTo(X(v.x),Z(v.z));g.stroke();g.setLineDash([]);
    }
    g.textAlign='center';g.textBaseline='middle';g.font='700 '+(tall?29:18)+'px "DM Sans", sans-serif';
    for(const [i,r] of REGIONS.entries()){
      // Long names near the edge stay inside the drawing.
      const half=r.name.length*(tall?8.4:5.2),x=Math.max(half,Math.min(c.width-half,X(r.x)+[0,26,-32,41,-25][i])),z=Z(r.z)+[47,42,3,-33,-57][i]*(tall?1.25:1);
      g.strokeStyle='#eff1d9';g.lineWidth=4;g.strokeText(r.name,x,z);
      g.fillStyle='#294a3a';g.fillText(r.name,x,z);
    }
    const marks=mapMarks(state).filter(m=>m.kind==='home'||shown.has(m.kind)),goal=callbacks.guide();
    // Draw the current goal last, above its neighbours.
    for(const m of [...marks].sort((a,b)=>(a.main||a.id===goal)-(b.main||b.id===goal)))
      drawMark(g,m,X(m.x),Z(m.z),zoom,m.id===goal);
    const px=Math.max(15,Math.min(c.width-15,X(point.x))),pz=Math.max(15,Math.min(c.height-15,Z(point.z)));
    g.beginPath();g.arc(px,pz,10,0,Math.PI*2);g.fillStyle='#934775';g.fill();g.strokeStyle='#fff9ee';g.lineWidth=3;g.stroke();
    g.beginPath();g.moveTo(px-Math.sin(point.yaw)*26,pz-Math.cos(point.yaw)*26);
    g.lineTo(px-Math.sin(point.yaw+.7)*13,pz-Math.cos(point.yaw+.7)*13);
    g.lineTo(px-Math.sin(point.yaw-.7)*13,pz-Math.cos(point.yaw-.7)*13);
    g.closePath();g.fill();
    const pick=e=>{
      const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*760/r.width,z=(e.clientY-r.top)*c.height/r.height;
      // Keep a finger-sized target even when the canvas is scaled down.
      const reach=Math.max(24,24*760/r.width),gap=m=>Math.hypot(X(m.x)-x,Z(m.z)-z);
      return marks.filter(m=>!(m.kind==='gems'&&m.done)&&gap(m)<reach).sort((a,b)=>gap(a)-gap(b))[0];
    };
    c.addEventListener('mousemove',e=>{c.title=pick(e)?.name||'';});
    c.addEventListener('click',e=>{
      const hit=pick(e);
      if(hit){close();callbacks.guideTo(hit.id);}
    });
    return c;
  }
  const palette=[
    ['natural','Naturalny'],['#edab44','Miodowy'],['#874226','Kasztanowy'],['#28212a','Czarny'],
    ['#f35c9d','Różowy'],['#9058db','Fioletowy'],['#318bcc','Niebieski'],['#19ab99','Turkusowy']
  ];
  function colourRow(key,label){
    return '<fieldset class="dyes"><legend>'+label+'</legend><div>'+
      palette.map(([value,name])=>'<button data-part="'+key+'" data-colour="'+value+'" style="--dye:'+
        (value==='natural'?'#f7eccf':value)+'" title="'+name+'" aria-label="'+name+'">'+icon('check')+'</button>').join('')+
      '<label class="picker" title="Własny kolor">'+icon('plus')+
        '<input type="color" data-picker="'+key+'" aria-label="'+label+' – własny kolor"></label></div></fieldset>';
  }
  function syncLook(){
    for(const button of content.querySelectorAll('[data-wear]')){
      const active=state.wear.includes(button.dataset.wear);
      if(button.dataset.wear==='none'){button.disabled=!state.wear.length;continue;}
      button.classList.toggle('selected',active);
      button.setAttribute('aria-pressed',String(active));
    }
    for(const button of content.querySelectorAll('[data-colour]'))
      button.setAttribute('aria-pressed',String(state[button.dataset.part]===button.dataset.colour));
    for(const input of content.querySelectorAll('[data-picker]')){
      const value=state[input.dataset.picker],custom=!palette.some(c=>c[0]===value);
      const hex=value==='natural'?'#f7eccf':value;
      if(input.value!==hex)input.value=hex;
      input.parentElement.classList.toggle('chosen',custom);
      input.parentElement.style.setProperty('--dye',hex);
    }
  }
  function chooseColour(part,value){
    callbacks.colour(part,value);syncLook();
  }
  content.addEventListener('input',e=>{
    if(e.target.dataset.picker)chooseColour(e.target.dataset.picker,e.target.value);
  });
  function open(which,point){
    if(overlay.hidden)focusBefore=document.activeElement;
    meter.reset();dialog=which;overlay.hidden=false;panel.classList.toggle('wide',which==='map'||which==='journal');panel.scrollTop=0;
    overlay.classList.toggle('stable-view',which==='stable');
    const title=(t)=>'<h2 id="panel-title">'+t+'</h2>';
    const row=(name,text)=>'<div class="help-row">'+icon(name)+'<span>'+text+'</span></div>';
    if(which==='journal'||which==='tune'){
      content.innerHTML=callbacks.menu(which);
    }else if(which==='new-game'){
      content.innerHTML=title('Zacząć od nowa?')+
        '<p id="restart-warning">Nowa gra zastąpi obecny zapis. Stracisz zebrane skarby, ozdoby i rekord wyścigu. Wszystkie zadania zaczniesz od początku.</p>'+
        '<div class="restart-actions"><button class="primary" data-do="cancel">Anuluj</button>'+
        '<button class="primary confirm" data-do="new-game">'+icon('restart')+' Zacznij od nowa</button></div>';
      panel.setAttribute('aria-describedby','restart-warning');
      cover.inert=true;
    } else if(which==='help'){
      content.innerHTML=title('Jak grać?')+
        row('compass',touch?'<strong>Dziennik prowadzi przez przygodę.</strong> Wybierz zadanie lub lot próbny. W nowych krainach przycisk Wróć prowadzi do doliny.':
          '<strong>J otwiera dziennik.</strong> Wybierz zadanie lub lot próbny. W nowych krainach F pozwala wrócić.')+
        row('rainbow',(touch?'<strong>Leć rozkłada skrzydła.</strong> W locie używaj przycisków W górę, W dół i Ląduj.':
          '<strong>F rozkłada skrzydła.</strong> W locie spacja wznosi, Q obniża lot, a F rozpoczyna lądowanie.')+' Zdobądź 21 gwiazdek lub przejedź przez tęczę.')+
        row('move','<strong>Jedź, dokąd chcesz.</strong> Strzałki ↑ ← ↓ →, WASD lub joystick.'+(touch?'':' Przytrzymaj Shift, aby od razu galopować.'))+
        row('jump','<strong>Przeskakuj przeszkody.</strong> Dotknij przycisku skoku lub naciśnij spację.')+
        row('rainbow','<strong>Przywracaj kolory.</strong> Dotknij tęczy, naciśnij E lub użyj lewego przycisku myszy.')+
        row('crystal','<strong>Odnajdź siedem kryształów.</strong> Odczaruj duszka tęczą, a potem podjedź do kryształu.')+
        row('move','<strong>W labiryncie obróć Iskrę w miejscu.</strong> Puść przycisk jazdy do przodu. Przytrzymaj strzałkę w bok, A lub D albo przesuń joystick w bok.')+
        row('rainbow','<strong>Przejedź po wielkiej tęczy.</strong> Po zebraniu kryształów wybierz wjazd na mapie. Jedź prosto aż na drugi brzeg.')+
        row('home','<strong>Wróć do stajni.</strong> Dotknij domku. Wybierz ozdoby, kolor grzywy i ogona.');
    } else if(which==='pause'){
      content.innerHTML=title('Chwila odpoczynku')+
        '<button class="menu-item" data-do="continue">'+icon('play')+' Wróć do jazdy</button>'+
        '<button class="menu-item" data-do="sound">'+icon(state.sound?'sound':'mute')+' '+(state.sound?'Wycisz dźwięk':'Włącz dźwięk')+'</button>'+
        '<button class="menu-item" data-do="help">'+icon('help')+' Jak grać</button>'+
        '<label class="menu-item" for="quality">Jakość grafiki <select id="quality"><option value="auto">Automatyczna</option><option value="light">Lekka</option><option value="high">Wysoka</option></select></label>'+
        '<div class="adapter-info" aria-live="polite" id="graphics-info"></div>'+
        '<button class="menu-item" data-do="measure">'+icon('compass')+' Zmierz płynność · 20 s</button>'+
        (meter.result()?'<p>'+meter.result()+'</p>':'')+
        '<button class="menu-item" data-do="title" >'+icon('home')+' Ekran startowy</button>';
      $('quality').value=state.quality;
      const describe=()=>{$('graphics-info').textContent=callbacks.graphics();};
      describe();
      $('quality').addEventListener('change',e=>{callbacks.quality(e.target.value);describe();});
    } else if(which==='stable'){
      content.innerHTML=title('Ozdoby Iskry')+
        '<p class="wardrobe-tip">Wybierz kilka ozdób. Dotknij ozdoby ponownie, żeby ją zdjąć.</p>'+
        colourRow('maneColor','Grzywa')+colourRow('tailColor','Ogon')+
        '<div class="wardrobe-head"><strong>Ozdoby</strong><button data-wear="none">Zdejmij wszystkie</button></div>'+
        '<div class="wardrobe">'+ACCESSORIES.filter(a=>a.id!=='none').map(a=>{
          const locked=!state.owned.includes(a.id);
          return '<button class="piece" data-wear="'+a.id+'" '+(locked?'disabled':'')+'>'+
            '<span class="piece-icon">'+icon(a.icon)+'</span><span><strong>'+a.name+'</strong>'+
            (locked?'<small>'+a.detail+'</small>':'')+'</span><span class="piece-mark">'+icon(locked?'lock':'check')+'</span></button>';
        }).join('')+'</div>';
      panel.scrollTop=0;syncLook();
    } else if(which==='gems'){
      content.innerHTML=title('Siedem kryształów')+
        (state.crystals.length===7?'<button class="primary" data-do="bridge">'+icon('rainbow')+' Wjedź na wielką tęczę</button>':
        '<p>Wybierz kryształ, a świetliki pokażą Ci drogę.</p>')+
        CRYSTALS.map(g=>{
          const got=state.crystals.includes(g.id),active=callbacks.guide()===g.id;
          return '<button class="gem-row" data-guide="'+g.id+'" style="border-left:6px solid '+g.color+'" '+(got?'disabled':'')+'>'+icon('crystal')+
            '<span><strong>'+g.symbol+' '+g.name+'</strong><small>'+REGIONS[g.region].name+(got?' · zdobyty':active?' · ukryj świetliki':'')+'</small></span>'+(got?icon('heart'):icon('compass'))+'</button>';
        }).join('');
    } else if(which==='map'){
      content.innerHTML=title('Mapa doliny');
      const marks=mapMarks(state),left=kind=>marks.filter(m=>m.kind===kind&&!m.done).length;
      content.insertAdjacentHTML('beforeend','<div class="map-layers" role="group" aria-label="Pokaż na mapie">'+
        layers.map(([id,name])=>'<button data-layer="'+id+'"><i class="dot-'+id+'"></i>'+name+' · '+left(id)+'</button>').join('')+'</div>');
      mapPoint=point;renderMap(point);
      content.insertAdjacentHTML('beforeend','<div class="map-key"><span>'+icon('compass')+' Lila i Iskra</span><span><i class="dot-home"></i> Stajnia</span><span>Dotknij znaku, a świetliki pokażą drogę</span>'+
        (state.crystals.length===7?'<span>🌈 Tęczowa droga</span>':'')+'</div>');
      if(state.crystals.length===7)content.insertAdjacentHTML('beforeend','<button class="primary" data-do="bridge">'+icon('rainbow')+' Wjedź na wielką tęczę</button>');
    }
    callbacks.dialog(which);
    const first=which==='new-game'?content.querySelector('[data-do="cancel"]'):$('close');
    first.focus({preventScroll:true});
  }
  function close(){
    if(!dialog)return;
    dialog='';overlay.hidden=true;cover.inert=false;
    panel.removeAttribute('aria-describedby');
    callbacks.dialog(false);
    if(!hud.hidden)$('view').focus({preventScroll:true});
    else if(focusBefore?.isConnected && !focusBefore.closest('[hidden]'))focusBefore.focus({preventScroll:true});
    focusBefore=null;
  }
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  $('close').addEventListener('click',close);
  content.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.dataset.layer){
      const id=button.dataset.layer;
      if(!shown.delete(id))shown.add(id);
      renderMap(mapPoint);return;
    }
    if(button.dataset.travel){close();callbacks.navigate(button.dataset.travel);return}
    if(button.dataset.note){callbacks.note(button.dataset.note);return}
    if(dialog==='stable'&&button.dataset.wear){
      callbacks.wear(button.dataset.wear);syncLook();return;
    }
    if(dialog==='stable'&&button.dataset.colour){
      chooseColour(button.dataset.part,button.dataset.colour);return;
    }
    if(button.dataset.guide){close();callbacks.guideTo(button.dataset.guide);return;}
    const command=button.dataset.do;
    if(command==='measure'){close();meter.start();return;}
    if(command==='bridge'){close();callbacks.bridge();return;}
    if(command==='new-game'&&dialog==='new-game'){close();callbacks.newGame();return;}
    if(command==='cancel'||command==='continue')close();
    if(command==='sound')toggleSound();
    if(command==='help')open('help');
    if(command==='title'){close();callbacks.title();}
  });
  document.addEventListener('keydown',e=>{
    if(!dialog||e.code!=='Tab')return;
    const elements=[...panel.querySelectorAll('button:not(:disabled), select, input')];
    const current=elements.indexOf(document.activeElement);
    if(e.shiftKey&&current<=0){e.preventDefault();elements.at(-1)?.focus();}
    else if(!e.shiftKey&&current===elements.length-1){e.preventDefault();elements[0]?.focus();}
  });
  $('cover-help').addEventListener('click',()=>open('help'));
  document.querySelectorAll('.sound').forEach(el=>el.addEventListener('click',toggleSound));
  play.addEventListener('click',callbacks.play);
  newGame.addEventListener('click',()=>open('new-game'));
  $('pause-button').addEventListener('click',()=>open('pause'));
  $('map-button').addEventListener('click',()=>open('map',callbacks.position()));
  $('home-button').addEventListener('click',callbacks.home);
  $('collection').addEventListener('click',()=>open('gems'));
  $('stable-button').addEventListener('click',callbacks.home);
  sync();
  document.addEventListener('visibilitychange',meter.reset);
  return {sync,open,close,flash,
    track(p,now){
      updateMap(p,callbacks.guide());
      if(document.hidden){meter.reset();return;}
      const measured=meter.frame(now);
      if(measured)flash(measured,'compass',6500);
    },
    show(title){
      if(title)meter.cancel();
      else updateMap(callbacks.position(),callbacks.guide());
      cover.hidden=!title;hud.hidden=title;
      if(!title)$('view').focus({preventScroll:true});
    },
    get dialog(){return dialog;},
    ready(){
      play.disabled=newGame.disabled=false;$('play-status').hidden=true;
      startButtons();
    },
    clearNotices(){pending.length=0;clearTimeout(noticeTimer);$('notice').classList.remove('show')},
    reset(){
      this.clearNotices();
      lastRegion=-1;this.prompt(null);sync();
    },
    error(message){
      play.disabled=newGame.disabled=true;$('play-status').hidden=true;
      $('play-label').textContent='Gra niedostępna';
      $('load-error').textContent=message;$('load-error').hidden=false;
    },
    resetRegion(){lastRegion=-1},
    region(i,voice=false){
      if(lastRegion===i)return;
      $('region').textContent=REGIONS[i].name;
      if(lastRegion!==-1&&voice){flash(REGIONS[i].name,'compass',1900);callbacks.voice(regionVoices[i]);}
      lastRegion=i;
    },
    prompt(target){
      $('prompt').hidden=!target;
      if(target)$('prompt-label').textContent=target.kind==='guard'?'Odczaruj duszka tęczą!':target.id==='fountain'?'Spróbuj tęczy przy fontannie':'Dotknij tęczy!';
      $('rainbow').classList.toggle('suggested',!!target);
    }
  };
}
