import assert from 'node:assert/strict';
export function charm(g,key,run,qa){
 const cast=()=>{key('KeyE');run(.15);key('KeyE',false)};
 if(['aquamarine','jade'].includes(g.id)){
   cast();assert.ok(!qa.state.crystals.includes(g.id),'ground spell must not open wind shield');
   key('Space');run(.15);key('Space',false);
 }
 if(['amber','amethyst'].includes(g.id)){
   cast();run(.2);assert.ok(!qa.state.crystals.includes(g.id),'one spell must not open echo shield');
 }
 cast();
}
