const Prefs = {
  lang: localStorage.getItem('st_lang') || 'en',
  theme: localStorage.getItem('st_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  lateAfter: localStorage.getItem('st_late') || '09:00'
};
const t = (k, v) => { let s = (I18N[Prefs.lang][k] ?? I18N.en[k] ?? k); if (v) for (const x in v) s = s.replace('{'+x+'}', v[x]); return s; };

/* =====================================================================
   HELPERS
   ===================================================================== */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const ymd = (d=new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const nowHM = () => { const d=new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const locale = () => Prefs.lang==='km' ? 'km-KH' : 'en-US';
const initials = n => (String(n).trim().split(/\s+/).map(w=>[...w][0]).slice(0,2).join('') || '?').toUpperCase();
const avc = n => 'c'+([...String(n)].reduce((a,c)=>a+c.charCodeAt(0),0)%5);
const fmtDate = (s, long=false) => new Date(s+'T00:00:00').toLocaleDateString(locale(), long ? {weekday:'long',year:'numeric',month:'long',day:'numeric'} : {month:'short',day:'numeric',year:'numeric'});
const uid = () => Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
function toast(msg){ const w=$('#toasts'); const d=document.createElement('div'); d.className='toast'; d.textContent=msg; w.appendChild(d); setTimeout(()=>{d.style.transition='.3s';d.style.opacity=0;setTimeout(()=>d.remove(),300)},2300); }

const IC = {
  dashboard:'<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  attendance:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  leave:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  team:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  accounts:'<path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z"/>',
  qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M17 17h3v3"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const TABS = ['dashboard','attendance','leave','team','accounts','qr','profile'];

/* =====================================================================
   DATA LAYER — real API first, automatic demo-mode fallback
   ===================================================================== */
const Store = {
  demo:false,
  data:{ employees:[], attendance:[], leave:[], users:[], me:{username:'admin',role:'Administrator',email:''}, qrToken:'' },

  async http(url, opts={}){
    const r = await fetch(url, { credentials:'same-origin', headers:{'Content-Type':'application/json'}, ...opts });
    if (r.status === 401) { location.href = CONFIG.loginPath; throw new Error('unauth'); }
    if (!r.ok){ let m=''; try{ const j=await r.json(); m=j.error||j.message||''; }catch{}
      const e=new Error(m||('HTTP '+r.status)); e.status=r.status; e.url=url; e.method=(opts.method||'GET'); throw e; }
    return r.status === 204 ? null : r.json().catch(()=>null);
  },
  N:{
    emp:e=>({id:String(e.id ?? e._id), name:e.name ?? e.full_name ?? '', role:e.role ?? e.position ?? e.title ?? '', email:e.email ?? '', phone:e.phone ?? ''}),
    att:a=>({id:String(a.id ?? a._id), employeeId:String(a.employeeId ?? a.employee_id ?? a.user_id), date:String(a.date ?? a.check_in_date ?? (a.created_at||a.check_in||'').slice(0,10)), time:String(a.time ?? a.check_in_time ?? (a.created_at||a.check_in||'').slice(11,16))}),
    lv:l=>({id:String(l.id ?? l._id), employeeId:String(l.employeeId ?? l.employee_id), from:String(l.from ?? l.start_date ?? '').slice(0,10), to:String(l.to ?? l.end_date ?? '').slice(0,10), type:l.type ?? 'Annual', reason:l.reason ?? '', status:String(l.status ?? 'pending').toLowerCase()}),
    usr:u=>({id:String(u.id ?? u._id), username:u.username ?? u.name ?? '', role:u.role ?? 'admin', email:u.email ?? ''})
  },
  async load(){
    try{
      const arr = x => Array.isArray(x) ? x : (x?.data ?? x?.rows ?? x?.items ?? []);
      const [e,a,l,u] = await Promise.all([
        this.http(CONFIG.api.employees), this.http(CONFIG.api.attendance),
        this.http(CONFIG.api.leave).catch(()=>[]), this.http(CONFIG.api.users).catch(()=>[])
      ]);
      const D=this.data;
      D.employees=arr(e).map(this.N.emp); D.attendance=arr(a).map(this.N.att);
      D.leave=arr(l).map(this.N.lv); D.users=arr(u).map(this.N.usr);
      try{ const m=await this.http(CONFIG.api.me); D.me=this.N.usr(m.user ?? m); }catch{}
      this.demo=false;
    }catch(err){
      if (err.message==='unauth') return;
      this.demo=true; this.loadDemo();
    }
    this.data.qrToken = localStorage.getItem('st_qr') || uid()+uid();
    localStorage.setItem('st_qr', this.data.qrToken);
  },
  loadDemo(){
    const saved = localStorage.getItem('st2_demo');
    if (saved) { Object.assign(this.data, JSON.parse(saved)); return; }
    const D=this.data, today=ymd();
    D.employees=[
      {id:'e1',name:'Dara Mean',role:'Intern',email:'dara@example.com',phone:'012 345 678'},
      {id:'e2',name:'Optimus Prime',role:'Developer',email:'optimus@example.com',phone:'098 765 432'},
      {id:'e3',name:'Sokha Chan',role:'Designer',email:'sokha@example.com',phone:'077 222 111'},
      {id:'e4',name:'Sreyneang Lim',role:'Project Manager',email:'sreyneang@example.com',phone:'069 555 888'}
    ];
    D.attendance=[]; let seed=7; const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
    for(let i=1;i<=34;i++){ const d=new Date(); d.setDate(d.getDate()-i); if([0,6].includes(d.getDay())) continue;
      D.employees.forEach(e=>{ const r=rnd(); if(r<.08) return; const h=r<.7?8:9; const m=Math.floor(rnd()*(h===8?55:50)); D.attendance.push({id:uid(),employeeId:e.id,date:ymd(d),time:`${pad(h)}:${pad(m)}`}); }); }
    D.attendance.push({id:uid(),employeeId:'e1',date:today,time:'16:21'},{id:uid(),employeeId:'e2',date:today,time:'16:19'});
    const tm=new Date(); tm.setDate(tm.getDate()+1); const tm2=new Date(); tm2.setDate(tm2.getDate()+3);
    D.leave=[
      {id:uid(),employeeId:'e4',from:today,to:today,type:'Sick',reason:'Doctor appointment',status:'approved'},
      {id:uid(),employeeId:'e3',from:ymd(tm),to:ymd(tm2),type:'Annual',reason:'Family trip to Kampot',status:'pending'}
    ];
    D.users=[{id:'u1',username:'darwinadmin',role:'admin',email:'darwin@example.com'}];
    D.me={username:'darwinadmin',role:'Administrator',email:'darwin@example.com'};
    this.persist();
  },
  persist(){ if(!this.demo) return; const {employees,attendance,leave,users,me}=this.data; localStorage.setItem('st2_demo',JSON.stringify({employees,attendance,leave,users,me})); },
  async mut(demoFn, req){ if(this.demo){ demoFn(); this.persist(); } else { await this.http(...req); await this.load(); } },

  addEmployee(p){ return this.mut(()=>this.data.employees.push({id:uid(),...p}), [CONFIG.api.employees,{method:'POST',body:JSON.stringify({...p,full_name:p.name,fullName:p.name,position:p.role,title:p.role})}]); },
  delEmployee(id){ return this.mut(()=>{const D=this.data;D.employees=D.employees.filter(e=>e.id!==id);D.attendance=D.attendance.filter(a=>a.employeeId!==id);D.leave=D.leave.filter(l=>l.employeeId!==id);}, [`${CONFIG.api.employees}/${id}`,{method:'DELETE'}]); },
  addAttendance(p){ return this.mut(()=>this.data.attendance.push({id:uid(),...p}), [CONFIG.api.attendance,{method:'POST',body:JSON.stringify({employeeId:p.employeeId,employee_id:p.employeeId,date:p.date,time:p.time})}]); },
  delAttendance(id){ return this.mut(()=>{this.data.attendance=this.data.attendance.filter(a=>a.id!==id)}, [`${CONFIG.api.attendance}/${id}`,{method:'DELETE'}]); },
  addLeave(p){ return this.mut(()=>this.data.leave.push({id:uid(),status:'pending',...p}), [CONFIG.api.leave,{method:'POST',body:JSON.stringify({...p,employee_id:p.employeeId,start_date:p.from,end_date:p.to})}]); },
  setLeave(id,status){ return this.mut(()=>{const l=this.data.leave.find(x=>x.id===id); if(l) l.status=status;}, [`${CONFIG.api.leave}/${id}`,{method:'PATCH',body:JSON.stringify({status})}]); },
  addUser(p){ return this.mut(()=>this.data.users.push({id:uid(),role:'admin',username:p.username,email:p.email}), [CONFIG.api.users,{method:'POST',body:JSON.stringify(p)}]); },
  delUser(id){ return this.mut(()=>{this.data.users=this.data.users.filter(u=>u.id!==id)}, [`${CONFIG.api.users}/${id}`,{method:'DELETE'}]); }
};

const empById = id => Store.data.employees.find(e=>e.id===id);
const isWeekend = ds => [0,6].includes(new Date(ds+'T00:00:00').getDay());
function statusOn(ds, emp){
  if (ds > ymd()) return {key:'future'};
  const D=Store.data;
  if (D.leave.some(l=>l.employeeId===emp.id && l.status==='approved' && l.from<=ds && ds<=l.to)) return {key:'leave'};
  const rec=D.attendance.filter(a=>a.employeeId===emp.id && a.date===ds).sort((a,b)=>a.time.localeCompare(b.time))[0];
  if (rec) return {key: rec.time>Prefs.lateAfter?'late':'ok', time:rec.time, rec};
  return {key:'none'};
}
const stLabel = k => t('s_'+k);
const personCell = (e, sub) => `<div class="cell-who"><div class="avatar ${avc(e.name)}">${esc(initials(e.name))}</div><div><b>${esc(e.name)}</b>${sub?`<br><small>${esc(sub)}</small>`:''}</div></div>`;

/* =====================================================================
   OVERLAYS: modal, confirm, drawer, command palette, fullscreen QR
   ===================================================================== */
function closeTop(){ const o=$$('.modal-bg,.drawer-bg,.pal-bg,.fs-bg').pop(); if(o){o.remove();return true;} return false; }
function modal({title, lead='', body, submit=t('save'), onSubmit}){
  const bg=document.createElement('div'); bg.className='modal-bg';
  bg.innerHTML=`<form class="modal"><h3>${esc(title)}</h3>${lead?`<p class="lead">${esc(lead)}</p>`:''}${body}<div class="actions"><button type="button" class="btn ghost sm" data-x>${t('cancel')}</button><button class="btn sm">${esc(submit)}</button></div></form>`;
  document.body.appendChild(bg);
  bg.addEventListener('mousedown',e=>{ if(e.target===bg||e.target.dataset.x!==undefined) bg.remove(); });
  const f=$('form',bg);
  f.addEventListener('submit', async e=>{
    e.preventDefault();
    try{ await onSubmit(Object.fromEntries(new FormData(f))); bg.remove(); }
    catch(err){
      if(['unauth','validation'].includes(err.message)) return;
      console.error(err);
      let box=$('.form-error',f); if(!box){ box=document.createElement('div'); box.className='form-error'; $('.actions',f).before(box); }
      box.textContent = (err.status===404||err.status===405)
        ? `Server route not found: ${err.method} ${err.url} (HTTP ${err.status}). Add this route in server.js.`
        : (err.message||t('err'));
    }
  });
  setTimeout(()=>f.querySelector('input:not([type=hidden]),select,textarea')?.focus(),40);
}
const confirmBox = (msg, ok=t('yes_delete')) => new Promise(res=>{
  const bg=document.createElement('div'); bg.className='modal-bg';
  bg.innerHTML=`<div class="modal"><h3>${esc(msg)}</h3><div class="actions"><button class="btn ghost sm" data-n>${t('cancel')}</button><button class="btn danger sm" data-y>${esc(ok)}</button></div></div>`;
  document.body.appendChild(bg);
  const done=v=>{bg.remove();res(v)};
  bg.onmousedown=e=>{ if(e.target===bg) done(false); };
  $('[data-n]',bg).onclick=()=>done(false); $('[data-y]',bg).onclick=()=>done(true);
  $('[data-y]',bg).focus();
});
function drawer(html){
  const bg=document.createElement('div'); bg.className='drawer-bg';
  bg.innerHTML=`<aside class="drawer">${html}</aside>`; document.body.appendChild(bg);
  bg.addEventListener('mousedown',e=>{ if(e.target===bg) bg.remove(); });
  return bg;
}
const fld = (label,name,type='text',extra='') => `<div class="field"><label>${label}</label><input name="${name}" type="${type}" ${extra}></div>`;
const empSelect = (name='employeeId', sel='') => `<div class="field"><label>${t('employee_l')}</label><select name="${name}" required>${Store.data.employees.map(e=>`<option value="${esc(e.id)}" ${e.id===sel?'selected':''}>${esc(e.name)}</option>`).join('')}</select></div>`;

function openAddEmployee(){
  modal({title:t('add_emp'),submit:t('add_emp'),
    body:fld(t('full_name'),'name','text','required')+fld(t('position'),'role','text','placeholder="Developer"')+fld(t('email'),'email','email')+fld(t('phone'),'phone','tel'),
    onSubmit:async d=>{ await Store.addEmployee(d); toast(t('emp_added')); render(); }});
}
function openCheckin(pre=''){
  if(!Store.data.employees.length) return toast(t('add_first'));
  modal({title:t('manual_checkin'),submit:t('check_in'),
    body:empSelect('employeeId',pre)+fld(t('date'),'date','date',`value="${ymd()}" required`)+fld(t('time'),'time','time',`value="${nowHM()}" required`),
    onSubmit:async d=>{ await Store.addAttendance(d); toast(t('checkin_saved')); render(); }});
}
function openLeave(){
  if(!Store.data.employees.length) return toast(t('add_first'));
  modal({title:t('new_request'),submit:t('submit'),
    body:empSelect()+`<div class="field"><label>${t('type')}</label><select name="type"><option value="Annual">${t('annual')}</option><option value="Sick">${t('sick')}</option><option value="Personal">${t('personal')}</option><option value="Other">${t('other')}</option></select></div>`
      +fld(t('from'),'from','date',`value="${ymd()}" required`)+fld(t('to'),'to','date',`value="${ymd()}" required`)
      +`<div class="field"><label>${t('reason')}</label><textarea name="reason" rows="2"></textarea></div>`,
    onSubmit:async d=>{ if(d.to<d.from){ toast(t('to_after_from')); throw new Error('validation'); } await Store.addLeave(d); toast(t('leave_added')); render(); }});
}
function openAccount(){
  modal({title:t('create_account'),submit:t('create_account'),
    body:fld(t('username'),'username','text','required autocomplete="off"')+fld(t('email'),'email','email')+fld(t('password'),'password','password','required minlength="6" autocomplete="new-password"'),
    onSubmit:async d=>{ await Store.addUser(d); toast(t('acc_created')); render(); }});
}

/* ---- employee drawer ---- */
function openEmployee(id){
  const e=empById(id); if(!e) return;
  const c={ok:0,late:0,leave:0,none:0}; const recent=[];
  let d=new Date(), counted=0;
  for(let i=0;i<60 && counted<30;i++){ const ds=ymd(d); if(!isWeekend(ds)){ counted++; const s=statusOn(ds,e); if(c[s.key]!==undefined) c[s.key]++; if(s.rec && recent.length<8) recent.push({ds,time:s.time,k:s.key}); } d.setDate(d.getDate()-1); }
  const worked=c.ok+c.late, base=worked+c.none, pct=base?Math.round(worked/base*100):0, C=2*Math.PI*36;
  const bg=drawer(`
    <button class="icon-btn close" data-close>✕</button>
    <div class="avatar lg ${avc(e.name)}">${esc(initials(e.name))}</div>
    <h3 style="font-size:24px;margin:14px 0 2px;letter-spacing:-.03em;font-weight:800">${esc(e.name)}</h3>
    <div style="color:var(--muted)">${esc(e.role||t('employee'))}</div>
    <div style="color:var(--muted);font-size:12.5px;margin-top:6px;line-height:1.6">${esc(e.email)||t('no_email')}${e.phone?' · '+esc(e.phone):''}</div>
    <div class="ring"><svg viewBox="0 0 84 84"><circle class="bg" cx="42" cy="42" r="36"/><circle class="fg" cx="42" cy="42" r="36" stroke-dasharray="${C}" stroke-dashoffset="${C}" id="rg"/></svg>
      <div><b>${pct}%</b><div style="color:var(--muted);font-size:12px">${t('rate')} · ${t('last30')}</div></div></div>
    <div class="mini"><div><b>${c.ok}</b><small>${t('s_ok')}</small></div><div><b>${c.late}</b><small>${t('s_late')}</small></div><div><b>${c.leave}</b><small>${t('s_leave')}</small></div><div><b>${c.none}</b><small>${t('absent')}</small></div></div>
    <h3 style="margin:18px 0 6px;font-size:14px">${t('recent_rec')}</h3>
    ${recent.map(r=>`<div class="item"><div class="who"><b>${fmtDate(r.ds)}</b></div><span class="chip ${r.k}">${stLabel(r.k)}</span><span class="time">${esc(r.time)}</span></div>`).join('')||`<div class="empty">${t('no_records')}</div>`}
    <div style="display:flex;gap:8px;margin-top:20px;flex-wrap:wrap"><button class="btn sm" data-ci>${t('manual_checkin')}</button><button class="btn ghost sm" data-rm>${t('remove')}</button></div>`);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ const g=$('#rg',bg); if(g) g.style.strokeDashoffset=C*(1-pct/100); }));
  $('[data-close]',bg).onclick=()=>bg.remove();
  $('[data-ci]',bg).onclick=()=>{ bg.remove(); openCheckin(e.id); };
  $('[data-rm]',bg).onclick=async()=>{ if(await confirmBox(t('rm_emp'))){ await Store.delEmployee(e.id); bg.remove(); toast(t('emp_removed')); render(); } };
}

/* ---- QR helpers ---- */
const checkinLink = () => location.origin + CONFIG.checkinPath + '?t=' + encodeURIComponent(Store.data.qrToken);
async function copyLink(){ try{ await navigator.clipboard.writeText(checkinLink()); toast(t('copied')); }catch{ prompt('Copy:',checkinLink()); } }
function drawQR(el,size=180){
  el.innerHTML=''; if(!window.QRCode){ el.innerHTML='<small>QR library not loaded (check internet)</small>'; return; }
  new QRCode(el,{text:checkinLink(),width:size,height:size,colorDark:'#0f1b2d',colorLight:'#ffffff',correctLevel:QRCode.CorrectLevel.M});
}
function qrDataUrl(size=420){ const h=document.createElement('div'); drawQR(h,size); return new Promise(r=>setTimeout(()=>r(h.querySelector('canvas')?.toDataURL()||h.querySelector('img')?.src),80)); }
async function printQR(){
  const src=await qrDataUrl(420), w=window.open('','_blank'); if(!w) return toast(t('err'));
  w.document.write(`<title>Office QR</title><body style="font-family:system-ui,sans-serif;text-align:center;padding:50px"><h1 style="font-size:44px;margin-bottom:24px">${esc(t('scan'))}</h1><img src="${src}" style="width:420px"><p style="color:#555;margin-top:20px">${esc(checkinLink())}</p><script>onload=()=>print()<\/script>`); w.document.close();
}
function fullscreenQR(){
  const bg=document.createElement('div'); bg.className='fs-bg';
  bg.innerHTML=`<div><h2>${t('qr_title')}</h2><div class="qr-box"><div id="fsQR"></div></div><p>${t('tap_close')}</p></div>`;
  document.body.appendChild(bg); drawQR($('#fsQR'),Math.min(420,innerWidth-120)); bg.onclick=()=>bg.remove();
}

/* ---- command palette ---- */
function openPalette(){
  if($('.pal-bg')) return;
  const bg=document.createElement('div'); bg.className='pal-bg';
  bg.innerHTML=`<div class="pal"><input placeholder="${esc(t('search'))}" autofocus><ul></ul></div>`;
  document.body.appendChild(bg);
  const input=$('input',bg), ul=$('ul',bg); let items=[], sel=0;
  const base=()=>[
    ...TABS.map(id=>({g:t('cmd_nav'),label:t('tab_'+id),hint:'↵',run:()=>{location.hash=id;}})),
    {g:t('cmd_act'),label:t('add_emp'),run:openAddEmployee},{g:t('cmd_act'),label:t('manual_checkin'),run:()=>openCheckin()},
    {g:t('cmd_act'),label:t('new_request'),run:openLeave},{g:t('cmd_act'),label:t('create_account'),run:openAccount},
    {g:t('cmd_act'),label:t('toggle_theme'),run:toggleTheme},{g:t('cmd_act'),label:t('toggle_lang'),run:toggleLang},
    ...Store.data.employees.map(e=>({g:t('cmd_people'),label:e.name,hint:e.role,run:()=>openEmployee(e.id)}))
  ];
  const draw=()=>{
    const q=input.value.trim().toLowerCase();
    items=base().filter(i=>!q||(i.label+' '+(i.hint||'')).toLowerCase().includes(q));
    sel=Math.min(sel,Math.max(items.length-1,0)); let g='';
    ul.innerHTML=items.map((it,i)=>{ const h=it.g!==g?`<li class="grp">${esc(it.g)}</li>`:''; g=it.g; return h+`<li data-i="${i}" class="${i===sel?'sel':''}"><span>${esc(it.label)}</span>${it.hint?`<small>${esc(it.hint)}</small>`:''}</li>`; }).join('')||`<li class="grp">${t('no_results')}</li>`;
    $('.sel',ul)?.scrollIntoView({block:'nearest'});
  };
  const go=i=>{ const it=items[i]; if(!it) return; bg.remove(); it.run(); };
  input.oninput=()=>{sel=0;draw()};
  input.onkeydown=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();sel=(sel+1)%items.length;draw();}
    else if(e.key==='ArrowUp'){e.preventDefault();sel=(sel-1+items.length)%items.length;draw();}
    else if(e.key==='Enter'){e.preventDefault();go(sel);}
  };
  ul.onclick=e=>{ const li=e.target.closest('li[data-i]'); if(li) go(+li.dataset.i); };
  bg.onmousedown=e=>{ if(e.target===bg) bg.remove(); };
  draw();
}

/* =====================================================================
   VIEWS
   ===================================================================== */
const Views={};

function headline(total,late,ok,leave){
  const arrived=late+ok, rest=total-arrived-leave;
  if(!total) return t('hl_none');
  if(rest<=0) return arrived===0 ? t('hl_leave') : late===arrived ? t('hl_all_late') : late ? t('hl_n_late',{n:late}) : t('hl_all_ok');
  return t('hl_wait',{n:rest});
}
function weekData(){
  const emps=Store.data.employees, out=[];
  for(let i=6;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); const ds=ymd(d); const c={ok:0,late:0,leave:0};
    emps.forEach(e=>{ const s=statusOn(ds,e); if(c[s.key]!==undefined) c[s.key]++; });
    out.push({ds,...c,label:d.toLocaleDateString(locale(),{weekday:'short'}),today:i===0}); }
  return out;
}

Views.dashboard=()=>{
  const D=Store.data, today=ymd(), emps=D.employees;
  const st=emps.map(e=>({e,s:statusOn(today,e)})), cnt=k=>st.filter(x=>x.s.key===k).length;
  const total=emps.length, late=cnt('late'), ok=cnt('ok'), leave=cnt('leave'), none=cnt('none'), arrived=late+ok;
  const bars=st.map((x,i)=>`<i class="${x.s.key==='late'?'late':x.s.key==='ok'?'ok':x.s.key==='leave'?'leave':''}" style="animation-delay:${i*90}ms"></i>`).join('')||'<i></i>';
  const wk=weekData(), tot=Math.max(total,1);
  const wkOk=wk.reduce((a,d)=>a+d.ok,0), wkAll=wk.reduce((a,d)=>a+d.ok+d.late,0), rate7=wkAll?Math.round(wkOk/wkAll*100):0;
  const recent=D.attendance.filter(a=>a.date===today && empById(a.employeeId)).sort((a,b)=>b.time.localeCompare(a.time)).slice(0,5);
  const upcoming=D.leave.filter(l=>l.to>=today && l.status!=='rejected' && empById(l.employeeId)).sort((a,b)=>a.from.localeCompare(b.from)).slice(0,4);
  const pendingN=D.leave.filter(l=>l.status==='pending').length;
  return `
  <div class="bento">
    <section class="hero rise">
      <div>
        <div class="date"><span class="live"><i></i>${t('live')}</span><span id="clock"></span></div>
        <div class="row"><h2>${esc(headline(total,late,ok,leave))}</h2><div class="big"><b data-count="${arrived}">${arrived}</b><span>/${total}</span></div></div>
      </div>
      <div><div class="bars">${bars}</div>
        <div class="legend"><span><b>${late}</b> ${t('late_short')}</span><span><b>${ok}</b> ${t('ontime_short')}</span><span><b>${leave}</b> ${t('on_leave').toLowerCase()}</span><span><b>${none}</b> ${t('not_in')}</span></div></div>
    </section>

    <section class="qr-card rise">
      <div class="tag"><i></i>${t('qr_active')}</div>
      <h3>${t('scan')}</h3>
      <div class="qr-box"><div id="dashQR"></div></div>
      <div class="qr-actions"><button class="btn sm" id="bPrint">${t('print_qr')}</button><button class="btn ghost sm" id="bCopy">${t('copy_link')}</button></div>
    </section>

    <section class="stats">
      <div class="stat rise"><small>${t('employees')}</small><b data-count="${total}">${total}</b></div>
      <div class="stat rise"><small>${t('on_time')}<i style="background:var(--accent)"></i></small><b data-count="${ok}">${ok}</b></div>
      <div class="stat rise ${late?'hl':''}"><small>${t('late')}<i style="background:var(--warn)"></i></small><b data-count="${late}">${late}</b></div>
      <div class="stat rise"><small>${t('on_leave')}<i style="background:var(--info)"></i></small><b data-count="${leave}">${leave}</b></div>
    </section>

    <section class="card chart rise">
      <div class="card-head"><h3>${t('last7')}</h3><span class="rate">${t('rate7')} <b>${rate7}%</b></span></div>
      <div class="week">${wk.map((d,i)=>`<div class="col ${d.today?'today':''}"><div class="stack" title="${esc(fmtDate(d.ds))}">
          <div class="s-ok" style="height:${d.ok/tot*100}%;--d:${i}"></div><div class="s-late" style="height:${d.late/tot*100}%;--d:${i}"></div><div class="s-leave" style="height:${d.leave/tot*100}%;--d:${i}"></div></div><span>${esc(d.label)}</span></div>`).join('')}</div>
      <div class="chart-legend" style="margin-top:14px"><span><i style="background:var(--accent)"></i>${t('s_ok')}</span><span><i style="background:var(--warn)"></i>${t('s_late')}</span><span><i style="background:var(--info)"></i>${t('s_leave')}</span></div>
    </section>

    <section class="card recent rise">
      <div class="card-head"><h3>${t('checkins')}</h3><button class="link" data-go="attendance">${t('view_all')}</button></div>
      ${recent.map(a=>{const e=empById(a.employeeId),l=a.time>Prefs.lateAfter;return `<div class="item" style="cursor:pointer" data-emp="${esc(e.id)}"><div class="avatar ${avc(e.name)}">${esc(initials(e.name))}</div><div class="who"><b>${esc(e.name)}</b><small>${esc(e.role||t('employee'))} · ${t('verified')}</small></div><span class="chip ${l?'late':'ok'}">${l?t('s_late'):t('s_ok')}</span><span class="time">${esc(a.time)}</span></div>`}).join('')||`<div class="empty">${t('no_checkins')}</div>`}
    </section>

    <section class="card quick rise">
      <div class="card-head"><h3>${t('quick')}</h3></div>
      <div class="qa">
        <button data-act="add-emp">${t('add_emp')} <span>→</span></button>
        <button data-act="checkin">${t('qa_checkin')} <span>→</span></button>
        <button data-act="leave-go">${t('qa_leave')}${pendingN?` (${pendingN})`:''} <span>→</span></button>
        <button data-act="acc">${t('qa_acc')} <span>→</span></button>
      </div>
    </section>

    <section class="card upcoming rise">
      <div class="card-head"><h3>${t('upcoming')}</h3><button class="link" data-go="leave">${t('view_all')}</button></div>
      ${upcoming.map(l=>{const e=empById(l.employeeId);return `<div class="item"><div class="avatar ${avc(e.name)}">${esc(initials(e.name))}</div><div class="who"><b>${esc(e.name)}</b><small>${fmtDate(l.from)}${l.to!==l.from?' → '+fmtDate(l.to):''} · ${esc(l.reason||l.type)}</small></div><span class="chip ${l.status}">${t(l.status)}</span>${l.status==='pending'?`<button class="btn sm" data-quick-ok="${esc(l.id)}">${t('approve')}</button>`:''}</div>`}).join('')||`<div class="empty">${t('no_upcoming')}</div>`}
    </section>
  </div>`;
};
Views.dashboard.after=()=>{
  drawQR($('#dashQR'),168); $('#bPrint').onclick=printQR; $('#bCopy').onclick=copyLink;
  $$('[data-quick-ok]').forEach(b=>b.onclick=async()=>{ await Store.setLeave(b.dataset.quickOk,'approved'); toast(t('leave_set',{s:t('approved')})); render(); });
  $$('[data-emp]').forEach(r=>r.onclick=()=>openEmployee(r.dataset.emp));
};

Views.attendance=()=>{
  const V=Views.attendance; V.mode??='day'; V.date??=ymd(); V.month??=ymd().slice(0,7); V.filter??='all'; V.emp??=Store.data.employees[0]?.id;
  const seg=`<div class="seg"><button data-mode="day" class="${V.mode==='day'?'on':''}">${t('day_view')}</button><button data-mode="month" class="${V.mode==='month'?'on':''}">${t('month_view')}</button></div>`;
  if(V.mode==='month'){
    const e=empById(V.emp)||Store.data.employees[0]; if(!e) return `<div class="card empty"><b>👥</b>${t('add_first')}</div>`;
    const [y,m]=V.month.split('-').map(Number), n=new Date(y,m,0).getDate(), off=(new Date(y,m-1,1).getDay()+6)%7;
    const cells=[...Array(off).fill('<div class="day empty-cell"></div>')];
    for(let d=1;d<=n;d++){ const ds=`${y}-${pad(m)}-${pad(d)}`, s=statusOn(ds,e), we=isWeekend(ds);
      const k=s.key==='none'&&we?'off':s.key; cells.push(`<div class="day ${k}" style="--i:${d}" title="${esc(fmtDate(ds))}"><b>${d}</b><small>${s.time||''}</small></div>`); }
    return `<div class="card"><div class="toolbar">${seg}<select id="attEmp">${Store.data.employees.map(x=>`<option value="${esc(x.id)}" ${x.id===e.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select><input type="month" id="attMonth" value="${V.month}"></div>
      <div class="cal">${I18N[Prefs.lang].dow.map(x=>`<div class="dow">${x}</div>`).join('')}${cells.join('')}</div>
      <div class="legend-row"><span><i style="background:var(--accent)"></i>${t('s_ok')}</span><span><i style="background:var(--warn)"></i>${t('s_late')}</span><span><i style="background:var(--info)"></i>${t('s_leave')}</span><span><i style="background:transparent;box-shadow:inset 0 0 0 1.5px var(--muted)"></i>${t('absent')}</span></div></div>`;
  }
  const rows=Store.data.employees.map(e=>({e,s:statusOn(V.date,e)})).filter(r=>V.filter==='all'||r.s.key===V.filter);
  return `<div class="card"><div class="toolbar">${seg}<input type="date" id="attDate" value="${V.date}">
    <select id="attFilter">${['all','ok','late','leave','none'].map(v=>`<option value="${v}" ${V.filter===v?'selected':''}>${v==='all'?t('all'):stLabel(v)}</option>`).join('')}</select>
    <div class="spacer"></div><button class="btn ghost sm" id="attCsv">${t('export_csv')}</button><button class="btn sm" id="attAdd">${t('manual_checkin')}</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>${t('employee_l')}</th><th>${t('role')}</th><th>${t('status')}</th><th>${t('check_in_col')}</th><th></th></tr></thead>
    <tbody>${rows.map(({e,s},i)=>`<tr class="rise" style="--i:${i}"><td>${personCell(e)}</td><td>${esc(e.role)}</td><td><span class="chip ${s.key}">${stLabel(s.key)}</span></td><td><b>${s.time||'—'}</b></td><td style="text-align:right">${s.rec?`<button class="btn ghost sm" data-delatt="${esc(s.rec.id)}">${t('remove')}</button>`:''}</td></tr>`).join('')||`<tr><td colspan="5" class="empty">${t('nothing')}</td></tr>`}</tbody></table></div></div>`;
};
Views.attendance.after=()=>{
  const V=Views.attendance;
  $$('[data-mode]').forEach(b=>b.onclick=()=>{V.mode=b.dataset.mode;render();});
  if($('#attEmp')){ $('#attEmp').onchange=e=>{V.emp=e.target.value;render();}; $('#attMonth').onchange=e=>{V.month=e.target.value||V.month;render();}; return; }
  $('#attDate').onchange=e=>{V.date=e.target.value||ymd();render();};
  $('#attFilter').onchange=e=>{V.filter=e.target.value;render();};
  $('#attAdd').onclick=()=>openCheckin();
  $('#attCsv').onclick=()=>{
    const lines=[['Employee','Role','Date','Status','Time'],...Store.data.employees.map(e=>{const s=statusOn(V.date,e);return [e.name,e.role,V.date,stLabel(s.key),s.time||''];})];
    const csv='﻿'+lines.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); a.download=`attendance-${V.date}.csv`; a.click();
  };
  $$('[data-delatt]').forEach(b=>b.onclick=async()=>{ if(await confirmBox(t('rm_checkin'),t('remove'))){ await Store.delAttendance(b.dataset.delatt); render(); } });
};

Views.leave=()=>{
  const V=Views.leave; V.filter??='all';
  const list=Store.data.leave.filter(l=>empById(l.employeeId)&&(V.filter==='all'||l.status===V.filter)).sort((a,b)=>b.from.localeCompare(a.from));
  return `<div class="card"><div class="toolbar"><div class="seg">${['all','pending','approved','rejected'].map(v=>`<button data-f="${v}" class="${V.filter===v?'on':''}">${v==='all'?t('all'):t(v)}</button>`).join('')}</div><div class="spacer"></div><button class="btn sm" id="lvAdd">${t('new_request')}</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>${t('employee_l')}</th><th>${t('type')}</th><th>${t('dates')}</th><th>${t('reason')}</th><th>${t('status')}</th><th></th></tr></thead>
    <tbody>${list.map((l,i)=>{const e=empById(l.employeeId);return `<tr class="rise" style="--i:${i}"><td>${personCell(e)}</td><td>${esc(t(String(l.type).toLowerCase())||l.type)}</td><td>${fmtDate(l.from)}${l.to!==l.from?' → '+fmtDate(l.to):''}</td><td style="max-width:220px;color:var(--muted)">${esc(l.reason)||'—'}</td><td><span class="chip ${l.status}">${t(l.status)}</span></td>
      <td style="text-align:right;white-space:nowrap">${l.status==='pending'?`<button class="btn sm" data-lv="approved" data-id="${esc(l.id)}">${t('approve')}</button> <button class="btn ghost sm" data-lv="rejected" data-id="${esc(l.id)}">${t('reject')}</button>`:''}</td></tr>`}).join('')||`<tr><td colspan="6" class="empty"><b>🌴</b>${t('no_leave')}</td></tr>`}</tbody></table></div></div>`;
};
Views.leave.after=()=>{
  $$('[data-f]').forEach(b=>b.onclick=()=>{Views.leave.filter=b.dataset.f;render();});
  $('#lvAdd').onclick=openLeave;
  $$('[data-lv]').forEach(b=>b.onclick=async()=>{ await Store.setLeave(b.dataset.id,b.dataset.lv); toast(t('leave_set',{s:t(b.dataset.lv)})); render(); });
};

Views.team=()=>{
  const today=ymd(), list=Store.data.employees;
  return `<div class="toolbar"><div class="spacer"></div><button class="btn sm" id="tmAdd">${t('add_emp')}</button></div>
  <div class="grid-cards">${list.map((e,i)=>{const s=statusOn(today,e);return `<div class="card person rise" style="--i:${i}" data-emp="${esc(e.id)}">
    <div class="meta"><div class="avatar ${avc(e.name)}">${esc(initials(e.name))}</div><span class="chip ${s.key}">${stLabel(s.key)}${s.time?' · '+s.time:''}</span></div>
    <div><h4>${esc(e.name)}</h4><small>${esc(e.role||t('employee'))}</small></div>
    <small>${esc(e.email)||t('no_email')}${e.phone?'<br>'+esc(e.phone):''}</small></div>`}).join('')||`<div class="card empty"><b>👥</b>${t('add_first')}</div>`}</div>`;
};
Views.team.after=()=>{ $('#tmAdd').onclick=openAddEmployee; $$('[data-emp]').forEach(c=>c.onclick=()=>openEmployee(c.dataset.emp)); };

Views.accounts=()=>`<div class="card"><div class="toolbar"><div class="spacer"></div><button class="btn sm" id="acAdd">${t('create_account')}</button></div>
  <div class="tbl-wrap"><table><thead><tr><th>${t('user')}</th><th>${t('email')}</th><th>${t('role')}</th><th></th></tr></thead>
  <tbody>${Store.data.users.map((u,i)=>`<tr class="rise" style="--i:${i}"><td><div class="cell-who"><div class="avatar ${avc(u.username)}">${esc(initials(u.username))}</div><b>${esc(u.username)}</b></div></td><td>${esc(u.email)||'—'}</td><td><span class="chip admin">${esc(u.role)}</span></td>
  <td style="text-align:right">${u.username===Store.data.me.username?`<small style="color:var(--muted)">${t('you')}</small>`:`<button class="btn ghost sm" data-delusr="${esc(u.id)}">${t('delete')}</button>`}</td></tr>`).join('')||`<tr><td colspan="4" class="empty">${t('no_accounts')}</td></tr>`}</tbody></table></div></div>`;
Views.accounts.after=()=>{
  $('#acAdd').onclick=openAccount;
  $$('[data-delusr]').forEach(b=>b.onclick=async()=>{ if(await confirmBox(t('rm_acc'))){ await Store.delUser(b.dataset.delusr); toast(t('acc_deleted')); render(); } });
};

Views.qr=()=>`<div class="qr-page">
  <div class="qr-big rise"><div class="tag" style="font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;font-weight:700">${t('qr_active')}</div>
    <h3 style="font-size:28px;margin:6px 0 16px;letter-spacing:-.03em;font-weight:800">${t('scan')}</h3><div class="qr-box"><div id="bigQR"></div></div></div>
  <div class="card rise" style="--i:1"><h3>${t('checkin_link')}</h3><p style="color:var(--muted);margin:6px 0 0;line-height:1.5">${t('link_desc')}</p>
    <div class="linkbox"><input readonly id="qrLink" value="${esc(checkinLink())}"><button class="btn sm" id="qCopy">${t('copy_link')}</button></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="qFull">${t('fullscreen')}</button><button class="btn sm" id="qPrint">${t('print_qr')}</button><button class="btn ghost sm" id="qDl">${t('download')}</button><button class="btn ghost sm" id="qNew">${t('regen')}</button></div>
    <div class="steps"><div><b>1</b>${t('how1')}</div><div><b>2</b>${t('how2')}</div><div><b>3</b>${t('how3')}</div></div></div></div>`;
Views.qr.after=()=>{
  drawQR($('#bigQR'),290); $('#qCopy').onclick=copyLink; $('#qPrint').onclick=printQR; $('#qFull').onclick=fullscreenQR; $('#qrLink').onclick=e=>e.target.select();
  $('#qDl').onclick=async()=>{ const a=document.createElement('a'); a.href=await qrDataUrl(600); a.download='office-qr.png'; a.click(); };
  $('#qNew').onclick=async()=>{ if(await confirmBox(t('regen_confirm'),t('confirm'))){ Store.data.qrToken=uid()+uid(); localStorage.setItem('st_qr',Store.data.qrToken); toast(t('regen_done')); render(); } };
};

Views.profile=()=>{
  const m=Store.data.me;
  return `<div class="two">
  <div class="card rise"><div style="display:flex;gap:16px;align-items:center;margin-bottom:22px"><div class="avatar lg acc">${esc(initials(m.username||'A'))}</div>
    <div><h3 style="font-size:21px;letter-spacing:-.02em;margin-bottom:6px">${esc(m.username)}</h3><span class="chip admin">${esc(m.role||'Administrator')}</span></div></div>
    <div class="kv"><span>${t('username')}</span><b>${esc(m.username)}</b><span>${t('email')}</span><b>${esc(m.email)||'—'}</b>
      <span>${t('late_after')}</span><input type="time" id="lateIn" value="${Prefs.lateAfter}" style="background:var(--soft);border:0;border-radius:12px;padding:8px 10px;width:130px">
      <span>${t('language')}</span><div class="seg"><button data-lang="en" class="${Prefs.lang==='en'?'on':''}">English</button><button data-lang="km" class="${Prefs.lang==='km'?'on':''}">ខ្មែរ</button></div>
      <span>${t('theme')}</span><div class="seg"><button data-theme="light" class="${Prefs.theme==='light'?'on':''}">${t('light')}</button><button data-theme="dark" class="${Prefs.theme==='dark'?'on':''}">${t('dark')}</button></div>
      <span>${t('mode')}</span><b>${Store.demo?t('demo_mode'):t('connected')}</b></div>
    <div style="margin-top:22px"><button class="btn danger sm" id="logout">${t('logout')}</button></div></div>
  <div class="card rise" style="--i:1"><h3 style="margin-bottom:16px">${t('change_pw')}</h3><form id="pwForm">
    <div class="field"><label>${t('cur_pw')}</label><input type="password" name="cur" required autocomplete="current-password"></div>
    <div class="field"><label>${t('new_pw')}</label><input type="password" name="nw" minlength="6" required autocomplete="new-password"></div>
    <div class="field"><label>${t('confirm_pw')}</label><input type="password" name="cf" minlength="6" required autocomplete="new-password"></div>
    <button class="btn sm">${t('update_pw')}</button></form></div></div>`;
};
Views.profile.after=()=>{
  $('#lateIn').onchange=e=>{ if(!e.target.value) return; Prefs.lateAfter=e.target.value; localStorage.setItem('st_late',Prefs.lateAfter); toast(t('saved')); };
  $$('.seg [data-lang]').forEach(b=>b.onclick=()=>setLang(b.dataset.lang));
  $$('.seg [data-theme]').forEach(b=>b.onclick=()=>setTheme(b.dataset.theme));
  $('#logout').onclick=async()=>{ try{ await fetch(CONFIG.api.logout,{method:'POST',credentials:'same-origin'}); }catch{} location.href=CONFIG.loginPath; };
  $('#pwForm').onsubmit=async e=>{
    e.preventDefault(); const d=Object.fromEntries(new FormData(e.target));
    if(d.nw!==d.cf) return toast(t('pw_mismatch'));
    if(Store.demo){ toast(t('pw_demo')); return e.target.reset(); }
    const form=e.target, btn=$('button',form); btn.disabled=true;
    // send every common field name so it matches whatever your server.js reads
    const body=JSON.stringify({current:d.cur,currentPassword:d.cur,oldPassword:d.cur,old_password:d.cur,current_password:d.cur,password:d.nw,newPassword:d.nw,new_password:d.nw});
    const paths=[...new Set([CONFIG.api.password,'/api/change-password','/api/me/password','/api/auth/change-password','/api/users/password'])];
    let ok=false, msg=null;
    for(const p of paths){
      for(const m of ['POST','PUT','PATCH']){
        try{
          const r=await fetch(p,{method:m,credentials:'same-origin',headers:{'Content-Type':'application/json'},body});
          if(r.ok){ ok=true; break; }
          if(r.status===404||r.status===405) continue;           // wrong route/method, keep trying
          const j=await r.json().catch(()=>({}));                // real answer from server (e.g. wrong password)
          msg=j.error||j.message||('HTTP '+r.status); break;
        }catch{}
      }
      if(ok||msg) break;
    }
    btn.disabled=false;
    if(ok){ toast(t('pw_ok')); form.reset(); }
    else toast(msg || (t('pw_fail')+' — route not found in server.js'));
  };
};

/* =====================================================================
   RENDER / ROUTER / PREFS
   ===================================================================== */
const current=()=>{ const h=location.hash.slice(1); return TABS.includes(h)?h:'dashboard'; };
let clockTimer;
function setTheme(v){ Prefs.theme=v; localStorage.setItem('st_theme',v); document.documentElement.dataset.theme=v; $('#themeBtn').innerHTML=svg(v==='dark'?'sun':'moon'); if(current()==='profile') render(); }
function toggleTheme(){ setTheme(Prefs.theme==='dark'?'light':'dark'); }
function setLang(v){ Prefs.lang=v; localStorage.setItem('st_lang',v); document.documentElement.lang=v; render(); }
function toggleLang(){ setLang(Prefs.lang==='en'?'km':'en'); }

function buildNav(){
  const pend=Store.data.leave.filter(l=>l.status==='pending').length;
  $('#nav').innerHTML=TABS.map(id=>`<a href="#${id}" data-tab="${id}">${svg(id)}<span>${t('tab_'+id)}</span>${id==='leave'&&pend?`<span class="badge">${pend}</span>`:''}</a>`).join('');
  $('#bnav').innerHTML=TABS.map(id=>`<a href="#${id}" data-tab="${id}" aria-label="${esc(t('tab_'+id))}">${svg(id)}</a>`).join('');
}
function animateCounts(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  $$('[data-count]').forEach(el=>{ const to=+el.dataset.count; if(!to) return; const t0=performance.now(); el.textContent=0;
    const step=n=>{ const p=Math.min((n-t0)/700,1); el.textContent=Math.round(to*(1-Math.pow(1-p,3))); if(p<1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
}
function tickClock(){
  clearInterval(clockTimer); const el=$('#clock'); if(!el) return;
  const f=()=>{ const e=$('#clock'); if(!e) return clearInterval(clockTimer); const d=new Date(); e.textContent=d.toLocaleDateString(locale(),{weekday:'long',year:'numeric',month:'long',day:'numeric'})+' · '+d.toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}); };
  f(); clockTimer=setInterval(f,15000);
}
function render(){
  const tab=current(), V=Views[tab];
  buildNav();
  $$('[data-tab]').forEach(a=>a.classList.toggle('active',a.dataset.tab===tab));
  $('#title').textContent=t('h_'+tab);
  $('#subtitle').textContent = tab==='dashboard' ? t('welcome')+', '+(Store.data.me.username||'') : '';
  $('#searchTxt').textContent=t('search'); $('#topAdd').textContent=t('add_emp'); $('#kbdTxt').textContent=t('kbd');
  $('#langBtn').textContent=Prefs.lang==='en'?'ខ្មែរ':'EN';
  $('#banner').innerHTML=Store.demo?`<div class="demo-banner rise">${t('demo_banner')}</div>`:'';
  $('#view').innerHTML=V();
  $$('#view .rise').forEach((el,i)=>{ if(!el.style.getPropertyValue('--i')) el.style.setProperty('--i',i); });
  V.after?.();
  $$('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
  $$('[data-act]').forEach(b=>b.onclick=()=>({'add-emp':openAddEmployee,checkin:()=>openCheckin(),'leave-go':()=>{Views.leave.filter='pending';location.hash='leave';render();},acc:openAccount})[b.dataset.act]());
  const me=Store.data.me; $('#meName').textContent=me.username||'admin'; $('#meAv').textContent=initials(me.username||'A'); $('#meRole').textContent=me.role||'Administrator';
  tickClock(); animateCounts();
}

$('#topAdd').onclick=openAddEmployee;
$('#searchBtn').onclick=openPalette;
$('#langBtn').onclick=toggleLang;
$('#themeBtn').onclick=toggleTheme;
window.addEventListener('hashchange',()=>{ scrollTo({top:0}); render(); });
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); $('.pal-bg')?closeTop():openPalette(); }
  else if(e.key==='Escape') closeTop();
});

(async function init(){
  document.documentElement.dataset.theme=Prefs.theme; document.documentElement.lang=Prefs.lang;
  $('#themeBtn').innerHTML=svg(Prefs.theme==='dark'?'sun':'moon');
  buildNav();
  $('#title').textContent=t('h_'+current());
  $('#view').innerHTML='<div class="bento"><div class="skel" style="grid-column:span 8;min-height:206px"></div><div class="skel" style="grid-column:span 4;grid-row:span 2"></div><div class="skel" style="grid-column:span 8"></div></div>';
  await Store.load();
  render();
})();

/* ---- real-time: poll the server and update the screen without reloading ---- */
Store.refresh=async function(){
  if(this.demo) return false;
  try{
    const arr=x=>Array.isArray(x)?x:(x?.data??x?.rows??x?.items??[]);
    const [e,a,l]=await Promise.all([this.http(CONFIG.api.employees),this.http(CONFIG.api.attendance),this.http(CONFIG.api.leave).catch(()=>null)]);
    const D=this.data, next={employees:arr(e).map(this.N.emp),attendance:arr(a).map(this.N.att)};
    if(l) next.leave=arr(l).map(this.N.lv);
    const before=JSON.stringify([D.employees,D.attendance,D.leave]), prevAtt=D.attendance.length, prevLv=D.leave.filter(x=>x.status==='pending').length;
    Object.assign(D,next);
    if(JSON.stringify([D.employees,D.attendance,D.leave])===before) return false;
    if(D.attendance.length>prevAtt){ const r=D.attendance[D.attendance.length-1], emp=empById(r.employeeId); if(emp) toast('✅ '+emp.name+' · '+r.time); }
    if(D.leave.filter(x=>x.status==='pending').length>prevLv) toast('🌴 '+t('new_request'));
    return true;
  }catch{ return false; }
};
setInterval(async()=>{
  if(document.hidden||$('.modal-bg,.drawer-bg,.pal-bg,.fs-bg')) return;
  const ae=document.activeElement; if(ae&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
  if(['dashboard','attendance','leave','team'].includes(current()) && await Store.refresh()) render();
},CONFIG.pollSeconds*1000||15000);