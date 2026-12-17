/* Staff Tracker add-on: ដាក់ក្រោយ <script> ចុងក្រោយ, មុន </body> */
"use strict";
(()=>{
const KEY='st-data-v1';
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const hm=()=>new Date().toTimeString().slice(0,5);
const clean=s=>String(s).replace(/[<>&"]/g,'').trim();
const L=(en,km)=>lang==='km'?km:en;
const byId=id=>E.find(e=>e.id===id);

/* ---- load ---- */
let D=null;try{D=JSON.parse(store.get(KEY))}catch(e){}
if(D){E.splice(0,E.length,...D.E);ACC.splice(0,ACC.length,...D.ACC)}
else{ACC.forEach(a=>a.eid=E[a.e].id);
  D={day:day(),next:49,qr:'',prof:{},photo:'',leaves:LEAVE.map((l,n)=>({n,eid:E[l.e].id,type:l.type,d:l.d,r:l.r,status:'Pending'}))}}
if(D.day!==day()){D.day=day();E.forEach(e=>{e.i=e.o='—';if(e.s!=='leave')e.s='absent'})}
const save=()=>store.set(KEY,JSON.stringify({...D,E,ACC}));
const sync=()=>{for(let i=ACC.length-1;i>=0;i--){const a=ACC[i];a.e=E.findIndex(e=>e.id===a.eid);if(a.e<0)ACC.splice(i,1)}
  D.leaves=D.leaves.filter(l=>byId(l.eid))};

/* ---- new views ---- */
const head=(h,btn)=>`<div class="page-head"><div><h2>${h}</h2></div><div class="actions">${btn}</div></div>`;
const table=(cols,rows)=>`<div class="card"><div class="tbl-wrap"><table><thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
const btn=(act,id,txt,cls='ghost sm')=>`<button class="btn ${cls}" data-act="${act}" data-id="${id}">${txt}</button>`;
['attendance','leave','qr'].forEach(v=>{
  const s=el('section','view');s.id='v-'+v;$('.content').appendChild(s);VIEWS.push(v);NAVMAP[v]=v;
  $(`#nav a[href="#${v}"]`).dataset.go=v});
Object.assign(T.en,{t_attendance:'Attendance',s_attendance:'Today’s records',t_leave:'Leave',s_leave:'Requests and approvals',t_qr:'Office QR',s_qr:'Check-in code'});
Object.assign(T.km,{t_attendance:'វត្តមាន',s_attendance:'កំណត់ត្រាថ្ងៃនេះ',t_leave:'ច្បាប់',s_leave:'សំណើ និងការអនុម័ត',t_qr:'QR ការិយាល័យ',s_qr:'កូដចុះវត្តមាន'});

function views(){
  $('#v-attendance').innerHTML=head(t('t_attendance'),btn('csv','',t('exportCsv')))+table([t('thEmp'),t('thIn'),t('thOut'),t('thStatus'),''],
    E.map(e=>`<tr><td>${person(e)}</td><td class="tnum">${e.i}</td><td class="tnum">${e.o}</td><td>${chip(e.s)}</td><td class="r">${e.s==='leave'?'':e.i==='—'?btn('in',e.id,L('Check in','ចូល'),'sm'):e.o==='—'?btn('out',e.id,L('Check out','ចេញ')):''}</td></tr>`).join(''));
  $('#v-leave').innerHTML=head(t('t_leave'),'')+
    `<div class="card"><div class="toolbar"><select class="sel" id="lv-e">${E.map(e=>`<option value="${e.id}">${nameOf(e)}</option>`).join('')}</select><select class="sel" id="lv-t">${['lvAnnual','lvSick','lvSpecial'].map(k=>`<option value="${k}">${t(k)}</option>`).join('')}</select><input class="inp" type="date" id="lv-a" style="width:160px" value="${day()}"><input class="inp" type="date" id="lv-b" style="width:160px" value="${day()}">${btn('req','',L('Request leave','ស្នើសុំច្បាប់'),'')}</div></div>`+
    table([t('thEmp'),L('Type','ប្រភេទ'),L('Dates','កាលបរិច្ឆេទ'),t('thStatus'),''],
    D.leaves.map(l=>`<tr><td>${person(byId(l.eid))}</td><td>${t(l.type)}</td><td>${l.r}</td><td><span class="chip ${{Pending:'late',Approved:'ok',Rejected:'absent'}[l.status]}">${{Pending:L('Pending','រង់ចាំ'),Approved:L('Approved','បានអនុម័ត'),Rejected:L('Rejected','បានបដិសេធ')}[l.status]}</span></td><td class="r">${l.status==='Pending'?btn('Approved',l.n,t('approve'),'sm')+' '+btn('Rejected',l.n,t('reject')):''}</td></tr>`).join(''));
  $('#v-qr').innerHTML=head(t('t_qr'),btn('qr','',L('New code','បង្កើតកូដថ្មី'),''))+`<div class="card card-b" style="display:grid;place-items:center"><div id="qrBox" style="background:#fff;padding:16px;border-radius:12px"></div></div>`;
  drawQR();
}
function drawQR(){
  if(!D.qr)D.qr='STAFF-'+Math.random().toString(36).slice(2,10);
  const b=$('#qrBox');b.innerHTML='';
  if(window.QRCode)new QRCode(b,{text:D.qr,width:220,height:220});else b.textContent=D.qr;
}
const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';s.onload=drawQR;document.head.appendChild(s);

/* ---- keep original renders, add sync + save ---- */
const dash0=renderDash,team0=renderTeam,acc0=renderAcc,list0=renderLeaveList,all0=renderAll;
const counts=()=>{const n=D.leaves.filter(l=>l.status==='Pending').length;$('#nav .count').textContent=n;$('#v-dashboard .card-h .chip.late').textContent=n};
renderLeaveList=()=>{
  const p=D.leaves.filter(l=>l.status==='Pending');
  LEAVE.splice(0,LEAVE.length,...p.map(l=>({...l,e:E.findIndex(e=>e.id===l.eid)})));list0();
  $$('#leaveList .row-act').forEach((r,i)=>$$('button',r).forEach((b,j)=>b.onclick=()=>decide(p[i].n,j?'Approved':'Rejected')));counts()};
renderDash=()=>{sync();dash0();save()};
renderTeam=()=>{sync();team0();save()};
renderAcc=()=>{sync();acc0();
  $('#a-emp').innerHTML=E.filter(e=>!ACC.some(a=>a.eid===e.id)).map(e=>`<option value="${e.id}">${nameOf(e)}</option>`).join('');save()};
renderAll=()=>{sync();all0();views();save()};
const refresh=()=>{renderAll();toast('saveOk')};
function decide(n,status){D.leaves.find(l=>l.n===+n).status=status;refresh()}

/* ---- actions ---- */
$('.content').addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act]');if(!b)return;
  const {act,id}=b.dataset,e=byId(id);
  if(act==='in'){e.i=hm();e.s=e.i>'09:05'?'late':'ok';refresh()}
  else if(act==='out'){e.o=hm();refresh()}
  else if(act==='Approved'||act==='Rejected')decide(id,act);
  else if(act==='qr'){D.qr='';drawQR();save()}
  else if(act==='req'){const a=$('#lv-a').value,z=$('#lv-b').value;if(!a||z<a)return toast('',L('Check the dates','សូមពិនិត្យកាលបរិច្ឆេទ'));
    D.leaves.push({n:Date.now(),eid:$('#lv-e').value,type:$('#lv-t').value,d:(new Date(z)-new Date(a))/864e5+1,r:a+' – '+z,status:'Pending'});refresh()}
  else if(act==='csv')csv();
});
function csv(){
  const u=URL.createObjectURL(new Blob(['\ufeffID,Name,Check-in,Check-out,Status\n'+E.map(e=>[e.id,e.en,e.i,e.o,e.s].join(',')).join('\n')],{type:'text/csv'}));
  const a=el('a');a.href=u;a.download=`attendance-${day()}.csv`;a.click();URL.revokeObjectURL(u);
}
$$('[data-toast="tExport"],[data-toast="tManual"]').forEach(b=>b.replaceWith(Object.assign(b.cloneNode(true),{onclick:b.dataset.toast==='tExport'?csv:()=>go('attendance')})));

$('#saveEmp').onclick=()=>{
  const miss=REQ.find(([id])=>!$('#'+id).value.trim());
  if(miss){toast('missing');$('#'+miss[0]).focus();return}
  const v=id=>clean($('#'+id).value),id='ST-'+String(D.next++).padStart(4,'0');
  const j=new Date(($('#f-join').value||day())+'T00:00');
  E.push({id,kh:v('f-kh'),en:v('f-en'),pos:[v('f-pos'),v('f-pos')],d:+v('f-dept'),ph:v('f-phone'),j:j.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}),s:'absent',i:'—',o:'—',c:'c'+(1+E.length%6)});
  const u=v('f-user');if($('#mkAcc').checked&&u&&!ACC.some(a=>a.u===u))ACC.push({u,eid:id,role:$('#f-role').selectedIndex?'admin':'employee',last:['—','—'],st:'active'});
  ['f-kh','f-en','f-phone','f-pos','f-user','f-mail','f-addr','f-nid','f-ec','f-ep'].forEach(i=>$('#'+i).value='');
  $('#f-id').value='ST-'+String(D.next).padStart(4,'0');$('#pvId').textContent=$('#f-id').value;
  renderAll();toast('saved');go('team');
};
$('#accOk').onclick=()=>{
  const u=clean($('#a-user').value),eid=$('#a-emp').value;
  if(!u||!eid||ACC.some(a=>a.u===u))return toast('',L('Username is empty or taken','ឈ្មោះអ្នកប្រើទទេ ឬមានរួចហើយ'));
  ACC.push({u,eid,role:$('#a-role').selectedIndex?'admin':'employee',last:['—','—'],st:'active'});closeM();renderAll();toast('accMade');
};
let delAcc=null;const del0=$('#delOk').onclick;
document.addEventListener('click',e=>{if(e.target.closest('[data-adel]'))delAcc=e.target.closest('[data-adel]').dataset.adel;else if(e.target.closest('[data-del]'))delAcc=null},true);
$('#delOk').onclick=()=>{if(delAcc){ACC.splice(ACC.findIndex(a=>a.u===delAcc),1);delAcc=null;closeM();renderAll();toast('saveOk')}else{del0();renderAll()}};

/* ---- profile + photo ---- */
Object.entries(D.prof).forEach(([k,v])=>$('#'+k).value=v);
const paint=()=>{if(D.photo)[$('#profAv'),$('.me .av')].forEach(a=>{a.innerHTML='';const i=new Image();i.src=D.photo;a.appendChild(i)})};
$('#editSave').addEventListener('click',()=>{$$('.pf').forEach(i=>D.prof[i.id]=i.value);save()});
$('#editCancel').addEventListener('click',()=>{Object.entries(D.prof).forEach(([k,v])=>$('#'+k).value=v)});
$('#savePhoto').addEventListener('click',()=>{D.photo=$('#profAv img')?.src||'';save()});
$('#gSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){empQ=$('#empSearch').value=e.target.value;renderTeam();go('team')}});

renderAll();paint();
})();