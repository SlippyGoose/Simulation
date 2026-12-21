import {parseCSV,returnsOf,rebuild,shuffle,rng,mean,families,makeBots} from './engine.js';
const $=s=>document.querySelector(s);
let dataset=null,sample=null,result=null,worker=null,page=0,elapsed=0,timer=null;
const pct=(v,d=2)=>(v>=0?'+':'')+(v*100).toFixed(d)+'%';
const plainPct=v=>(v*100).toFixed(1)+'%';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'$'+Number(v).toLocaleString('en-US');
function view(name){
 if(!['experiment','rules','method'].includes(name))name='experiment';
 document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!=='view-'+name);
 document.querySelectorAll('.nav-item').forEach(e=>e.classList.toggle('active',e.dataset.view===name));
 $('#breadcrumb').textContent={experiment:'Experiment',rules:'Bot population',method:'Methodology'}[name];
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view(b.dataset.view);location.hash=b.dataset.view;});
$('#method-link').onclick=()=>view('method');
window.addEventListener('hashchange',()=>view(location.hash.slice(1)));
view(location.hash.slice(1));
const descriptions=[
 ['↘','Buy the dip','Buy after a daily fall at or beyond the threshold. Sell after a daily rise of the same size.'],
 ['↗','Follow momentum','Buy after a daily rise at or beyond the threshold. Sell after a daily fall of the same size.'],
 ['∿','Fade the trend','Buy when the lookback return falls beyond the threshold. Sell when it rises beyond it.'],
 ['⌁','Follow the trend','Buy when the lookback return rises beyond the threshold. Sell when it falls beyond it.']
];
$('#rule-cards').innerHTML=descriptions.map(d=>'<article class="panel rule-card"><span class="rule-symbol">'+d[0]+'</span><h2>'+d[1]+'</h2><p>'+d[2]+'</p></article>').join('');
function setStatus(title,detail,style=''){
 $('#status-title').textContent=title;$('#status-detail').textContent=detail;
 $('#status-strip').className='status-strip '+style;
}
function config(){
 for(const id of ['capital','cost','seed']){if(!$('#'+id).reportValidity())throw new Error('Check the '+id+' field.');}
 return {bots:Number($('#bots').value),shuffles:Number($('#shuffles').value),capital:Number($('#capital').value),costBps:Number($('#cost').value),seed:Number($('#seed').value)};
}
function svgLineChart(a,b,dates){
 const w=760,h=255,p={l:40,r:12,t:12,b:32},iw=w-p.l-p.r,ih=h-p.t-p.b,values=[...a,...b];
 let lo=Math.min(...values),hi=Math.max(...values);const pad=Math.max((hi-lo)*.13,1);lo-=pad;hi+=pad;
 const x=i=>p.l+i/(a.length-1)*iw,y=v=>p.t+(hi-v)/(hi-lo)*ih;
 const path=ar=>Array.from(ar,(v,i)=>(i?'L':'M')+x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ');
 let s='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><defs><linearGradient id="price-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#5c9873" stop-opacity=".13"/><stop offset="1" stop-color="#5c9873" stop-opacity="0"/></linearGradient></defs>';
 for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4,yy=y(v);s+='<line x1="'+p.l+'" x2="'+(w-p.r)+'" y1="'+yy+'" y2="'+yy+'" stroke="#ecf1ed" stroke-dasharray="3 5"/><text x="'+(p.l-10)+'" y="'+(yy+4)+'" text-anchor="end" fill="#8d9c91" font-size="10">'+v.toFixed(0)+'</text>';}
 s+='<path d="'+path(a)+'L'+x(a.length-1)+','+(h-p.b)+'L'+p.l+','+(h-p.b)+'Z" fill="url(#price-fill)"/><path d="'+path(b)+'" fill="none" stroke="#99d9b5" stroke-width="2" stroke-linejoin="round"/><path d="'+path(a)+'" fill="none" stroke="#254e38" stroke-width="2" stroke-linejoin="round"/>';
 for(let i=0;i<5;i++){const k=Math.round((a.length-1)*i/4),d=dates[k];s+='<text x="'+x(k)+'" y="'+(h-8)+'" text-anchor="'+(i===0?'start':i===4?'end':'middle')+'" fill="#8d9c91" font-size="10">'+d.slice(0,7)+'</text>';}
 s+='<circle cx="'+x(a.length-1)+'" cy="'+y(a.at(-1))+'" r="3" fill="#254e38"/>';
 s+='<line id="crosshair" y1="'+p.t+'" y2="'+(h-p.b)+'" stroke="#819f8c" stroke-dasharray="3 3" visibility="hidden"/><rect id="chart-hover-target" x="'+p.l+'" y="'+p.t+'" width="'+iw+'" height="'+ih+'" fill="transparent"/></svg>';
 $('#price-chart').innerHTML=s;
 const hit=$('#chart-hover-target'),cross=$('#crosshair');
 hit.addEventListener('pointermove',e=>{const rect=hit.ownerSVGElement.getBoundingClientRect(),xx=(e.clientX-rect.left)/rect.width*w,k=Math.max(0,Math.min(a.length-1,Math.round((xx-p.l)/iw*(a.length-1))));cross.setAttribute('x1',x(k));cross.setAttribute('x2',x(k));cross.setAttribute('visibility','visible');$('#observations').textContent=dates[k]+' · Historical '+a[k].toFixed(2)+' · Shuffled '+b[k].toFixed(2);});
 hit.addEventListener('pointerleave',()=>{cross.setAttribute('visibility','hidden');$('#observations').textContent=a.length.toLocaleString()+' observations';});
}
function chartDataset(controlPrices){
 const prices=dataset.prices,first=prices[0],a=prices.map(p=>p/first*100);
 const b=controlPrices?controlPrices.map(p=>p/first*100):Array.from(rebuild(shuffle(returnsOf(prices),rng(Number($('#seed').value)||0)),100));
 svgLineChart(a,b,dataset.dates);
 $('#market-growth').textContent=pct(prices.at(-1)/first-1,1);
 $('#date-range').textContent=dataset.dates[0]+' — '+dataset.dates.at(-1);
 $('#observations').textContent=prices.length.toLocaleString()+' observations';
 $('#dataset-adjustment').textContent=dataset.adjusted?'Indexed to 100 - adjusted closes':dataset.adjustment==='price-index'?'Indexed to 100 - price index excludes dividends':'Indexed to 100 - close adjustment not verified';
}
function updateDataset(){
 $('#dataset-info').textContent=dataset.prices.length.toLocaleString()+' daily prices - '+(dataset.adjusted?'adjusted closes':dataset.adjustment==='unknown'?'close values; corporate-action adjustment not documented':dataset.adjustment==='price-index'?'price index; dividends excluded':'close values; adjustment not verified');
 $('#import-error').textContent='';
 result=null;$('#run').disabled=false;$('#results').hidden=true;['real','control','gap'].forEach(x=>$('#stat-'+x).textContent='—');
 setStatus('Ready to explore','Run the population on historical prices and repeated shuffled controls.');
 chartDataset();
}
const builtInDatasets={
 'aapl-long':{file:'aapl-2007-2016.csv',name:'AAPL - Apple long sample',adjusted:false,adjustment:'unknown',source:'Plotly stockdata.csv'},
 msft:{file:'msft-2007-2016.csv',name:'MSFT - Microsoft',adjusted:false,adjustment:'unknown',source:'Plotly stockdata.csv'},
 ibm:{file:'ibm-2007-2016.csv',name:'IBM - IBM',adjusted:false,adjustment:'unknown',source:'Plotly stockdata.csv'},
 sbux:{file:'sbux-2007-2016.csv',name:'SBUX - Starbucks',adjusted:false,adjustment:'unknown',source:'Plotly stockdata.csv'},
 gspc:{file:'gspc-2007-2016.csv',name:'GSPC - S&P 500 price index',adjusted:false,adjustment:'price-index',source:'Plotly stockdata.csv'}
};
let datasetLoadToken=0;
$('#dataset').onchange=async()=>{
 const token=++datasetLoadToken,key=$('#dataset').value;
 if(key==='custom'){dataset=window.importedData;updateDataset();return;}
 if(key==='aapl'){dataset=sample;updateDataset();return;}
 const preset=builtInDatasets[key];
 if(!preset)return;
 $('#run').disabled=true;setStatus('Loading '+preset.name,'Reading the bundled daily price series.');
 try{
  const response=await fetch('./data/'+preset.file);if(!response.ok)throw new Error('Could not load this bundled dataset.');
  const parsed=parseCSV(await response.text());
  if(token!==datasetLoadToken)return;
  dataset={...parsed,name:preset.name,adjusted:preset.adjusted,adjustment:preset.adjustment,source:preset.source};updateDataset();
 }catch(error){if(token===datasetLoadToken){$('#run').disabled=true;setStatus('Dataset could not load',error.message);}}
};
$('#import').onclick=()=>$('#csv').click();
$('#csv').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>10*1024*1024)throw new Error('Use a CSV smaller than 10 MB.');
  const parsed=parseCSV(await file.text());dataset={...parsed,name:file.name};window.importedData=dataset;
  const opt=$('#dataset option[value="custom"]');opt.disabled=false;opt.textContent=file.name;$('#dataset').value='custom';updateDataset();
 }catch(e){$('#import-error').textContent=e.message;}finally{$('#csv').value='';}
};
function busy(isBusy){
 $('#run').disabled=isBusy||!dataset;$('#run').innerHTML=isBusy?'<span class="play">◌</span> Running experiment':'<span class="play">▶</span> Run experiment';
 document.querySelectorAll('.setup input,.setup select,.setup button').forEach(el=>el.disabled=isBusy);
 $('#cancel').hidden=!isBusy;$('#progress-track').hidden=!isBusy;
}
function markStale(){
 $('#bot-count-label').textContent=Number($('#bots').value).toLocaleString()+' fixed rules';
 if(result)setStatus('Settings changed','Displayed results belong to the previous run. Run again to apply these settings.','stale');
 else if(dataset)chartDataset();
}
document.querySelectorAll('.setup input:not([type=file]),.setup select:not(#dataset)').forEach(el=>el.addEventListener('change',markStale));
$('#run').onclick=()=>{
 if(!dataset)return;
 let c;try{c=config();}catch(e){return;}
 if(worker)worker.terminate();
 worker=new Worker('./worker.js',{type:'module'});busy(true);elapsed=performance.now();
 setStatus('Running the historical population','Then testing '+c.shuffles+' shuffled histories. Your browser stays responsive.','busy');
 $('#progress-bar').style.width='0%';
 worker.onmessage=({data})=>{
  if(data.type==='progress'){
   $('#progress-bar').style.width=(data.done/data.total*100)+'%';
   setStatus('Testing the shuffled controls · '+data.done+' / '+data.total,c.bots.toLocaleString()+' bots per history · seed '+c.seed+' · '+((performance.now()-elapsed)/1000).toFixed(1)+'s elapsed','busy');
  }else if(data.type==='result'){
   result={...data.result,dataset:{name:dataset.name,source:dataset.source||'User import or bundled Apple sample',adjusted:dataset.adjusted,observations:dataset.prices.length,dateRange:{start:dataset.dates[0],end:dataset.dates.at(-1)},dates:dataset.dates.slice(),prices:dataset.prices.slice()},version:'1.0'};
   worker.terminate();worker=null;busy(false);render();
   setStatus('Experiment complete',((c.shuffles+1)*c.bots).toLocaleString()+' bot simulations · '+((performance.now()-elapsed)/1000).toFixed(1)+'s · seed '+c.seed);
  }else{fail(data.message);}
 };
 worker.onerror=e=>fail(e.message||'The worker could not run. Open this app through its server, rather than a file URL.');
 worker.postMessage({prices:dataset.prices,config:c});
};
function fail(message){worker?.terminate();worker=null;busy(false);setStatus('Experiment stopped',message);}
$('#cancel').onclick=()=>{worker?.terminate();worker=null;busy(false);setStatus('Experiment canceled',result?'Previous completed results are still shown.':'Change settings or run the experiment again.');};
function histogram(){
 const values=result.medians,observed=result.observed,w=740,h=205,p={l:42,r:20,t:22,b:35},n=Math.min(24,Math.max(8,Math.round(Math.sqrt(values.length)*1.5)));
 let lo=Math.min(...values,observed),hi=Math.max(...values,observed),padding=Math.max((hi-lo)*.08,.0001);lo-=padding;hi+=padding;
 const bins=Array(n).fill(0);values.forEach(v=>bins[Math.min(n-1,Math.floor((v-lo)/(hi-lo)*n))]++);
 const max=Math.max(...bins),iw=w-p.l-p.r,ih=h-p.t-p.b,x=v=>p.l+(v-lo)/(hi-lo)*iw;
 let s='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">';
 for(let i=0;i<=3;i++){const yy=p.t+ih*(1-i/3);s+='<line x1="'+p.l+'" x2="'+(w-p.r)+'" y1="'+yy+'" y2="'+yy+'" stroke="#eaf0eb"/><text x="'+(p.l-10)+'" y="'+(yy+4)+'" text-anchor="end" font-size="10" fill="#8b9b90">'+Math.round(max*i/3)+'</text>';}
 bins.forEach((count,i)=>{const bh=count/max*ih;s+='<rect x="'+(p.l+i/n*iw+2)+'" y="'+(p.t+ih-bh)+'" width="'+Math.max(1,iw/n-4)+'" height="'+bh+'" rx="2" fill="#b6dfc4"><title>'+count+' controls · median '+plainPct(lo+i/n*(hi-lo))+' to '+plainPct(lo+(i+1)/n*(hi-lo))+'</title></rect>';});
 for(let i=0;i<=4;i++){const v=lo+i/4*(hi-lo);s+='<text x="'+x(v)+'" y="'+(h-12)+'" text-anchor="middle" font-size="10" fill="#8b9b90">'+plainPct(v)+'</text>';}
 const xx=x(observed),anchor=xx>w*.75?'end':'start';s+='<line x1="'+xx+'" x2="'+xx+'" y1="'+(p.t-3)+'" y2="'+(h-p.b)+'" stroke="#234e37" stroke-width="2"/><text x="'+(xx+(anchor==='end'?-5:5))+'" y="12" text-anchor="'+anchor+'" font-size="10" fill="#234e37">Historical '+pct(observed)+'</text></svg>';
 $('#null-chart').innerHTML=s;
 const K=result.config.shuffles,pval=result.p.toFixed(3);
 $('#p-tag').textContent='ONE-SIDED p = '+pval;
 const conclusion=result.p<=.05?'The historical population median was higher than most shuffled-control medians. This is evidence that return ordering mattered for these fixed rules under this shuffle model.':'The historical population median was not unusually high compared with the shuffled controls. This run found little evidence that these fixed rules benefited from the original ordering.';
 $('#evidence').innerHTML='<b>'+conclusion+'</b><br>'+K+' shuffled histories. Historical median '+pct(result.observed)+' and typical shuffled median '+pct(result.nullMedian)+'. Shuffled median range from 5th to 95th percentile: '+pct(result.nullLow)+' to '+pct(result.nullHigh)+'. P-value '+pval+'. Minimum possible p-value '+(1/(K+1)).toFixed(3)+'. A small p-value is not proof of a profitable or predictive strategy. Shuffling also removes volatility clustering and other time structure, so results depend on this specific control assumption.';
}
function familyResults(){
 const all=result.families.flatMap(f=>[f.real,f.control]),lo=Math.min(0,...all),hi=Math.max(.00001,...all),span=hi-lo||1;
 $('#family-results').innerHTML=result.families.map((f,i)=>{
 const bar=(v,cls)=>'<div class="family-track"><span class="family-bar '+cls+'" style="left:'+((Math.min(0,v)-lo)/span*100)+'%;width:'+(Math.abs(v)/span*100)+'%"></span></div>';
 return '<div class="family-item"><div><span>'+families[i]+'</span><small>'+pct(f.real)+' / '+pct(f.control)+'</small></div>'+bar(f.real,'real')+bar(f.control,'control')+'</div>';
 }).join('');
}
function ruleText(b){return (b.type===0||b.type===2?'Fall':'Rise')+' ≥ '+(b.threshold*100).toFixed(1)+'%'+(b.type>1?' / '+b.lookback+'d':' / 1d');}
function renderTable(){
 if(!result)return;const family=$('#family-filter').value,search=$('#search').value.trim();
 const ids=result.bots.map((b,i)=>i).filter(i=>(family==='all'||result.bots[i].type===Number(family))&&(!search||String(result.bots[i].id)===search.replace(/^#/,'')));
 const per=12,pages=Math.max(1,Math.ceil(ids.length/per));page=Math.min(page,pages-1);
 $('#table-summary').textContent=ids.length.toLocaleString()+' bots · fixed rules, ordered by ID';
 $('#bot-rows').innerHTML=ids.slice(page*per,(page+1)*per).map(i=>{
 const b=result.bots[i],c=result.controls[i],r=result.real;
 return '<tr><td><b>#'+String(b.id).padStart(5,'0')+'</b><small>'+families[b.type]+'</small></td><td>'+ruleText(b)+'<small>'+money(b.order)+' / buy · '+b.hold+'d max hold'+(b.cooldown?' · '+b.cooldown+'d wait':'')+'</small></td><td class="'+(r.returns[i]>=0?'positive':'negative')+'">'+pct(r.returns[i])+'</td><td>'+pct(c.mean)+'</td><td>'+pct(c.low)+' to '+pct(c.high)+'</td><td>'+plainPct(r.drawdowns[i])+'</td><td>'+r.trades[i]+'</td></tr>';
 }).join('')||'<tr><td colspan="7">No bots match this filter.</td></tr>';
 $('#page-info').textContent='Page '+(page+1)+' of '+pages;
 $('#prev').disabled=page===0;$('#next').disabled=page>=pages-1;
}
function render(){
 $('#results').hidden=false;$('#stat-real').textContent=pct(result.observed);
 $('#stat-control').textContent=pct(result.nullMedian);
 const gap=(result.observed-result.nullMedian)*100;
 $('#stat-gap').textContent=(gap>=0?'+':'')+gap.toFixed(2);
 chartDataset(result.firstPrices);histogram();familyResults();page=0;renderTable();
 const bh=result.buyHold;$('#stat-real').nextElementSibling.textContent='Buy & hold benchmark: '+pct(bh);
}
$('#family-filter').onchange=()=>{page=0;renderTable();};$('#search').oninput=()=>{page=0;renderTable();};
$('#prev').onclick=()=>{page--;renderTable();};$('#next').onclick=()=>{page++;renderTable();};
$('#export-csv').onclick=()=>{
 if(!result)return;
 const rows=[['bot_id','family','threshold','order_dollars','holding_observations','lookback_observations','cooldown_observations','historical_return','control_mean','control_5_percentile','control_95_percentile','maximum_drawdown','trade_count','average_exposure']];
 result.bots.forEach((b,i)=>{const c=result.controls[i],r=result.real;rows.push([b.id,families[b.type],b.threshold,b.order,b.hold,b.lookback,b.cooldown,r.returns[i],c.mean,c.low,c.high,r.drawdowns[i],r.trades[i],r.exposure[i]]);});
 const csv=rows.map(row=>row.map(value=>{const v=String(value??'');return /[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(',')).join('\r\n');
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='market-pattern-lab-bots-seed-'+result.config.seed+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('#export').onclick=()=>{
 if(!result)return;
 const output={...result,method:{primaryStatistic:'median terminal bot return',tail:'upper, including ties',pFormula:'(1 + controls >= observed) / (1 + shuffles)',execution:'next close after signal',costModel:'proportional per side; terminal liquidation included',seedGenerator:'mulberry32 (32-bit seed)',shuffle:'Fisher-Yates without replacement',datasetObservations:result.dataset.observations,datasetDateRange:result.dataset.dateRange,numberOfBots:result.config.bots,transactionCostBasisPointsPerSide:result.config.costBps,numberOfControls:result.config.shuffles,experimentTimestamp:result.completedAt,ruleVersion:'1.0',limitations:'Exchangeability control; not proof of predictability. Rules and settings must be fixed before independent validation.'}};
 const blob=new Blob([JSON.stringify(output,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='market-pattern-lab-seed-'+result.config.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('#run').disabled=true;
try{
 const response=await fetch('./data/aapl.csv');if(!response.ok)throw new Error('Historical sample could not load. Import a CSV to continue.');
 sample={...parseCSV(await response.text()),name:'AAPL · Plotly historical sample'};dataset=sample;updateDataset();$('#run').disabled=false;
}catch(e){setStatus('Import a dataset to begin',e.message);$('#price-chart').innerHTML='<div class="empty-chart">Import daily prices to preview the control experiment.</div>';}

