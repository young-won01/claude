// 작업 4: 정산 결제 건인데 Airtable 최종 결과가 비어 있는 리드 → "결제 완료" 대상 계산 (읽기 전용)
// 사용: node pay_plan.js "<scratch>" "<출력폴더>" [최대 변경 건수=50]
// 입력: <scratch>/xl/xl/... (정산 xlsx 압축 해제본), <scratch>/yw_full.json, <scratch>/skb_full.json
// 출력: <scratch>/pay_targets.json, <출력폴더>/결제완료_변경목록_YYYYMMDD.csv, <출력폴더>/결제완료_변경전_백업_YYYYMMDD.csv
const fs=require('fs'),path=require('path');
const S=process.argv[2],OUT=process.argv[3],MAX=+(process.argv[4]||50);
if(!S||!OUT){console.error('usage: node pay_plan.js <scratch> <outdir> [max]');process.exit(2)}
const dec=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const ss=fs.readFileSync(S+'/xl/xl/sharedStrings.xml','utf8');
const strs=[...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]).join('')));
const sh=fs.readFileSync(S+'/xl/xl/worksheets/sheet1.xml','utf8');
const want=['A','B','C','E','F','N','S','T'];const orders=[];
for(const rm of sh.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)){if(rm[1]==='1')continue;const o={};
  for(const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!want.includes(cm[1]))continue;const v=/<v>([\s\S]*?)<\/v>/.exec(cm[3]||'');if(!v)continue;o[cm[1]]=/t="s"/.test(cm[2])?strs[+v[1]]:v[1];}
  orders.push({no:o.A,dt:o.B,store:o.C,ch:o.E||'미분류',amt:o.F,st:o.N||'',name:o.S,ph:(o.T||'').replace(/\D/g,'')});}

// 주문일시(KST): 엑셀 일련번호 또는 "YYYY-MM-DD HH:MM(:SS)" 문자열 → epoch ms. 해석 불가면 NaN
const KST=9*3600e3;
const toMs=v=>{if(v==null||v==='')return NaN;const s=String(v).trim();
  if(/^\d+(\.\d+)?$/.test(s))return Date.UTC(1899,11,30)+parseFloat(s)*864e5-KST;
  const m=/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  return m?Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0))-KST:NaN};
const fmt=ms=>isNaN(ms)?'':new Date(ms+KST).toISOString().slice(0,16).replace('T',' ');

// 결제 번호: 취소…·입금 대기중이 아닌 주문이 1건 이상
const PAID=o=>o.ph&&!o.st.startsWith('취소')&&o.st!=='입금 대기중';
const paidBy=new Map();
for(const o of orders)if(PAID(o))(paidBy.get(o.ph)||paidBy.set(o.ph,[]).get(o.ph)).push(o);

const n=p=>(p||'').replace(/\D/g,'');const nm=v=>v&&typeof v==='object'?v.name:(v||'');
const yw=JSON.parse(fs.readFileSync(S+'/yw_full.json')),skb=JSON.parse(fs.readFileSync(S+'/skb_full.json'));
const leads=new Map();const add=(p,l)=>{if(!p)return;(leads.get(p)||leads.set(p,[]).get(p)).push(l)};
for(const r of yw){const f=r.cellValuesByFieldId||{};const done=nm(f.fldUMp2SCnlcb5Csd);
  add(n(f.fldJhTtp8uMVaC2UU),{id:r.id,base:'영원 TM A',key:'yw',owner:nm(f.fldIeckVj6avFQJLe),done,blank:!done,stage:nm(f.fldHyMoH3jAtmSJOs),inflow:f.fldlXZFkpEvJZovji||r.createdTime})}
for(const r of skb){const f=r.cellValuesByFieldId||{};const fin=nm(f.fldd1dH8O0oHM4uUy),inst=!!f.fldz9BIdqOEuyA3XA;
  add(n(f.fldbnmvxehjROiU7F),{id:r.id,base:'SKB 영원 TM A',key:'skb',owner:nm(f.fldnC89ZCGUR6GqSo),done:fin||(inst?'설치완료':''),blank:!fin&&!inst,stage:nm(f.fldToJZ3WEfP8KTEx),inflow:f.fldrOltsd8uFrdaeX||r.createdTime})}

const CONV=new Set(['결제 완료','설치완료']);
const rows=[];const T={yw:[],skb:[]};const cnt={변경:0,'중복 리드':0,'확인 필요(결제 후 재문의)':0};const byOwner={};
for(const [ph,os] of paidBy){const ls=leads.get(ph);if(!ls)continue;
  const open=ls.filter(l=>l.blank);if(!open.length)continue;
  const conv=ls.some(l=>CONV.has(l.done));
  const last=os.reduce((a,b)=>toMs(b.dt)>toMs(a.dt)?b:a,os[0]);const lastMs=Math.max(...os.map(o=>toMs(o.dt)).filter(x=>!isNaN(x)));
  for(const l of open){let res;
    if(conv)res='중복 리드';
    else if(isFinite(lastMs)&&!isNaN(Date.parse(l.inflow))&&Date.parse(l.inflow)>lastMs)res='확인 필요(결제 후 재문의)';
    else{res='변경';T[l.key].push(l.id);const k=l.owner||'미배정';byOwner[k]=(byOwner[k]||0)+1}
    cnt[res]++;rows.push({l,o:last,res,orders:os.length})}}

const total=T.yw.length+T.skb.length;const apply=total<=MAX;
fs.writeFileSync(S+'/pay_targets.json',JSON.stringify({apply,max:MAX,yw:T.yw,skb:T.skb}));
console.log('결제 번호',paidBy.size,'| 대상 영원 TM A',T.yw.length,'| 대상 SKB',T.skb.length,'| 합계',total);
console.log('처리 구분',cnt);console.log('담당자별(변경)',byOwner);
if(!apply)console.log(`!! 변경 대상 ${total}건이 한도 ${MAX}건을 넘음 → apply=false, 수정하지 말고 사용자 확인 필요`);

const ymd=new Date(Date.now()+KST).toISOString().slice(0,10).replace(/-/g,'');
fs.mkdirSync(OUT,{recursive:true});
const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
const ord={'변경':0,'확인 필요(결제 후 재문의)':1,'중복 리드':2};
rows.sort((a,b)=>ord[a.res]-ord[b.res]||(a.l.owner||'~').localeCompare(b.l.owner||'~'));
const head=['처리결과','담당자','Airtable 베이스','record_id','변경 전 상태','진행 단계','Airtable 유입시간','고객명','휴대폰번호','최근 결제 주문번호','주문일시','주문상태','주문유입채널','주문금액','매장명','결제 주문 수'];
const L=[head.map(q).join(',')];
for(const {l,o,res,orders:c} of rows)L.push([res==='변경'&&!apply?'변경 보류(한도 초과)':res,l.owner||'미배정',l.base,l.id,'(비어 있음)',l.stage,String(l.inflow||'').slice(0,16).replace('T',' '),o.name,o.ph.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'),o.no,fmt(toMs(o.dt))||o.dt,o.st,o.ch,o.amt,o.store,c].map(q).join(','));
const listF=path.join(OUT,`결제완료_변경목록_${ymd}.csv`);fs.writeFileSync(listF,'﻿'+L.join('\r\n'),'utf8');
const B=[['record_id','베이스','변경 전','변경 후'].map(q).join(',')];
for(const {l,res} of rows)if(res==='변경')B.push([l.id,l.base,'',`결제 완료`].map(q).join(','));
const bakF=path.join(OUT,`결제완료_변경전_백업_${ymd}.csv`);fs.writeFileSync(bakF,'﻿'+B.join('\r\n'),'utf8');
console.log('saved',listF);console.log('saved',bakF);
