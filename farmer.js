// Farmer dashboard: i18n-aware version. Keeps same API endpoints and interactions.
// Uses the same I18N object (re-declare minimal parts needed) and language storage.

const I18N_MIN = {
  en: {
    industryDemands: "Industry Demands",
    yourOffers: "Your Offers",
    makeOffer: "Make an Offer",
    labelQuantity: "Quantity you can supply",
    labelMessage: "Message (optional)",
    plQuantity: "e.g. 1000",
    plMessage: "Optional message to industry",
    logout: "Logout",
    sendOffer: "Send Offer",
    offerSubmitted: "Offer submitted",
    loading: "Loading…"
  },
  hi: {
    industryDemands: "उद्योग की मांगें",
    yourOffers: "आपके ऑफर",
    makeOffer: "ऑफ़र दें",
    labelQuantity: "आप जो मात्रा दे सकते हैं",
    labelMessage: "संदेश (अनिवार्य नहीं)",
    plQuantity: "उदा. 1000",
    plMessage: "उद्योग को संदेश",
    logout: "लॉगआउट",
    sendOffer: "ऑफ़र भेजें",
    offerSubmitted: "ऑफ़र भेज दिया गया",
    loading: "लोड हो रहा है…"
  }
};

function getLang() { return localStorage.getItem('lang') || 'en'; }
function setLangUI(lang) {
  // translate static bits on this page
  const dict = I18N_MIN[lang] || I18N_MIN.en;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.innerText = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  // set select value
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
  // load user and set language default to Hindi if farmer and no saved preference
  const stored = localStorage.getItem('lang');
  let me = await api('/api/me');
  if (!me.loggedIn) return window.location = '/';
  if (!stored) {
    if (me.role === 'farmer') localStorage.setItem('lang', 'hi');
    else localStorage.setItem('lang', 'en');
  }
  const lang = getLang();
  setLangUI(lang);

  document.getElementById('userInfo').textContent = `${me.name || me.username} • ${me.location || ''}`;
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    showToast(I18N_MIN[lang].logout || 'Logout');
    setTimeout(()=> window.location='/', 600);
  });

  // language selector hooks
  document.querySelectorAll('#languageSelect').forEach(s => {
    s.value = lang;
    s.addEventListener('change', (e) => {
      const newLang = e.target.value;
      localStorage.setItem('lang', newLang);
      setLangUI(newLang);
      showToast(newLang === 'hi' ? I18N_MIN.hi.loading : I18N_MIN.en.loading, 900);
    });
  });

  const demandsList = document.getElementById('demandsList');
  const myOffers = document.getElementById('myOffers');
  const offerModal = document.getElementById('offerModal');
  const offerClose = document.getElementById('offerModalClose');
  const offerForm = document.getElementById('offerForm');

  offerClose.addEventListener('click', () => offerModal.setAttribute('aria-hidden', 'true'));
  offerModal.addEventListener('click', (e) => { if (e.target === offerModal) offerModal.setAttribute('aria-hidden','true'); });

  offerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      demand_id: offerForm.elements['demand_id'].value,
      quantity: parseFloat(offerForm.elements['quantity'].value),
      message: offerForm.elements['message'].value
    };
    try {
      await api('/api/offers', { method: 'POST', body: JSON.stringify(data) });
      offerModal.setAttribute('aria-hidden','true');
      showToast(I18N_MIN[getLang()].offerSubmitted);
      loadMyOffers();
    } catch (err) {
      showToast((getLang() === 'hi') ? 'ऑफ़र भेजने में त्रुटि' : 'Failed to submit', 3000);
    }
  });

  async function loadDemands() {
    demandsList.classList.add('loading');
    const res = await api('/api/demands');
    demandsList.classList.remove('loading');
    if (!res.demands || res.demands.length === 0) {
      demandsList.innerHTML = `<div class="small">${I18N_MIN[getLang()].loading}</div>`;
      return;
    }
    demandsList.innerHTML = '';
    res.demands.forEach(d => {
      const it = document.createElement('div');
      it.className = 'item';
      it.innerHTML = `<div style="flex:1">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                          <strong>${escapeHtml(d.title)}</strong>
                          <span class="meta">${d.price_per_unit ? d.price_per_unit + ' /' + (d.unit||'kg') : ''}</span>
                        </div>
                        <div class="meta">${escapeHtml(d.description||'—')}</div>
                        <div class="meta">Qty: <strong>${d.quantity}</strong> • ${escapeHtml(d.industry_name || '-')}</div>
                      </div>
                      <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">
                        <button class="btn btn-primary btn-offer" data-id="${d.id}">${getLang()==='hi' ? 'ऑफ़र दें' : 'Make Offer'}</button>
                        <small class="small">${d.created_at}</small>
                      </div>`;
      demandsList.appendChild(it);
    });

    demandsList.querySelectorAll('.btn-offer').forEach(b => b.addEventListener('click', async (e) => {
      const id = e.currentTarget.getAttribute('data-id');
      const resSingle = await api('/api/demands/' + id);
      if (resSingle && resSingle.demand) {
        // populate modal
        offerForm.elements['demand_id'].value = resSingle.demand.id;
        offerForm.elements['quantity'].value = '';
        offerForm.elements['message'].value = `${resSingle.demand.industry_name ? 'Hi ' + resSingle.demand.industry_name + ',' : ''} `;
        offerModal.setAttribute('aria-hidden', 'false');
      } else showToast(getLang() === 'hi' ? 'विवरण लोड नहीं हुआ' : 'Could not load demand details');
    }));
  }

  async function loadMyOffers() {
    myOffers.classList.add('loading');
    const res = await api('/api/offers');
    myOffers.classList.remove('loading');
    if (!res.offers || res.offers.length === 0) {
      myOffers.innerHTML = `<div class="small">${getLang()==='hi' ? 'आपके कोई ऑफर नहीं हैं।' : 'You have no offers yet.'}</div>`;
      return;
    }
    myOffers.innerHTML = '';
    res.offers.forEach(o => {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `<div style="flex:1">
                        <strong>${escapeHtml(o.demand_title)}</strong>
                        <div class="meta">Quantity: ${o.quantity} — ${escapeHtml(o.message||'')}</div>
                        <div class="meta">Industry: ${escapeHtml(o.industry_name || '')}</div>
                      </div>
                      <div style="text-align:right">
                        <div class="meta">Status: <strong>${escapeHtml(o.status)}</strong></div>
                        <small class="small">${o.created_at}</small>
                      </div>`;
      myOffers.appendChild(div);
    });
  }

  await loadDemands();
  await loadMyOffers();
});