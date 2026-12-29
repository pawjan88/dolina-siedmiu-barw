// The journal derives its next step from permanent discoveries, in any order.
import {ITEMS,CRYSTALS,QUESTS,STABLE,starCount,regionAt,REGIONS} from './valley.js';
export const islands=[
 {x:0,z:-28,y:40,r:13,name:'Wyspa Wiatru',color:0x96eddf},
 {x:57,z:-55,y:48,r:12,name:'Wyspa Zorzy',color:0xf4abe8},
 {x:-46,z:-83,y:55,r:15,name:'Wyspa Sióstr',color:0xffdc81}
];
export const rings=[[0,8],[0,-17],[0,-46],[6,-71],[15,-96],[22,-120]].map(([x,z])=>({x,z,y:47}));
export const seeds=[[-9,15],[-13,0],[4,-5]].map(([x,z],i)=>({x,z,id:'seed'+i,name:'Nasionko '+(i+1)}));
export const gates=[
 {id:'moon',name:'Las Księżycowy',x:31,z:-15,unlock:'garden'},
 {id:'crypt',name:'Komnata pod ogrodem',x:29,z:-119,unlock:'gate2'},
 {id:'library',name:'Biblioteka Kaliny',x:3,z:-111,unlock:'key'},
 {id:'ice',name:'Lodowe Królestwo',x:-71,z:-65,unlock:'book'},
 {id:'sea',name:'Zatopione Miasto',x:-36,z:-28,unlock:'book'}
];
export const landmarks=[
 ...seeds,{x:-7,z:-7,id:'garden',name:'Polana nasion'},
 {x:29,z:-101,id:'gate1',name:'Brama słońca'},
 {x:23,z:-113,id:'gate2',name:'Brama księżyca'},
 {x:58,z:-79,id:'tune',name:'Pieśń smoka'},
 ...gates,...QUESTS,
 {x:STABLE.x,z:STABLE.z,id:'stable',name:'Stajnia Iskry'}
];
export const rooms={
 moon:{name:'Las Księżycowy',voice:'forest12',hint:'Rozświetl lampiony w kolejności światełek',flag:'firefly',objects:[[-7,6],[8,-3],[0,-15]]},
 crypt:{name:'Komnata pod ogrodem',voice:'princess',hint:'Odbij tęczę w dwóch lustrach',flag:'key',objects:[[-8,-2],[8,-2],[0,-15]]},
 library:{name:'Biblioteka Kaliny',voice:'key',hint:'Otwórz księgę z symbolem skrzydeł',flag:'book',objects:[[-8,-5],[8,-5],[0,-15]]},
 ice:{name:'Lodowe Królestwo',voice:'ice',hint:'Obudź kwiaty i wjedź do lodowej groty',flag:'iceSong',objects:[[-9,6],[8,-2],[0,-19]]},
 sea:{name:'Zatopione Miasto',voice:'sea',hint:'Dopłyń do trzech śpiewających pereł',flag:'seaSong',objects:[[8,8],[-9,-4],[2,-17]]}
};
export const voices={
 call:['Lila','Echo, siostra Iskry, zamilkła. Odnajdźmy ostatnią nutę jej pieśni.'],
 seeds:['Troll','Zgubiłem trzy nasiona. Gdy zakwitną, pokażą ci sekretne przejście.'],
 grown:['Lila','Za kwietną bramą śpi Las Księżycowy.'],
 forest12:['Chochlik','Zapal lampiony od jednej do trzech iskierek. Słuchaj szeptów!'],
 guide12:['Migotek','Idę z wami! Znam pieśń, którą pamięta smok.'],
 notes:['Chmurkowy smok','Wiatr zabrał mi trzy dźwięki. Zagrasz je na kryształach?'],
 song:['Chmurkowy smok','Znów latam! Naciśnij skok drugi raz w powietrzu.'],
 stair:['Lila','Pod ogrodem jest komnata! Poszukaj błękitnych schodów.'],
 princess:['Kalina','Tu Kalina! Zapal dwa lustra. Tęcza rozbije moją klątwę!'],
 key:['Kalina','Jestem wolna! Weź klucz. Moja biblioteka skrywa księgę o siostrze Iskry.'],
 secret:['Lila','Regał się przesuwa! Za nim ukryto księgę ze skrzydłami.'],
 book:['Lila','Echo ukryła głos w lodzie i w morzu. Odnajdźmy dwie nuty.'],
 ice:['Lila','Tu jest ślisko. Obudź trzy śnieżne kwiaty, ostatni czeka w grocie.'],
 sea:['Lila','Popłyńmy po trzy perły. Usłyszymy pieśń zatopionego miasta.'],
 cross:['Lila','Siedem barw wróciło do doliny. Iskro, rozłóż skrzydła!'],
 firstFlight:['Lila','Wznieś się nad dolinę i odszukaj trzy podniebne wyspy.'],
 callEcho:['Echo','Iskro! Zagraj przy dzwonie na Wyspie Sióstr.'],
 finale:['Echo','Odnalazłaś mnie! Nasza pieśń znów będzie budzić wszystkie kolory doliny.'],
 wish:['Lila','21 gwiazdek! Niebo podarowało Iskrze skrzydła zorzy.'],
 bells:['Migotek','Dzwony odpowiedziały! Sprawdź w dzienniku, których nut brakuje.'],
 race:['Migotek','Leć przez złote obręcze. Złap wiatr i pobij swój rekord!'],
 icewin:['Lila','Lód śpiewa! Pod kryształem ukryła się srebrna nuta.'],
 seawin:['Lila','Słyszysz, jak nucą perły? To błękitna nuta Echa.']
};
export const has=(s,id)=>s.quests.includes(id);
export const flight=s=>has(s,'crossed')||starCount(s.items)===21;
export const complete=s=>['garden','firefly','song','book','iceSong','seaSong','crossed','bell0','bell1','bell2'].every(k=>has(s,k));
export const prizes=[[4,'Wianek polnych kwiatów'],[8,'Magiczny galop'],[12,'Podwójny skok'],[16,'Świetlista grzywa'],[21,'Skrzydła zorzy']];
export function regional(s){
 return REGIONS.map((r,i)=>{
   const list=ITEMS.filter(a=>a.type==='star'&&regionAt(a.x,a.z)===i);
   const missing=list.filter(a=>!s.items.includes(a.id));
   return {...r,n:list.length-missing.length,total:list.length,next:missing[0]};
 });
}
export function chapters(s){
 const done=k=>has(s,k),next=(ids)=>ids.find(k=>!done(k)),gems=s.crystals.length;
 const list=[];
 function step(n,name,target,label,detail){list.push({n,name,target,label,detail})}
 const seed=next(['seed0','seed1','seed2']);
 step('I','Sekret trolla',done('garden')?'':!done('troll')?'troll':seed||'garden',
 !done('troll')?'Odczaruj trolla':seed?'Zbierz nasiona · '+seeds.filter(a=>done(a.id)).length+'/3':'Zasadź nasiona tęczą','Troll strzegł drogi do nocnego lasu. Z jego kuli mchu wypadły trzy nasiona.');
 step('II','Szepty pod dębem',!done('garden')?null:!done('goblin')?'goblin':!done('oak')?'oak':!done('firefly')?'moon':'',
 !done('goblin')?'Pomóż chochlikowi':!done('oak')?'Rozświetl Dąb Lampionów':'Wejdź do Lasu Księżycowego','Chochlik ukrył trzy lampiony. Ułóż światła od najmniejszego do największego, by uwolnić Migotka.');
 step('III','Pieśń smoka',!done('firefly')?null:!done('dragon')?'dragon':!done('song')?'tune':'',
 !done('dragon')?'Przywróć smokowi barwy':'Odtwórz melodię na wzgórzach','Wiatr porwał smoczą pieśń. Posłuchaj trzech nut i powtórz je na kryształach, a smok nauczy Iskrę skakać w powietrzu.');
 step('IV','Zaginiona księżniczka',!done('song')?null:next(['gate1','gate2'])||(!done('key')?'crypt':!done('book')?'library':''),
 !done('gate1')?'Otwórz bramę słońca':!done('gate2')?'Otwórz bramę księżyca':!done('key')?'Zejdź do komnaty':'Otwórz bibliotekę','W labiryncie ożyły żywopłoty. Otwórz dwie bramy tęczą i uwolnij Kalinę, by zajrzeć do zamkowej biblioteki.');
 step('V','Głosy lodu i morza',!done('book')?null:!done('iceSong')?'ice':!done('seaSong')?'sea':'',
 !done('iceSong')?'Wjedź do Lodowego Królestwa':'Płyń przez Zatopione Miasto','W jaskini za wodospadem lśni srebrna nuta. Drugą ukryły w perłach mieszkanki Jeziora Luster.');
 step('VI','Most siedmiu barw',done('crossed')?'':gems<7?'gems':'bridge',
 gems<7?'Zbierz kryształy · '+gems+'/7':'Przejedź przez tęczę','Każdy duszek reaguje na nowy czar. Wybierz kryształ na mapie i podążaj za świetlikami. Ten rozdział możesz ukończyć w dowolnym momencie.');
 step('VII','Siostry ponad chmurami',done('final')?'':!flight(s)?null:!done('bell0')||!done('bell1')||!done('bell2')?'sky':complete(s)?'echo':null,
 complete(s)?'Przywołaj Echo':'Obudź dzwony · '+[0,1,2].filter(i=>done('bell'+i)).length+'/3','Zbliż się do dzwonu każdej wyspy i zagraj tęczą. Po ukończeniu pozostałych rozdziałów zagraj jeszcze raz na Wyspie Sióstr.');
 return list;
}
// Everything the large map can show, in drawing order. Places the story has
// not revealed yet stay hidden.
export const gateOpen=(s,a)=>has(s,a.unlock)&&(a.id!=='moon'||(has(s,'goblin')&&has(s,'oak')));
export function mapMarks(s){
 const main=objective(s),open=chapters(s).map(c=>c.target).filter(Boolean),marks=[];
 const add=(kind,a,extra)=>marks.push({kind,id:a.id,name:a.name,x:a.x,z:a.z,main:a.id===main,...extra});
 for(const [i,a] of ITEMS.filter(a=>a.type==='star').entries())
  if(!s.items.includes(a.id))add('stars',{...a,name:'Gwiazdka '+(i+1)});
 for(const a of gates)if(gateOpen(s,a))add('gates',a,{done:has(s,rooms[a.id].flag)});
 for(const a of CRYSTALS)add('gems',a,{done:s.crystals.includes(a.id),color:a.color});
 const seedTime=has(s,'troll')&&!has(s,'garden');
 for(const a of landmarks){
  if(gates.includes(a)||has(s,a.id))continue;
  if(['troll','goblin','oak','dragon'].includes(a.id)||open.includes(a.id)||(seedTime&&seeds.includes(a)))add('tasks',a);
 }
 add('home',landmarks.find(a=>a.id==='stable'));
 return marks;
}
export function objective(s){
 const c=chapters(s).find(q=>q.target);
 return c?.target||'race';
}
export const guardRule={ruby:'beam',amber:'pair',jade:'jump',citrine:'near',aquamarine:'jump',sapphire:'near',amethyst:'pair'};
export function guardText(id,again=false){
 return {beam:'Odczaruj duszka tęczą!',pair:again?'Jeszcze raz! Puść i naciśnij tęczę':'Duszek echa · dwa osobne czary',jump:'Duszek wiatru · skocz i użyj tęczy',near:'Podejdź do duszka i użyj tęczy'}[guardRule[id]];
}
