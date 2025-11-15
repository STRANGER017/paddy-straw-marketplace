// Industry dashboard: i18n-aware version (EN + HI). Keeps backend untouched.

const I18N_MIN_IND = {
  en: {
    createDemand: "Create Demand",
    postDemand: "Post Demand",
    yourDemands: "Your Demands",
    offersFromFarmers: "Offers from Farmers",
    logout: "Logout",
    send: "Send",
    loading: "Loading…",
    accept: "Accept",
    reject: "Reject",
    demandPosted: "Demand posted"
  },
  hi: {
    createDemand: "मांग बनाएँ",
    postDemand: "मांग पोस्ट करें",
    yourDemands: "आपकी मांगें",
    offersFromFarmers: "किसानों के ऑफर",
    logout: "लॉगआउट",
    send: "भेजें",
    loading: "लोड हो रहा है…",
    accept: "स्वीकार करें",
    reject: "अस्वीकार करें",
    demandPosted: "मांग पोस्ट की गई"
  }
};

function getLang() { return localStorage.getItem('lang') || 'en'; }
function setLangUI(lang) {
  const dict = I18N_MIN_IND[lang] || I18N_MIN_IND.en;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.innerText = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  document.querySelectorAll('#languageSelect').forEach(s => { s.value = lang; });
}

async function api(path, opts = {}) {
  const init = Object.assign({
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  }, opts);
  const res = await fetch(path, init);
  let data = {};
  try { data = await res.json(); } catch(e) {}
  return data;
}

function showToast(msg, duration = 3000) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  t.setAttribute('aria-hidden', 'false');
  clearTimeout(t._timeout);
  t._timeout = setTimeout(() => {
    t.classList.remove('show');
    t.setAttribute('aria-hidden', 'true');
  }, duration);
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"'`=\/]/g, function (c) {
    return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','/':'&#x2F;','`':'&#x60;','=':'&#x3D;' })[c];
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const me = await api('/api/me');
  if (!me.loggedIn) return window.location = '/';
  // set default lang: if farmer (shouldn't happen for industry page) respect saved, else respect saved or en
  if (!localStorage.getItem('lang')) localStorage.setItem('lang', me.role==='farmer' ? 'hi' : 'en');
  setLangUI(getLang());

  document.getElementById('userInfo').textContent = `${me.name || me.username} • ${me.location || ''}`;
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    showToast(I18N_MIN_IND[getLang()].logout);
    setTimeout(()=> window.location='/', 600);
  });

  document.querySelectorAll('#languageSelect').forEach(s => {
    s.value = getLang();
    s.addEventListener('change', (e) => {
      const newLang = e.target.value;
      localStorage.setItem('lang', newLang);
      setLangUI(newLang);
      showToast(I18N_MIN_IND[newLang].loading, 900);
    });
  });

  const demandForm = document.getElementById('demandForm');
  const myDemands = document.getElementById('myDemands');
  const offersList = document.getElementById('offersList');
  const demandMsg = document.getElementById('demandMsg');

  demandForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    demandMsg.textContent = '';
    const form = new FormData(demandForm);
    const payload = {
      title: form.get('title'),
      description: form.get('description'),
      quantity: parseFloat(form.get('quantity')),
      unit: form.get('unit'),
      price_per_unit: parseFloat(form.get('price_per_unit')) || 0,
      location: form.get('location')
    };
    try {
      await api('/api/demands', { method: 'POST', body: JSON.stringify(payload) });
      demandForm.reset();
      demandMsg.textContent = I18N_MIN_IND[getLang()].demandPosted;
      showToast(demandMsg.textContent);
      loadMyDemands();
    } catch (err) {
      const msg = (err && err.error) ? err.error : (getLang() === 'hi' ? 'मांग पोस्ट करने में त्रुटि' : 'Failed to post');
      demandMsg.textContent = msg;
      demandMsg.className = 'message-area error';
    }
  });

  async function loadMyDemands() {
    myDemands.classList.add('loading');
    const res = await api('/api/demands');
    myDemands.classList.remove('loading');
    if (!res.demands || res.demands.length === 0) {
      myDemands.innerHTML = `<div class="small">${I18N_MIN_IND[getLang()].loading}</div>`;
      return;
    }
    myDemands.innerHTML = '';
    res.demands.forEach(d => {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `<div style="flex:1">
                        <strong>${escapeHtml(d.title)}</strong>
                        <div class="meta">${escapeHtml(d.description||'')}</div>
                        <div class="meta">Qty: <strong>${d.quantity}</strong> • ${escapeHtml(d.location||'')}</div>
                      </div>
                      <div style="text-align:right">
                        <div class="meta">Price: <strong>${d.price_per_unit || '-'}</strong></div>
                        <small class="small">${d.created_at}</small>
                      </div>`;
      myDemands.appendChild(div);
    });
  }

  async function loadOffers() {
    offersList.classList.add('loading');
    const res = await api('/api/offers');
    offersList.classList.remove('loading');
    if (!res.offers || res.offers.length === 0) {
      offersList.innerHTML = `<div class="small">${I18N_MIN_IND[getLang()].loading}</div>`;
      return;
    }
    offersList.innerHTML = '';
    res.offers.forEach(o => {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `<div style="flex:1">
                        <strong>Offer for: ${escapeHtml(o.demand_title)}</strong>
                        <div class="meta">Farmer: ${escapeHtml(o.farmer_name || '-')}, ${escapeHtml(o.farmer_location || '')}</div>
                        <div class="meta">Qty: ${o.quantity} — ${escapeHtml(o.message || '')}</div>
                      </div>
                      <div style="text-align:right">
                        <div class="meta">Status: <strong id="status-${o.id}">${escapeHtml(o.status)}</strong></div>
                        <div style="margin-top:8px;display:flex;gap:8px;justify-content:flex-end">
                          <button class="btn btn-primary acceptBtn" data-id="${o.id}">${I18N_MIN_IND[getLang()].accept}</button>
                          <button class="btn btn-ghost rejectBtn" data-id="${o.id}">${I18N_MIN_IND[getLang()].reject}</button>
                        </div>
                      </div>`;
      offersList.appendChild(div);
    });

    offersList.querySelectorAll('.acceptBtn').forEach(b => b.addEventListener('click', async (e) => {
      const id = e.currentTarget.getAttribute('data-id');
      if (!confirm(getLang() === 'hi' ? 'क्या आप इस ऑफर को स्वीकार करना चाहते हैं?' : 'Accept this offer?')) return;
      try {
        await api(`/api/offers/${id}/status`, { method: 'POST', body: JSON.stringify({ status: 'accepted' }) });
        document.getElementById('status-' + id).textContent = 'accepted';
        showToast(getLang() === 'hi' ? 'ऑफ़र स्वीकार किया गया' : 'Offer accepted');
        loadOffers();
      } catch (err) {
        showToast((err && err.error) ? err.error : 'Failed to update', 3000);
      }
    }));

    offersList.querySelectorAll('.rejectBtn').forEach(b => b.addEventListener('click', async (e) => {
      const id = e.currentTarget.getAttribute('data-id');
      if (!confirm(getLang() === 'hi' ? 'क्या आप इस ऑफर को अस्वीकार करना चाहते हैं?' : 'Reject this offer?')) return;
      try {
        await api(`/api/offers/${id}/status`, { method: 'POST', body: JSON.stringify({ status: 'rejected' }) });
        document.getElementById('status-' + id).textContent = 'rejected';
        showToast(getLang() === 'hi' ? 'ऑफ़र अस्वीकार किया गया' : 'Offer rejected');
        loadOffers();
      } catch (err) {
        showToast((err && err.error) ? err.error : 'Failed to update', 3000);
      }
    }));
  }

  await loadMyDemands();
  await loadOffers();
});