import { CRYSTALS, REGIONS, distance, smooth } from './valley.js';
const notes=CRYSTALS.map(gem=>gem.note);
const files=['mist-0','mist-1','mist-2','neigh','hoof-0','hoof-1','hoof-2','hoof-3','woods',...CRYSTALS.map(gem=>'gem-'+gem.id)];

export function createAudio(state){
  let context,bus,buffer,voice,lastVoice=0,speechTimer,forest,forestLevel=0,whinny,preview;
  let active=true,foot=0,nextScan=0,lastCue='',lastCall=-10,variant=0,epoch=0,nextMist=0,song;
  const samples=new Map(),loading=new Map(),oneshots=new Set();
  const audible=()=>active&&state.sound;
  function start(){
    if(!state.sound||(!window.AudioContext && !window.webkitAudioContext))return;
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      bus=context.createGain();bus.gain.value=audible()?.85:0;bus.connect(context.destination);
      buffer=context.createBuffer(1,context.sampleRate*.45,context.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      for(const id of files){
        const ready=fetch('./assets/'+id+'.mp3').then(r=>{
          if(!r.ok)throw Error(id);
          return r.arrayBuffer();
        }).then(bytes=>context.decodeAudioData(bytes)).then(b=>samples.set(id,b))
          .catch(()=>console.warn('Nie udało się odczytać dźwięku',id));
        loading.set(id,ready);
      }
    }
    context.resume().catch(()=>{});
  }
  function stop(s,seconds=.045){
    if(!s)return;
    const t=context.currentTime;
    s.volume.cancelScheduledValues(t);s.volume.setTargetAtTime(0,t,seconds/4);
    s.src.stop(t+seconds);
  }
  function sample(id,level,rate=1,loop=false){
    if(!audible()||!samples.has(id))return;
    const src=context.createBufferSource(),g=context.createGain();
    src.buffer=samples.get(id);src.loop=loop;
    // The forest file repeats itself around these points. Looping inside it
    // hides the silence that MP3 encoders add at both ends.
    if(loop){src.loopStart=.125;src.loopEnd=30.125;}src.playbackRate.value=rate;
    const sound={src,volume:g.gain};
    g.gain.value=level;src.connect(g);g.connect(bus);
    if(!loop)oneshots.add(sound);
    src.onended=()=>{oneshots.delete(sound);src.disconnect();g.disconnect();};
    src.start(0,loop?.125:0);
    return sound;
  }
  // An immediate jump can precede the first network response. Never replay a
  // delayed cue after pausing, leaving the tab or muting the game.
  function whenReady(id,play,fallback){
    if(!audible()||!context)return;
    if(samples.has(id))return play();
    const mark=epoch,t=context.currentTime;
    loading.get(id)?.then(()=>{
      if(mark===epoch&&audible()&&context.currentTime-t<.9){
        if(samples.has(id))play();else fallback();
      }
    });
  }
  function quiet(){
    epoch++;nextScan=0;
    for(const s of oneshots)stop(s);
    stop(forest,.19);forest=preview=whinny=song=null;forestLevel=0;
    clearTimeout(speechTimer);
    voice?.pause();
  }
  function toggle(){
    if(!audible())quiet();
    if(bus)bus.gain.setTargetAtTime(audible()?.85:0,context.currentTime,.017);
  }
  function focus(value){
    active=value;toggle();
    if(active&&state.sound)context?.resume().catch(()=>{});
  }
  function nearby(p,region,elapsed){
    if(!context||!audible()||elapsed<nextScan)return;
    nextScan=elapsed+.12;
    const depth=1-smooth(15,35,distance(p.x,p.z,REGIONS[1]));
    const level=region===1?.26+.22*depth:.26*depth;
    if(level>0&&!forest){forest=sample('woods',0,1,true);nextMist=elapsed+3;}
    // Whispers, falling glass and a distant flute keep the forest unpredictable.
    if(level>.12&&elapsed>nextMist){
      nextMist=elapsed+9+Math.random()*9;
      sample('mist-'+Math.floor(Math.random()*3),.3+level*.5,.94+Math.random()*.12);
    }
    if(forest&&(Math.abs(level-forestLevel)>.001||(!level&&forestLevel>0))){
      forest.volume.setTargetAtTime(level,context.currentTime,.46);
      forestLevel=level;
    }
    if(forest&&!level&&forest.volume.value<.001){
      forest.src.stop();forest=null;forestLevel=0;
    }
    let nearest,range=10;
    for(const gem of CRYSTALS){
      if(state.crystals.includes(gem.id))continue;
      const d=distance(p.x,p.z,gem);
      if(d<range){nearest=gem;range=d;}
    }
    if(!nearest){lastCue='';return;}
    if(range>8.5||range<2.5||elapsed-lastCall<3.6)return;
    if(nearest.id===lastCue&&elapsed-lastCall<12)return;
    const cue=sample('gem-'+nearest.id,.26);
    if(cue){
      preview=cue;lastCue=nearest.id;lastCall=elapsed;
      cue.volume.setTargetAtTime(0,context.currentTime+2.1,.45);
      cue.src.stop(context.currentTime+4.4);
    }
  }
  function tone(hz,delay=.0,length=.42,volume=.095,type='sine'){
    if(!context||!audible())return;
    const from=context.currentTime+delay,osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;osc.frequency.value=hz;
    gain.gain.setValueAtTime(.0001,from);gain.gain.exponentialRampToValueAtTime(volume,from+.034);
    gain.gain.exponentialRampToValueAtTime(.0001,from+length);
    osc.connect(gain);gain.connect(bus);osc.start(from);osc.stop(from+length+.02);
  }
  function noise(length,volume,freq){
    if(!context||!audible())return;
    const t=context.currentTime,s=context.createBufferSource(),g=context.createGain(),f=context.createBiquadFilter();
    s.buffer=buffer;f.type='lowpass';f.frequency.value=freq;
    g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);
    s.connect(f);f.connect(g);g.connect(bus);s.start(t,Math.random()*.18,Math.min(.25,length));
  }
  function speak(id,force=false,delay=0){
    if(!audible()||(!force&&performance.now()-lastVoice<3450))return;
    clearTimeout(speechTimer);voice?.pause();
    lastVoice=performance.now()+delay;
    function play(){
      if(!audible())return;
      voice=new Audio('./assets/voice-'+id+'.mp3');
      voice.volume=.76;
      // Let the crystal sing on quietly below the voice.
      const under=song;
      const level=v=>{if(under&&oneshots.has(under))under.volume.setTargetAtTime(v,context.currentTime,.18);};
      level(.3);voice.onended=()=>level(.83);
      voice.play().catch(()=>{});
    }
    if(delay)speechTimer=setTimeout(play,delay);else play();
  }
  function step(surface,speed,landing=false){
    const wood=surface==='wood',water=surface==='water';
    const rate=(wood?1.32:surface==='sand'?.87:1)*(.964+.072*Math.random());
    const level=landing?.41:Math.min(.33,.19+Math.abs(speed)*.012);
    const strike=sample('hoof-'+(foot++%4),level*(water?.52:wood?1.13:1),rate);
    if(!strike)noise(.095,.072,550);
    if(water)noise(.24,.09,2200);
    if(wood)tone(405*rate,0,.105,.054,'triangle');
    if(surface==='rainbow')tone(956*rate,0,.32,.034);
  }
  function jump(){
    whenReady('neigh',()=>{
      stop(whinny,.071);
      whinny=sample('neigh',.52,[1.02,1.075,.986][variant++%3]);
    },()=>tone(354,.02,.4,.083,'triangle'));
  }
  function crystal(gem,brief=false){
    const id='gem-'+gem.id;
    stop(preview);preview=null;
    whenReady(id,()=>{
      stop(song,.3);song=sample(id,.83);
      // The melody of all seven crystals follows the last one.
      if(brief&&song){song.volume.setTargetAtTime(0,context.currentTime+1.1,.4);song.src.stop(context.currentTime+3.4);song=null;}
    },()=>{
      [1,1.5,2].forEach((ratio,i)=>tone(gem.note*ratio,i*(.08+gem.region*.02),1.1,.13));
    });
  }
  return {start,toggle,
    // The game clock restarts with every new adventure.
    restart(){nextScan=nextMist=0;lastCall=-10;lastCue='';},
    tone,speak,step,jump,crystal,quiet,focus,nearby,
    rainbow(){[523,659,784,1046].forEach((n,i)=>tone(n,i*.052,.38,.042,'sine'));},
    collect(){[784,988,1175].forEach((n,i)=>tone(n,i*.065,.42,.089,'sine'));},
    melody(delay=0){notes.forEach((n,i)=>tone(n*2,delay+i*.19,.65,.107,'sine'));},
    tickle(){[280,320,290].forEach((n,i)=>tone(n,i*.063,.21,.057,'triangle'));},
    bird(region){
      if(region===1)return;
      if(region===2)noise(.24,.006,2450);
      else [2070,2370,1880].forEach((n,i)=>tone(n,i*.12,.11,.015,'sine'));
    }
  };
}
