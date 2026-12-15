import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const src = readFileSync(new URL('../js/page/mk-side-faces.js',import.meta.url),'utf8');
test('cancelled first sip animation releases the layer and applies the latest drink exactly once',async()=>{
  const reach={}, layer={}, card={isConnected:true};
  const pi={isConnected:true,getAttribute:()=> 'hold.webp'};
  const pd={style:{},animate:()=>reach};
  const ps={offsetWidth:184,animate(){},querySelector:q=>q==='.pd'?pd:pi};
  const fig={isConnected:true,closest:()=>layer,querySelector:()=>ps};
  let paints=0;
  const c={window:{Promise},Image:class { decode(){return Promise.resolve()} },
    petSrc:()=> 'before.webp', ART:'.webp', read:()=>({}),petKind:()=> 'lacis',
    held:()=>true,paint:()=>paints++,fitNames(){}};
  vm.runInNewContext(src.slice(src.indexOf('  function drinkIt('),src.indexOf('  // the drink\'s answer:')),c);
  assert(c.drinkIt(card,fig,'philips','sip'));
  await new Promise(resolve=>setImmediate(resolve));
  layer.__sip=2;
  reach.oncancel();
  assert.equal(layer.__sip,0);
  assert.equal(pi.src,'hold.webp');
  assert.equal(pd.style.opacity,'');
  assert.equal(paints,1);
});
