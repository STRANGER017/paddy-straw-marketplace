// main.js - Modern frontend with proper modal inert/focus trap and fixed input issue.
// Keeps backend endpoints unchanged: /api/login and /api/register

const I18N = {
  en: {
    siteTitle: "Paddy Straw Marketplace — Login & Register",
    heroTitle: "Connect Farmers and Industries — Paddy Straw Marketplace",
    heroSub: "Industries post demand. Farmers respond with offers. Fast, local and simple.",
    loginHeader: "Login",
    registerHeader: "Register",
    plName: "e.g. Ram Kumar",
    plUsername: "Choose a username",
    plPassword: "Choose a password",
    plLocation: "Village / Town",
    toastRegistered: "Registered successfully",
    toastLoginSuccess: "Login successful — redirecting…"
  },
  hi: {
    siteTitle: "पैडी स्ट्रॉ मार्केट — लॉगिन और रजिस्टर",
    heroTitle: "किसानों और उद्योगों का मिलन — पैडी स्ट्रॉ मार्केट",
    heroSub: "उद्योग मांग पोस्ट करें। किसान ऑफर दें। तेज़ और आसान।",
    loginHeader: "लॉगिन",
    registerHeader: "रजिस्टर",
    plName: "उदा. राम कुमार",
    plUsername: "उपयोगकर्ता नाम चुनें",
    plPassword: "पासवर्ड चुनें",
    plLocation: "गांव / शहर",
    toastRegistered: "सफलतापूर्वक रजिस्टर हुआ",
    toastLoginSuccess: "लॉगिन सफल — रीडायरेक्ट कर रहे हैं…"
  }
  
};

function getSavedLang(){ return localStorage.getItem('lang') || 'en'; }
function saveLang(l){ localStorage.setItem('lang', l); }

function translatePage(lang){
  const dict = I18N[lang] || I18N.en;
  if (dict.siteTitle) document.title = dict.siteTitle;
  document.querySelectorAll('[data-i18n]').forEach(() => {}); // reserved for future keys
  // placeholders
  document.querySelectorAll('input[name="name"]').forEach(i => i.placeholder = dict.plName);
  document.querySelectorAll('input[name="username"]').forEach(i => i.placeholder = dict.plUsername);
  document.querySelectorAll('input[name="password"]').forEach(i => i.placeholder = dict.plPassword);
  document.querySelectorAll('input[name="location"]').forEach(i => i.placeholder = dict.plLocation);
}

// small toast
function showToast(msg, opts = {}) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  t.setAttribute('aria-hidden','false');
  clearTimeout(t._t);
  t._t = setTimeout(() => {
    t.classList.remove('show');
    t.setAttribute('aria-hidden','true');
  }, opts.duration || 3000);
}

/* ---------- Modal inert & focus-trap implementation ----------
   Key fix: only mark other <body> children inert; preserve modal and its descendants.
   We avoid disabling the modal-panel by checking child === modalEl, not contains().
*/
function focusableSelector(){
  return 'a[href], area[href], input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';
}

// Make background inert (non-interactive) while modal open
function setBackgroundInert(modalEl, makeInert){
  const bodyChildren = Array.from(document.body.children);
  bodyChildren.forEach(child => {
    // IMPORTANT: only skip the modal element itself (which contains panel)
    if (child === modalEl) return;

    if (makeInert){
      if ('inert' in HTMLElement.prototype){
        child.inert = true;
      } else {
        child.setAttribute('aria-hidden','true');
        const focusables = Array.from(child.querySelectorAll(focusableSelector()));
        focusables.forEach(f => {
          if (f.hasAttribute('tabindex')) f.dataset.__prevTab = f.getAttribute('tabindex');
          else f.dataset.__prevTab = 'none';
          f.setAttribute('tabindex','-1');
        });
      }
    } else {
      if ('inert' in HTMLElement.prototype){
        child.inert = false;
      } else {
        child.removeAttribute('aria-hidden');
        const focusables = Array.from(child.querySelectorAll(focusableSelector()));
        focusables.forEach(f => {
          if (f.dataset.__prevTab && f.dataset.__prevTab !== 'none') f.setAttribute('tabindex', f.dataset.__prevTab);
          else f.removeAttribute('tabindex');
          delete f.dataset.__prevTab;
        });
      }
    }
  });
}

// Focus trap helper
function trapFocus(modalEl){
  if (!modalEl) return () => {};
  const focusables = Array.from(modalEl.querySelectorAll(focusableSelector())).filter(Boolean);
  if (focusables.length === 0) return () => {};
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  function onKey(e){
    if (e.key === 'Tab'){
      if (focusables.length === 1){ e.preventDefault(); return; }
      if (e.shiftKey){
        if (document.activeElement === first){ e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last){ e.preventDefault(); first.focus(); }
      }
    } else if (e.key === 'Escape'){
      closeModal(modalEl);
    }
  }
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}

const activeTraps = new Map();

function openModal(modalEl){
  if (!modalEl) return;
  modalEl.setAttribute('aria-hidden','false');
  modalEl.classList.add('open');

  // Ensure modal panel is focusable
  const panel = modalEl.querySelector('.modal-panel');
  if (panel && !panel.hasAttribute('tabindex')) panel.setAttribute('tabindex','-1');

  setBackgroundInert(modalEl, true);
  const cleanup = trapFocus(modalEl);
  activeTraps.set(modalEl, cleanup);

  // focus first focusable element inside modal
  setTimeout(() => {
    const sel = 'input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled]), button:not([disabled])';
    const first = modalEl.querySelector(sel);
    if (first) try { first.focus({preventScroll:true}); } catch(e){ first.focus(); }
    else panel && panel.focus();
  }, 40);
}

function closeModal(modalEl){
  if (!modalEl) return;
  modalEl.setAttribute('aria-hidden','true');
  modalEl.classList.remove('open');
  setBackgroundInert(modalEl, false);
  const cleanup = activeTraps.get(modalEl);
  if (cleanup){ cleanup(); activeTraps.delete(modalEl); }
}

/* ---------- Init & wiring ---------- */
document.addEventListener('DOMContentLoaded', () => {
  // i18n basic init
  const initialLang = getSavedLang() || 'en';
  saveLang(initialLang);
  translatePage(initialLang);

  document.getElementById('languageSelect').value = initialLang;
  document.getElementById('languageSelect').addEventListener('change', (e) => {
    const l = e.target.value;
    saveLang(l);
    translatePage(l);
    showToast(l === 'hi' ? I18N.hi.toastRegistered : I18N.en.toastRegistered, { duration: 900 });
  });

  const modalLogin = document.getElementById('modalLogin');
  const modalRegister = document.getElementById('modalRegister');

  // open buttons
  ['btnLogin','panelLogin'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', (e) => { e.preventDefault(); openModal(modalLogin); });
  });
  ['btnRegister','heroRegister','panelRegister'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', (e) => { e.preventDefault(); openModal(modalRegister); });
  });

  // close buttons & backdrop clicks
  const closeLogin = document.getElementById('closeLogin');
  const closeRegister = document.getElementById('closeRegister');
  if (closeLogin) closeLogin.addEventListener('click', () => closeModal(modalLogin));
  if (closeRegister) closeRegister.addEventListener('click', () => closeModal(modalRegister));

  [modalLogin, modalRegister].forEach(m => {
    if (!m) return;
    m.addEventListener('click', (e) => {
      if (e.target === m) closeModal(m);
    });
  });

  // role tabs - register & login
  function wireRoleTabs(container, hiddenSelector){
    if (!container) return;
    const tabs = container.querySelectorAll('.role-tab');
    const hidden = container.querySelector(hiddenSelector);
    if (!tabs || !hidden) return;
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        hidden.value = tab.dataset.role;
      });
    });
  }
  wireRoleTabs(modalLogin, '#loginRoleInput');
  wireRoleTabs(modalRegister, '#registerRoleInput');

  // prevent form default navigation if JS handles it
  document.querySelectorAll('form').forEach(f => {
    f.addEventListener('submit', (e) => {
      // handled in code below
    });
  });

  // small API helper
  async function api(path, opts = {}){
    const init = Object.assign({
      headers: {'Content-Type':'application/json'},
      credentials:'include'
    }, opts);
    const res = await fetch(path, init);
    const text = await res.text().catch(() => '');
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch(e) { data = { raw: text }; }
    if (!res.ok){
      if (data && data.error) throw data;
      throw { error: data && data.raw ? data.raw : `Request failed: ${res.status}` };
    }
    return data;
  }

  // LOGIN handler
  const loginForm = document.getElementById('loginForm');
  const loginMsg = document.getElementById('loginMsg');
  if (loginForm){
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginMsg.textContent = ''; loginMsg.className = 'message-area';
      const btn = loginForm.querySelector('button[type=submit]');
      btn.disabled = true;
      const fd = new FormData(loginForm);
      const payload = { username: fd.get('username'), password: fd.get('password') };
      try {
        const res = await api('/api/login', { method:'POST', body: JSON.stringify(payload) });
        const langNow = getSavedLang() || (res.role === 'farmer' ? 'hi' : 'en');
        translatePage(langNow);
        showToast(langNow === 'hi' ? I18N.hi.toastLoginSuccess : I18N.en.toastLoginSuccess);
        closeModal(modalLogin);
        setTimeout(() => {
          if (res.role === 'industry') window.location = '/industry.html';
          else window.location = '/farmer.html';
        }, 600);
      } catch (err){
        const msg = (err && err.error) ? err.error : (getSavedLang() === 'hi' ? 'लॉगिन विफल' : 'Login failed');
        loginMsg.textContent = msg; loginMsg.className = 'message-area error';
        btn.disabled = false;
      }
    });
  }

  // REGISTER handler
  const registerForm = document.getElementById('registerForm');
  const registerMsg = document.getElementById('registerMsg');
  if (registerForm){
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      registerMsg.textContent = ''; registerMsg.className = 'message-area';
      const btn = registerForm.querySelector('button[type=submit]');
      btn.disabled = true;
      const fd = new FormData(registerForm);

      // role resolution (fix for potential input omission)
      const roleFromForm = fd.get('role');
      const fallbackRoleInput = document.getElementById('registerRoleInput');
      const roleValue = roleFromForm || (fallbackRoleInput ? fallbackRoleInput.value : 'farmer');

      const payload = {
        username: fd.get('username'),
        password: fd.get('password'),
        role: roleValue,
        name: fd.get('name') || '',
        location: fd.get('location') || ''
      };
      try {
        await api('/api/register', { method:'POST', body: JSON.stringify(payload) });
        const langNow = getSavedLang() || (payload.role === 'farmer' ? 'hi' : 'en');
        translatePage(langNow);
        registerMsg.textContent = (langNow === 'hi' ? I18N.hi.toastRegistered : I18N.en.toastRegistered);
        registerForm.reset();
        showToast(langNow === 'hi' ? I18N.hi.toastRegistered : I18N.en.toastRegistered);
        // pre-select login role for convenience
        const loginRoleInput = document.getElementById('loginRoleInput');
        if (loginRoleInput) loginRoleInput.value = payload.role;
        setTimeout(() => { closeModal(modalRegister); openModal(modalLogin); }, 700);
      } catch (err){
        const msg = (err && err.error) ? err.error : (getSavedLang() === 'hi' ? 'रजिस्ट्रेशन विफल' : 'Registration failed');
        registerMsg.textContent = msg; registerMsg.className = 'message-area error';
      } finally {
        btn.disabled = false;
      }
    });
  }

  // close modals with Escape globally
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape'){
      if (modalRegister && modalRegister.getAttribute('aria-hidden') === 'false') closeModal(modalRegister);
      if (modalLogin && modalLogin.getAttribute('aria-hidden') === 'false') closeModal(modalLogin);
    }
  });

});

// ---------------- LANGUAGE DATA ----------------
const translations = {
  en: {
    brand: "Paddy Straw Market",
    heroTitle: "Connect Farmers & Industries — Paddy Straw Marketplace",
    heroSub: "Industries post demand. Farmers respond with offers. Fast, local and simple.",
    getStarted: "Get Started",
    learnMore: "Learn More",
    feature1: "Secure login",
    feature2: "Post & browse demands",
    feature3: "Accept or make offers",
    how1: "Farmers",
    how1sub: "View demands and make offers with quantity & message.",
    how2: "Industries",
    how2sub: "Post demand with price, unit & location.",
    how3: "Secure & Local",
    how3sub: "Transparent offers and simple workflow.",
    login: "Login",
    register: "Register"
  },

  hi: {
    brand: "पैडी स्ट्रॉ मार्केट",
    heroTitle: "किसानों और उद्योगों को जोड़ें — पैडी स्ट्रॉ मार्केटप्लेस",
    heroSub: "उद्योग मांग डालते हैं। किसान तुरंत ऑफर देते हैं। आसान, तेज और स्थानीय।",
    getStarted: "शुरू करें",
    learnMore: "और जानें",
    feature1: "सुरक्षित लॉगिन",
    feature2: "मांग देखें और ऑफर भेजें",
    feature3: "ऑफर स्वीकार करें या भेजें",
    how1: "किसान",
    how1sub: "मांग देखें और मात्रा व संदेश के साथ ऑफर भेजें।",
    how2: "उद्योग",
    how2sub: "कीमत, यूनिट और लोकेशन के साथ मांग डालें।",
    how3: "सुरक्षित और स्थानीय",
    how3sub: "पारदर्शी ऑफर और आसान प्रक्रिया।",
    login: "लॉगिन",
    register: "रजिस्टर"
  }
};

// ---------------- APPLY LANGUAGE ----------------
function applyLanguage(lang) {

  const t = translations[lang];

  document.querySelector(".brand").textContent = t.brand;
  document.querySelector(".hero-left h1").textContent = t.heroTitle;
  document.querySelector(".hero-left .muted").textContent = t.heroSub;
  document.querySelector("#heroRegister").textContent = t.getStarted;

  document.querySelectorAll(".features li")[0].textContent = t.feature1;
  document.querySelectorAll(".features li")[1].textContent = t.feature2;
  document.querySelectorAll(".features li")[2].textContent = t.feature3;

  document.querySelector("#how h2").textContent = lang === "en" ? "How it works" : "यह कैसे काम करता है";

  document.querySelectorAll(".how-card h4")[0].textContent = t.how1;
  document.querySelectorAll(".how-card p")[0].textContent = t.how1sub;
  document.querySelectorAll(".how-card h4")[1].textContent = t.how2;
  document.querySelectorAll(".how-card p")[1].textContent = t.how2sub;
  document.querySelectorAll(".how-card h4")[2].textContent = t.how3;
  document.querySelectorAll(".how-card p")[2].textContent = t.how3sub;

  // Buttons
  document.getElementById("btnLogin").textContent = t.login;
  document.getElementById("btnRegister").textContent = t.register;
  document.getElementById("panelLogin").textContent = t.login;
  document.getElementById("panelRegister").textContent = t.register;
}

// CHANGE LANGUAGE EVENT
document.getElementById("languageSelect").addEventListener("change", (e) => {
  applyLanguage(e.target.value);
});

// ---------------- DARK MODE ----------------
const darkToggle = document.getElementById("darkModeToggle");

darkToggle.addEventListener("change", () => {
  if (darkToggle.checked) {
    document.body.classList.add("dark");
    localStorage.setItem("mode", "dark");
  } else {
    document.body.classList.remove("dark");
    localStorage.setItem("mode", "light");
  }
});

// Load saved mode
if (localStorage.getItem("mode") === "dark") {
  document.body.classList.add("dark");
  darkToggle.checked = true;
}

/* ---------------- ROLE TOGGLE FIX ---------------- */

// LOGIN ROLE TOGGLE
document.getElementById("loginRoleFarmer").addEventListener("click", () => {
  document.getElementById("loginRoleInput").value = "farmer";
  
  document.getElementById("loginRoleFarmer").classList.add("active");
  document.getElementById("loginRoleIndustry").classList.remove("active");
});

document.getElementById("loginRoleIndustry").addEventListener("click", () => {
  document.getElementById("loginRoleInput").value = "industry";

  document.getElementById("loginRoleIndustry").classList.add("active");
  document.getElementById("loginRoleFarmer").classList.remove("active");
});


// REGISTER ROLE TOGGLE
document.getElementById("regRoleFarmer").addEventListener("click", () => {
  document.getElementById("registerRoleInput").value = "farmer";

  document.getElementById("regRoleFarmer").classList.add("active");
  document.getElementById("regRoleIndustry").classList.remove("active");
});

document.getElementById("regRoleIndustry").addEventListener("click", () => {
  document.getElementById("registerRoleInput").value = "industry";

  document.getElementById("regRoleIndustry").classList.add("active");
  document.getElementById("regRoleFarmer").classList.remove("active");
});

