import {rng,shuffle,returnsOf,rebuild,makeBots,simulate,mean,quantile,buyHold,tailP} from './engine.js';
let active=false;
self.onmessage=async({data})=>{
  if(active)return;active=true;
  try{
    const {prices,config}=data,bots=makeBots(config.bots),real=simulate(prices,bots,config,true),observed=quantile(real.returns,.5),changes=returnsOf(prices),random=rng(config.seed);
    const all=Array.from({length:bots.length},()=>[]),medians=[],familyControls=[[],[],[],[]];
    let first,firstPrices;
    self.postMessage({type:'progress',done:0,total:config.shuffles});
    for(let k=0;k<config.shuffles;k++){
      const path=rebuild(shuffle(changes,random),prices[0]),run=simulate(path,bots,config,k===0);
      if(k===0){first=run;firstPrices=Array.from(path);}
      medians.push(quantile(run.returns,.5));
      for(let i=0;i<bots.length;i++)all[i].push(run.returns[i]);
      for(let f=0;f<4;f++)familyControls[f].push(mean(run.returns.filter((_,i)=>bots[i].type===f)));
      self.postMessage({type:'progress',done:k+1,total:config.shuffles});
      await new Promise(r=>setTimeout(r,0));
    }
    const controls=all.map(a=>({mean:mean(a),low:quantile(a,.05),high:quantile(a,.95)}));
    const families=[0,1,2,3].map(f=>({real:mean(real.returns.filter((_,i)=>bots[i].type===f)),control:mean(familyControls[f])}));
    self.postMessage({type:'result',result:{bots,real,first,firstPrices,controls,medians,observed,p:tailP(observed,medians),nullMedian:quantile(medians,.5),nullLow:quantile(medians,.05),nullHigh:quantile(medians,.95),buyHold:buyHold(prices,config),families,config,completedAt:new Date().toISOString()}});
  }catch(e){self.postMessage({type:'error',message:e.message});}finally{active=false;}
};

