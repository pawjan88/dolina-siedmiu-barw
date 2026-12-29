import {chapters,regional,prizes,flight,has,islands} from './story.js';
import {starCount} from './valley.js';

const touch=matchMedia('(pointer:coarse)').matches;
const action=(id,label,style='')=>'<button class="'+style+'" data-travel="'+id+'">'+label+'</button>';
export function book(s,adv){
 const stars=starCount(s.items),list=chapters(s);
 const active=list.find(q=>q.target),open=flight(s),air=adv.air;
 const forecast={auto:'Cykl dnia',day:'Dzień',dusk:'Zachód',night:'Noc',rain:'Deszcz',bow:'Tęcza'};
 let html='<div class="book12"><div class="kicker12">Kronika Lili · Wersja 12</div><h2 id="panel-title">Ostatnia nuta</h2>';
 if(adv.room||air)html+=action('exit','Wróć do doliny','accent12');
 if(adv.room)html+='<p>'+adv.room.name+' · '+adv.room.hint+'. Podjedź do światła i użyj tęczy.</p>';
 html+='<p>Echo, siostra Iskry, zamilkła. Posłuchaj jej pieśni zapisanej w kwiatach, lodzie i perłach.</p>';
 html+='<div class="sky12"><strong>Podniebne Wyspy</strong><p>'+
 (open?touch?'Rozłóż skrzydła przyciskiem Leć.':'Rozłóż skrzydła klawiszem F.':'Przejedź przez tęczę po zdobyciu siedmiu kryształów lub zbierz 21 gwiazdek. Możesz już teraz spróbować lotu ćwiczebnego.')+
 (touch?' W locie przytrzymaj W górę lub W dół. Ląduj pozwala osiąść na ziemi.':' W locie przytrzymaj spację, aby się wznieść, lub Q, aby opadać. F pozwala wylądować.')+' Nad wyspą lekko zwolnij i użyj tęczy przy dzwonie.</p>'+
 (open?action('sky','Leć na wyspy','accent12')+action('race','Wyścig · '+(s.bestFlight?s.bestFlight.toFixed(2)+' s':'6 obręczy')):action('practice','Wypróbuj lot','accent12'))+'</div>';
 if(open)html+='<div class="isle12">'+islands.map((a,i)=>action('isle'+i,(has(s,'bell'+i)?'✓ ':'')+a.name)).join('')+'</div>';
 html+='<h3>Rozdziały · '+list.filter(c=>c.target==='').length+' / 7</h3>';
 for(const q of list){
  const done=q.target==='';
  html+='<section class="chapter12 '+(q===active?'active12':'')+'"><strong>'+q.n+' · '+q.name+(done?' ✓':'')+'</strong><p>'+q.detail+'</p>'+
    (q.target?action(q.target,q.label):done?'': '<small>Ukończ wcześniejsze zadania</small>')+'</section>';
 }
 html+='<h3>Gwiazdki · '+stars+' / 21</h3><p>Wybierz okolicę, a świetliki wskażą kolejną gwiazdkę.</p>';
 for(const a of regional(s))html+=action(a.next?.id||'done',a.name+' · '+a.n+'/'+a.total+(a.next?'':' ✓'));
 html+='<ul>'+prizes.map(([n,v])=>'<li>'+(stars>=n?'✓ ':'')+n+' ★ · '+v+'</li>').join('')+'</ul><h3>Niebo nad doliną</h3>';
 for(const [id,title] of Object.entries(forecast))html+=action('weather-'+id,title,adv.weather===id?'accent12':'');
 return html+'</div>';
}
export function tune(){
 return '<div class="book12"><div class="kicker12">Kryształowe Wzgórza</div><h2 id="panel-title">Pieśń smoka</h2>'+
 '<p>Powtórz trzy dźwięki. Smok podpowiada też kolorami.</p><div id="score12">Różowy → Złoty → Błękitny</div>'+
 '<div class="notes12">'+['Różowy','Błękitny','Złoty'].map((c,i)=>'<button data-note="'+i+'"><b>♦</b>'+c+'</button>').join('')+'</div>'+
 '<button data-note="play">Zagraj jeszcze raz</button></div>';
}
