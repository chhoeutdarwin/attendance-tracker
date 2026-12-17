// Phase 1: ភ្ជាប់ design ទៅ database (public/js/live.js)
"use strict";
(() => {
  const RAW = new Map();
  const TYPES = ['Full-time','Part-time','Contract','Intern'];
  const SCHED = ['08:00-17:00','09:00-18:00','Shift'];
  const REL = ['Parent','Spouse','Sibling','Other'];
  const STATE = { Present:'ok', Late:'late', 'On Leave':'leave', Absent:'absent', Pending:'absent' };
  const TEXT = ['f-kh','f-en','f-phone','f-pos','f-mail','f-addr','f-nid','f-ec','f-ep','f-dob','f-join'];
  const safe = s => String(s ?? '').replace(/[<>"]/g, '');
  let editId = null, last = '', pending = 0;
  T.en['d-1'] = T.km['d-1'] = '—';

  async function api(url, method = 'GET', body) {
    const r = await fetch(url, { method, headers: body && { 'Content-Type':'application/json' }, body: body && JSON.stringify(body) });
    if (r.status === 401) { location.replace('/login.html'); throw new Error('login'); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Error ' + r.status);
    return data;
  }
  const fail = e => e.message !== 'login' && toast('', e.message);

  function badges() {
    $('#nav .count').textContent = pending;
    $('#v-dashboard .card-h .chip.late').textContent = pending;
  }

  async function load(force) {
    const [dash, list] = await Promise.all([api('/api/dashboard'), api('/api/v2/employees')]);
    const json = JSON.stringify([dash.rows, dash.pendingLeaves, list]);
    if (!force && (json === last || location.hash === '#add')) return;
    last = json; pending = dash.pendingLeaves;
    const today = new Map(dash.rows.map(r => [r.id, r]));
    RAW.clear();
    E.splice(0, E.length, ...list.map(x => {
      const t0 = today.get(x.id) || {}, id = 'ST-' + String(x.id).padStart(4, '0');
      RAW.set(id, x);
      return { id, kh: safe(x.name_kh || x.name), en: safe(x.name), pos: [safe(x.position), safe(x.position)],
        d: x.department_id ? x.department_id - 1 : -1, ph: safe(x.phone) || '—', j: x.join_date || '—',
        s: STATE[t0.state] || 'absent', i: t0.check_in ? t0.check_in.slice(0, 5) : '—',
        o: t0.check_out ? t0.check_out.slice(0, 5) : '—', c: 'c' + (1 + x.id % 6) };
    }));
    ACC.length = 0;
    renderAll(); badges();
  }

  function resetForm(x) {
    const v = x || {};
    const vals = [v.name_kh, v.name, v.phone, v.position, v.email, v.address, v.national_id,
      v.emergency_name, v.emergency_phone, v.dob, v.join_date || new Date().toLocaleDateString('en-CA')];
    TEXT.forEach((id, i) => { $('#' + id).value = vals[i] || ''; });
    $('#f-dept').value = v.department_id ? String(v.department_id - 1) : '';
    $$('input[name=g]')[v.gender === 'F' ? 1 : 0].checked = true;
    $('#f-type').selectedIndex = Math.max(0, TYPES.indexOf(v.employment_type));
    $$('input[name=s]')[Math.max(0, SCHED.indexOf(v.work_schedule))].checked = true;
    $('#f-er').selectedIndex = Math.max(0, REL.indexOf(v.emergency_relation));
    $('#f-id').value = $('#pvId').textContent = x ? 'ST-' + String(x.id).padStart(4, '0') : '—';
    renderAdd();
  }

  $('#saveEmp').onclick = async () => {
    const miss = REQ.find(([id]) => !$('#' + id).value.trim());
    if (miss) { toast('missing'); $('#' + miss[0]).focus(); return; }
    const val = id => $('#' + id).value;
    const body = { name: val('f-en'), name_kh: val('f-kh'), phone: val('f-phone'), position: val('f-pos'),
      email: val('f-mail'), address: val('f-addr'), national_id: val('f-nid'), dob: val('f-dob'),
      join_date: val('f-join'), department_id: Number(val('f-dept')) + 1,
      gender: $$('input[name=g]')[1].checked ? 'F' : 'M',
      employment_type: TYPES[$('#f-type').selectedIndex],
      work_schedule: SCHED[$$('input[name=s]').findIndex(r => r.checked)],
      emergency_name: val('f-ec'), emergency_phone: val('f-ep'), emergency_relation: REL[$('#f-er').selectedIndex] };
    $('#saveEmp').disabled = true;
    try {
      await api('/api/v2/employees' + (editId ? '/' + editId : ''), editId ? 'PUT' : 'POST', body);
      editId = null; resetForm(); go('team'); await load(true); toast('', 'Saved');
    } catch (e) { fail(e); }
    $('#saveEmp').disabled = false;
  };

  $('#delOk').onclick = async () => {
    const x = RAW.get($('#delOk').dataset.id);
    closeM();
    if (!x) return;
    try { await api('/api/employees/' + x.id, 'DELETE'); await load(true); toast('', 'Deleted'); }
    catch (e) { fail(e); }
  };

  // ប៊ូតុង Add និង Edit
  document.addEventListener('click', ev => {
    if (ev.target.closest('[data-go="add"]')) { editId = null; resetForm(); }
    const b = ev.target.closest('#empRows [data-view]');
    if (b && b.previousElementSibling) { // ប៊ូតុងទី២ = Edit
      ev.stopPropagation();
      const x = RAW.get(b.parentElement.querySelector('[data-del]').dataset.del);
      editId = x.id; resetForm(x); go('add');
    }
  }, true);

  // មុខងារដែលមិនទាន់ភ្ជាប់ database ត្រូវបិទសិន
  window.addEventListener('click', ev => {
    if (ev.target.closest('[data-act], #accOk, #editSave, #pwSave, #savePhoto, #v-accounts [data-open]')) {
      ev.stopPropagation(); ev.preventDefault();
      toast('', 'Coming in the next phase');
    }
  }, true);

  const out = $('.me .out'), btn = out.cloneNode(true);
  btn.onclick = () => api('/api/logout', 'POST').then(() => location.replace('/login.html')).catch(fail);
  out.replaceWith(btn);

  // មិនទាន់គាំទ្រ៖ រូបថត, manager, account ក្នុងទម្រង់បន្ថែម
  ['#addAv', '#f-mgr', '#mkAcc'].forEach(s => {
    const box = $(s).closest(s === '#f-mgr' ? '.fld' : '.card'); if (box) box.style.display = 'none';
  });

  api('/api/me').then(me => {
    $('.me b').textContent = me.username;
    if (me.role !== 'admin') return toast('', 'Employee view comes in a later phase');
    const tick = () => document.hidden || load().catch(fail);
    load(true).catch(fail);
    setInterval(tick, 10000); // real-time: ពិនិត្យរៀងរាល់ ១០ វិនាទី
  }).catch(fail);
})();