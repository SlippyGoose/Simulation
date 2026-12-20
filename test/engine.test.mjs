import test from 'node:test';
import assert from 'node:assert/strict';
import {rng,shuffle,rebuild,returnsOf,makeBots,simulate,parseCSV,tailP,buyHold} from '../dist/engine.js';
test('shuffle preserves returns multiset and compounded endpoint',()=>{
 const p=[100,98,105,91,102],r=returnsOf(p),s=shuffle(r,rng(42));
 assert.deepEqual(Array.from(s).sort(),r.slice().sort());
 assert.ok(Math.abs(rebuild(s,100).at(-1)-102)<1e-10);
 assert.deepEqual(shuffle(r,rng(42)),shuffle(r,rng(42)));
});
test('10,000 rules are distinct and stable as the population grows',()=>{
 const bots=makeBots(10000);
 assert.equal(new Set(bots.map(({id,...b})=>JSON.stringify(b))).size,10000);
 assert.deepEqual(bots.slice(0,100),makeBots(100));
});
test('a dip cannot buy at the close that generated the signal',()=>{
 const b=[{type:0,threshold:.02,order:200,hold:100,lookback:1}];
 const r=simulate([100,90,180],b,{capital:1000,costBps:0},true);
 assert.equal(r.returns[0],0);assert.equal(r.trades[0],2);
 assert.deepEqual(r.curve,[1000,1000,1000]);
});
test('cash cap, terminal liquidation, and two-sided costs are accounted for',()=>{
 const b=[{type:0,threshold:.02,order:2000,hold:100,lookback:1}];
 const r=simulate([100,90,90],b,{capital:1000,costBps:100});
 assert.ok(Math.abs(r.returns[0]-((.99/1.01)-1))<1e-12);
 assert.equal(r.trades[0],2);
});
test('holding limit exits at its future close',()=>{
 const b=[{type:0,threshold:.02,order:200,hold:1,lookback:1}];
 const r=simulate([100,90,100,110,120],b,{capital:1000,costBps:0});
 assert.ok(Math.abs(r.returns[0]-.02)<1e-12);assert.equal(r.trades[0],2);
});
test('buy-and-hold uses the same round trip cost model',()=>{
 assert.ok(Math.abs(buyHold([100,110],{costBps:100})-(1.1*.99/1.01-1))<1e-12);
});
test('CSV chooses adjusted prices, sorts dates and rejects ambiguity',()=>{
 assert.deepEqual(parseCSV('Date,Close,Adj Close\n2020-01-03,11,10\n2020-01-02,10,9').prices,[9,10]);
 assert.throws(()=>parseCSV('Date,Close\n2020-01-01,0\n2020-01-02,10'));
 assert.throws(()=>parseCSV('Date,Close\n2020-01-01,10\n2020-01-01,11'));
 assert.throws(()=>parseCSV('Date,Close\n2020-02-30,10\n2020-03-01,11'));
});
test('Monte Carlo tail probability includes original observation and ties',()=>{
 assert.equal(tailP(5,[1,2,3,4]),.2);assert.equal(tailP(3,[1,3,4]),.75);
});
test('constant prices cannot create profit and cannot make cash negative',()=>{
 for(const capital of [100,10000]){
 const r=simulate([100,100,100,100],makeBots(10000),{capital,costBps:10});
 assert.ok(r.returns.every(v=>v===0));assert.ok(r.trades.every(v=>v===0));
 }
});

