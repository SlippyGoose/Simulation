export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function shuffle(values, random) {
  const out = Float64Array.from(values);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const v = out[i]; out[i] = out[j]; out[j] = v; }
  return out;
}
export function returnsOf(prices) { return prices.slice(1).map((p, i) => p / prices[i] - 1); }
export function rebuild(returns, start = 100) { const p = new Float64Array(returns.length + 1); p[0] = start; for (let i=0;i<returns.length;i++) p[i+1]=p[i]*(1+returns[i]); return p; }
export const families = ['Buy the dip', 'Follow momentum', 'Fade the trend', 'Follow the trend'];
export function makeBots(count) {
  const bots=[];
  // A nested, deterministic grid: count changes never alter existing bot rules.
  for(let i=0;i<count;i++){
    const k=Math.floor(i/4), type=i%4;
    bots.push({ id:i+1,type,threshold:(5+k%20)/1000,order:[100,200,400,800,1200][Math.floor(k/20)%5],hold:[5,10,20,40,60][Math.floor(k/100)%5],lookback:type<2?1:[5,10,20,40,60][Math.floor(k/500)%5],cooldown:type<2?[0,1,2,5,10][Math.floor(k/500)%5]:0 });
  }
  return bots;
}
export function simulate(prices,bots,{capital,costBps},track=false) {
  const n=bots.length,cost=costBps/10000;
  const cash=new Float64Array(n).fill(capital), shares=new Float64Array(n), ages=new Int32Array(n), pending=new Int8Array(n), lastBuy=new Int32Array(n).fill(-1000), peaks=new Float64Array(n).fill(capital), dd=new Float64Array(n), trades=new Uint32Array(n), exposure=new Float64Array(n), curve=[];
  let tradeDays=0;
  for(let t=1;t<prices.length;t++){
    const price=prices[t];
    let total=0;
    for(let i=0;i<n;i++){
      const b=bots[i];
      if(shares[i]>0) ages[i]++;
      if((pending[i]<0||ages[i]>=b.hold)&&shares[i]>0){
        cash[i]+=shares[i]*price*(1-cost); shares[i]=0; ages[i]=0; trades[i]++;
      }else if(pending[i]>0&&cash[i]>0.01&&t-lastBuy[i]>(b.cooldown||0)){
        const spend=Math.min(cash[i],b.order); shares[i]+=spend/(price*(1+cost)); cash[i]-=spend; lastBuy[i]=t; trades[i]++;
      }
      const equity=cash[i]+shares[i]*price;
      peaks[i]=Math.max(peaks[i],equity);dd[i]=Math.max(dd[i],1-equity/peaks[i]);
      exposure[i]+=shares[i]*price/equity;
      total+=equity;
      // Signal observed at this close; pending order executes at the next close.
      const back=b.type<2?1:b.lookback;
      if(t>=back){
        const change=price/prices[t-back]-1, sign=(b.type===0||b.type===2)?-1:1;
        pending[i]=change*sign>=b.threshold?1:change*sign<=-b.threshold?-1:0;
      }else pending[i]=0;
    }
    tradeDays++;
    if(track)curve.push(total/n);
  }
  const results=new Float64Array(n);
  const last=prices[prices.length-1];
  for(let i=0;i<n;i++){
    if(shares[i]>0)trades[i]++;
    const terminal=cash[i]+shares[i]*last*(1-cost);
    dd[i]=Math.max(dd[i],1-terminal/peaks[i]);
    results[i]=terminal/capital-1;
    exposure[i]/=Math.max(1,tradeDays);
  }
  if(track&&curve.length)curve[curve.length-1]=capital*(1+mean(results));
  return {returns:results,drawdowns:dd,trades,exposure,curve:track?[capital,...curve]:[]};
}
export const mean = a => a.reduce((s,v)=>s+v,0)/a.length;
export function quantile(values,q){const a=Array.from(values).sort((x,y)=>x-y),x=(a.length-1)*q,i=Math.floor(x);return a[i]+(a[Math.ceil(x)]-a[i])*(x-i);}
export function buyHold(prices,config){const c=config.costBps/10000;return prices.at(-1)/prices[0]*(1-c)/(1+c)-1;}
export function parseCSV(text){
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(x=>x.trim());
  if(lines.length<3)throw new Error('CSV needs a header and at least two daily prices.');
  const split=line=>{const cells=[];let v='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){v+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){cells.push(v.trim());v='';}else v+=c;}if(quoted)throw new Error('CSV contains an unclosed quote.');cells.push(v.trim());return cells;};
  const h=split(lines[0]).map(x=>x.toLowerCase().replace(/[\s_.-]/g,''));
  const di=h.findIndex(x=>x==='date'||x==='timestamp');
  let pi=h.findIndex(x=>x==='adjclose'||x==='adjustedclose'||x==='adjusted'||x.endsWith('adjusted'));
  const adjusted=pi>=0;
  if(pi<0)pi=h.findIndex(x=>x==='close'||x.endsWith('close'));
  if(di<0||pi<0)throw new Error('Use Date and Adj Close (preferred) or Close column headers.');
  const rows=lines.slice(1).map((line,i)=>{
    const c=split(line),date=c[di],price=Number(c[pi]);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Row '+(i+2)+': use a valid YYYY-MM-DD date.');
    if(!c[pi]||!Number.isFinite(price)||price<=0)throw new Error('Row '+(i+2)+': prices must be finite and positive.');
    return {date,price};
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if(rows.some((r,i)=>i&&r.date===rows[i-1].date))throw new Error('Duplicate dates found. Use one row per trading day.');
  if(rows.length>20000)throw new Error('Please use at most 20,000 daily observations.');
  return {dates:rows.map(x=>x.date),prices:rows.map(x=>x.price),adjusted};
}
export function tailP(observed,controls){return (1+controls.filter(x=>x>=observed).length)/(controls.length+1);}

