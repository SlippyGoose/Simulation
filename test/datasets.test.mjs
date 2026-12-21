import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCSV} from '../dist/engine.js';
test('all five bundled long-period market series are complete and parseable',async()=>{
 for(const ticker of ['aapl','msft','ibm','sbux','gspc']){
  const text=await readFile(new URL('../dist/data/'+ticker+'-2007-2016.csv',import.meta.url),'utf8');
  const d=parseCSV(text);
  assert.equal(d.prices.length,2306,ticker+' observation count');
  assert.equal(d.dates[0],'2007-01-03',ticker+' first date');
  assert.equal(d.dates.at(-1),'2016-03-01',ticker+' last date');
  assert.ok(d.prices.every(Number.isFinite),ticker+' finite prices');
  assert.equal(d.adjusted,false,ticker+' source adjustment status is left unverified');
 }
 const apple=parseCSV(await readFile(new URL('../dist/data/aapl.csv',import.meta.url),'utf8'));
 assert.equal(apple.adjusted,true);
 assert.equal(apple.prices.length,506);
});\n