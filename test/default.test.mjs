import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCSV} from '../dist/engine.js';
test('default 10,000-bot / 99-control experiment completes with consistent output',async t=>{
 const data=parseCSV(await readFile(new URL('../dist/data/aapl.csv',import.meta.url),'utf8'));
 let result;globalThis.self={postMessage:m=>{if(m.type==='error')throw new Error(m.message);if(m.type==='result')result=m.result;}};
 await import('../dist/worker.js');
 await self.onmessage({data:{prices:data.prices,config:{bots:10000,shuffles:99,capital:10000,costBps:10,seed:42}}});
 assert.equal(result.bots.length,10000);assert.equal(result.medians.length,99);
 assert.ok(result.real.returns.every(Number.isFinite));
 assert.ok(result.real.returns.every(v=>v>=-1));
 assert.ok(result.controls.every(c=>[c.mean,c.low,c.high].every(Number.isFinite)&&c.low<=c.high));
 assert.ok(result.p>=.01&&result.p<=1);
 t.diagnostic('Historical median '+(result.observed*100).toFixed(3)+'%; control median '+(result.nullMedian*100).toFixed(3)+'%; p='+result.p.toFixed(3));
});

