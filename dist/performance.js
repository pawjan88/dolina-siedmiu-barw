// Take raw requestAnimationFrame intervals before the simulation timestep cap.
// Exclude the first frame after a pause or visibility change.
export function rideMeter(output,seconds=20){
  let active=false,previous=null,ms=0,next=0,last='',samples=[];
  const reset=()=>{previous=null;};
  return {
    reset,
    result:()=>active?'Pomiar trwa…':last,
    start(){
      reset();active=true;ms=next=0;samples=[];
      output.hidden=false;output.textContent='Pomiar płynności…';
    },
    cancel(){active=false;output.hidden=true;},
    frame(now){
      if(!active)return;
      const dt=previous===null?0:now-previous;previous=now;
      if(dt<=0)return;
      samples.push(dt);ms+=dt;
      if(ms<next)return;
      next=Math.min(1000*seconds,ms+400);
      const fps=(1000*samples.length/ms).toFixed(1).replace('.',',');
      if(ms<seconds*1000){
        output.textContent=fps+' kl./s · jeszcze '+Math.ceil(seconds-ms/1000)+' s';return;
      }
      active=false;output.hidden=true;
      samples.sort((a,b)=>a-b);
      const p95=Math.round(samples[Math.ceil(.95*samples.length)-1]);
      last='Średnio '+fps+' kl./s · 95% klatek do '+p95+' ms';
      return last;
    }
  };
}
