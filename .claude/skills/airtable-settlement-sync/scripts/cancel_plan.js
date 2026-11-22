const fs=require('fs');const S=process.argv[2];
const dec=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const ss=fs.readFileSync(S+'/xl/xl/sharedStrings.xml','utf8');
const strs=[...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join('')));
const sh=fs.readFileSync(S+'/xl/xl/worksheets/sheet1.xml','utf8');
const want=['N','T'];const by=new Map();
for(const rm of sh.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){if(rm[1]==='1')continue;const o={};
  for(const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!want.includes(cm[1]))continue;const v=/<v>([\s\S]*?)<\/v>/.exec(cm[3]||'');if(!v)continue;o[cm[1]]=/t="s"/.test(cm[2])?strs[+v[1]]:v[1];}
  const ph=(o.T||'').replace(/\D/g,'');if(!ph)continue;const st=o.N||'';(by.get(ph)||by.set(ph,[]).get(ph)).push(st)}
const nm=v=>v&&typeof v==='object'?v.name:(v||'');const n=p=>(p||'').replace(/\D/g,'');
let allC=0,mixed=0;const cancelPh=new Set(),mixedPh=new Set();
for(const [ph,sts] of by){const c=sts.filter(s=>s.startsWith('취소')).length;if(!c)continue;if(c===sts.length){cancelPh.add(ph);allC++}else{mixedPh.add(ph);mixed++}}
console.log('전화번호 수',by.size,'| 주문이 전부 취소',allC,'| 취소+진행/완료 혼재(제외 대상)',mixed);
const yw=JSON.parse(fs.readFileSync(S+'/yw_full.json')),skb=JSON.parse(fs.readFileSync(S+'/skb_full.json'));
const tally={},tallyS={},cands=[];let ywPh=new Set(),skbPh=new Set(),mixLeads=0;
for(const r of yw){const f=r.cellValuesByFieldId||{},p=n(f.fldJhTtp8uMVaC2UU);
  if(mixedPh.has(p))mixLeads++;
  if(!cancelPh.has(p))continue;ywPh.add(p);const s=nm(f.fldUMp2SCnlcb5Csd)||'(비어 있음=진행 중)';tally[s]=(tally[s]||0)+1;cands.push({id:r.id,status:s,owner:nm(f.fldIeckVj6avFQJLe)})}
for(const r of skb){const f=r.cellValuesByFieldId||{},p=n(f.fldbnmvxehjROiU7F);if(!cancelPh.has(p))continue;skbPh.add(p);const s=nm(f.fldd1dH8O0oHM4uUy)||(f.fldz9BIdqOEuyA3XA?'(설치완료 체크)':'(비어 있음)');tallyS[s]=(tallyS[s]||0)+1}
console.log('영원 TM A 리드(취소 확정 번호)',Object.values(tally).reduce((a,b)=>a+b,0),tally);
console.log('SKB 고객(취소 확정 번호)',Object.values(tallyS).reduce((a,b)=>a+b,0),tallyS);
console.log('혼재 번호의 영원 TM A 리드(제외)',mixLeads);
const byPhone={};for(const r of yw){const p=n((r.cellValuesByFieldId||{}).fldJhTtp8uMVaC2UU);if(cancelPh.has(p))byPhone[p]=(byPhone[p]||0)+1}
console.log('번호당 리드 2건 이상',Object.values(byPhone).filter(v=>v>1).length);
fs.writeFileSync(S+'/cancel_candidates.json',JSON.stringify(cands));
// --- targets with ids
const T_YW=cands.filter(c=>c.status==='결제 완료'||c.status.startsWith('(비어')).map(c=>c.id);
const T_SKB=[];for(const r of skb){const f=r.cellValuesByFieldId||{},p=n(f.fldbnmvxehjROiU7F);if(cancelPh.has(p)&&nm(f.fldd1dH8O0oHM4uUy)==='결제 완료')T_SKB.push(r.id)}
fs.writeFileSync(S+'/targets.json',JSON.stringify({yw:T_YW,skb:T_SKB}));
console.log('targets yw',T_YW.length,'skb',T_SKB.length);
