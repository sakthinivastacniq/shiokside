// Dependency-free preflight: validate both embedded browser scripts and exercise every navigation screen.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,2);scripts.forEach(s=>new Function(s));
const nodes={};const el=k=>nodes[k]??=({innerHTML:'',value:'',addEventListener(){},showModal(){},close(){},querySelector(){return null},remove(){}});
const document={getElementById:el,addEventListener(){},querySelector(){return null},createElement(){return {setAttribute(){},remove(){}}},body:{append(){}}};
const window={addEventListener(){},scrollTo(){}};const location={hash:''};const cache={};const localStorage={getItem:k=>cache[k]||null,setItem:(k,v)=>cache[k]=v};
const smoke=`
let tested=0;for(const [m,groups] of Object.entries(navs)){mode=m;for(const group of groups)for(const screen of group.slice(1)){page=screen;render();if(!document.getElementById('main').innerHTML.includes('DEVELOPMENT PREVIEW'))throw Error('Missing '+screen);tested++}}
query='chicken rice under $6';filters={...filterDefaults};if(getResults().length!==1||getResults()[0].id!=='a')throw Error('Search failed');
query='';filters.diet='Vegan';if(getResults().map(p=>p.id).join()!=='e')throw Error('Diet filter failed');
toggle('follows','a');toggle('saved','a');if(!S.follows.includes('a')||!S.saved.includes('a'))throw Error('Follow/save failed');
vote('r1',1);vote('r1',1);if(S.votes.r1!==0)throw Error('Vote toggle failed');
reviewStep=3;reviewDraft={place:'a',ratings:{Taste:5,Value:4},text:'Smoke test review',price:'4.50',cal:'620',photos:[]};advanceReview();if(S.points!==15||S.reviews[0].text!=='Smoke test review')throw Error('Review failed');
credit('a',{amount:'8'});redeem('a');if(S.loyalty.a!==0)throw Error('Loyalty failed');
S.plan='Verified';if(entitled('Growth'))throw Error('Plan gating failed');S.plan='Intelligence';if(!entitled('Pro')||entitled('Enterprise'))throw Error('Plan gating failed');
saveMenu({name:'Test dish',price:'5.25',description:'Example'});if(!S.menus.some(x=>x.name==='Test dish'))throw Error('Menu failed');
submitContribution({place:'a',dish:'Test dish',notes:'Example'});if(S.reports.length!==1)throw Error('Contribution failed');
return tested;`;
const count=new Function('document','window','location','localStorage','requestAnimationFrame','structuredClone','crypto','setTimeout','clearTimeout','confirm',scripts.join('\n')+smoke)(document,window,location,localStorage,()=>{},structuredClone,{randomUUID:()=>Math.random().toString(36)},()=>0,()=>{},()=>true);
console.log('PASS: '+count+' screens and 9 functional checks. DOM shim, not a browser E2E test.');
