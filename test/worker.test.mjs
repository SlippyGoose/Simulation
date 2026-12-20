import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCSV,simulate,makeBots,quantile} from '../dist/engine.js';
test('daily rule grid contains distinct effective rules',()=>{
 const bots=makeBots(10000);
 for(let type=0;type<4;type++){
  const rules=bots.filter(b=>b.type===type).map(b=>[b.threshold,b.order,b.hold,type<2?b.cooldown:b.lookback].join('/'));
  assert.equal(new Set(rules).size,2500);
 }
});
test('cooldown skips the required full observations between purchases',()=>{
 const b={type:0,threshold:.01,order:100,hold:100,lookback:1,cooldown:2};
 const p=[100,90,80,70,60,50];
 const delayed=simulate(p,[b],{capital:1000,costBps:0});
 const every=simulate(p,[{...b,cooldown:0}],{capital:1000,costBps:0});
 assert.equal(delayed.trades[0],3);assert.equal(every.trades[0],5);
});
test('entire worker pipeline agrees with direct backtest and repeats from seed',async()=>{
 const data=parseCSV(await readFile(new URL('../dist/data/aapl.csv',import.meta.url),'utf8'));
 const config={bots:1000,shuffles:19,capital:10000,costBps:10,seed:42};
 let messages=[];globalThis.self={postMessage:m=>messages.push(m)};
 await import('../dist/worker.js');
 const run=async()=>{messages=[];await self.onmessage({data:{prices:data.prices,config}});return messages.at(-1);};
 const first=await run();assert.equal(first.type,'result');
 const second=await run();assert.deepEqual(first.result.medians,second.result.medians);
 const r=first.result,raw=simulate(data.prices,makeBots(1000),config);
 assert.deepEqual(r.real.returns,raw.returns);
 assert.equal(r.observed,quantile(raw.returns,.5));
 assert.equal(r.controls.length,1000);assert.equal(r.medians.length,19);
 assert.equal(messages.filter(m=>m.type==='progress').length,20);
 assert.ok(r.real.returns.every(Number.isFinite));
 assert.ok(r.controls.every(c=>c.low<=c.high&&Number.isFinite(c.mean)));
 assert.ok(Math.abs(r.firstPrices.at(-1)-data.prices.at(-1))<1e-8);
 assert.ok(r.p>=.05&&r.p<=1);
});

