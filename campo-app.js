/* ==========================================================================
   CampoIA PWA v3.0 — Core Application Logic (LABStudio.pna · Paraná, ER)
   0 API Keys · Offline-First LocalStorage · Proxy IA Cero-Logs · Open-Meteo 7d
   Copernicus Sentinel-2 Proxy · Mercado Pago USD->ARS · Branded PDF + WhatsApp
   ========================================================================== */
(function () {
  'use strict';

  const GOOGLE_CLIENT_ID = '770326349307-rv1uf77479oc8ejrsh3hmhkieqgous2o.apps.googleusercontent.com';
  const N8N = {
    AUTH: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-auth',
    ESTADO: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-estado',
    PROXY: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-proxy',
    SATELITAL: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-satelital',
    CHECKOUT: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-crear-pago',
    API_REF: 'https://vps-6064485-x.dattaweb.com/webhook/campoia-api',
  };

  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  // =========================================================================
  // STATE & STORAGE HELPERS (Offline-First)
  // =========================================================================
  const readJSON = (k, fallback) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  };
  const writeJSON = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  };

  let dolarOficial = 1655;
  let dolarMep = 1651;
  let onAgroMercadosSync = () => {};
  let session = readJSON('campoia_session_v3', null);
  const evWeights = { 'Vaca': 1.0, 'Vaquillona': 0.8, 'Novillo': 0.9, 'Ternero/a': 0.55, 'Toro': 1.2 };
  const diasSem = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  let lotes = readJSON('campoia_lotes_v3', [
    {
      id: 'lote-parana-1',
      nombre: 'Lote La Loma · Paraná',
      cultivo: 'Soja 1ª',
      hectareas: 68.4,
      coords: [[-31.768, -60.459], [-31.768, -60.450], [-31.761, -60.450], [-31.761, -60.459]],
      ndvi: 0.78,
      rain7d: 0,
      sprayStatus: 'Evaluando...',
    },
    {
      id: 'lote-victoria-2',
      nombre: 'Potrero El Sauce · Victoria',
      cultivo: 'Maíz',
      hectareas: 44.2,
      coords: [[-32.621, -60.159], [-32.621, -60.152], [-32.615, -60.152], [-32.615, -60.159]],
      ndvi: 0.71,
      rain7d: 0,
      sprayStatus: 'Evaluando...',
    },
  ]);

  let lpgHistory = readJSON('campoia_lpg_v3', []);
  let animales = readJSON('campoia_animales_v3', [
    { id: 'a1', ide: 'AR032000148291', cat: 'Vaca', peso: 430, lote: 'Potrero El Sauce' },
    { id: 'a2', ide: 'AR032000148292', cat: 'Novillo', peso: 395, lote: 'Potrero El Sauce' },
    { id: 'a3', ide: 'AR032000148293', cat: 'Vaquillona', peso: 320, lote: 'Potrero El Sauce' },
  ]);
  let senasaItems = readJSON('campoia_senasa_v3', [
    { id: 's1', tipo: 'Vacunación Fiebre Aftosa', fecha: new Date(Date.now() + 12 * 86400000).toISOString().slice(0, 10), nota: 'Campaña Entre Ríos', done: false },
    { id: 's2', tipo: 'Renovación RENSPA', fecha: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10), nota: 'Establecimiento principal', done: false },
  ]);
  let labores = readJSON('campoia_labores_v3', [
    { id: 'lb1', tipo: 'Pulverización Terrestre', lote: 'Lote La Loma', has: 68, gasoil: 1.8, precioGasoil: 1.15, tarifa: 11, costoHa: 13.07, totalUsd: 888.76 },
  ]);
  let flota = readJSON('campoia_flota_v3', [
    { id: 'f1', nombre: 'Tractor John Deere 6155J', horas: 4380, nextService: 4500 },
    { id: 'f2', nombre: 'Pulverizadora Pla MAP 3', horas: 2110, nextService: 2250 },
  ]);
  let brandCfg = readJSON('campoia_brand_v3', {
    estudio: 'Ing. Agr. Asesoramiento Rural',
    matricula: 'MP Entre Ríos Nº 1482',
    cliente: 'Estancia Santa Elena · Paraná',
    wa: '',
    logo: '',
    obs: '',
  });

  // Check URL parameters from landing viral hook (?lat=&lng=&zona=)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('lat') && urlParams.has('lng')) {
    const lat = Number(urlParams.get('lat'));
    const lng = Number(urlParams.get('lng'));
    const zona = urlParams.get('zona') || 'Lote desde Mapa';
    if (!isNaN(lat) && !isNaN(lng)) {
      const dLat = 0.0029, dLng = 0.0034;
      const newLot = {
        id: 'lote-url-' + Date.now(),
        nombre: `${zona} (40 ha)`,
        cultivo: 'Soja 1ª',
        hectareas: 40.0,
        coords: [[lat - dLat, lng - dLng], [lat - dLat, lng + dLng], [lat + dLat, lng + dLng], [lat + dLat, lng - dLng]],
        ndvi: 0.74,
        rain7d: 0,
        sprayStatus: 'Evaluando...',
      };
      lotes.unshift(newLot);
      writeJSON('campoia_lotes_v3', lotes);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  let selectedLotId = lotes[0] ? lotes[0].id : null;

  // =========================================================================
  // THEME (MODO SOL / CAMIONETA) & ONLINE/OFFLINE STATUS
  // =========================================================================
  const rootEl = document.documentElement;
  function applyTheme(t) {
    if (t === 'sun') {
      rootEl.setAttribute('data-theme', 'sun');
      document.getElementById('appThemeIcon').textContent = '🌙';
      document.getElementById('appThemeText').textContent = 'Modo Noche';
    } else {
      rootEl.removeAttribute('data-theme');
      document.getElementById('appThemeIcon').textContent = '☀️';
      document.getElementById('appThemeText').textContent = 'Modo Sol';
    }
    localStorage.setItem('campoia_theme', t);
  }
  applyTheme(localStorage.getItem('campoia_theme') || 'dark');
  document.getElementById('appThemeBtn').addEventListener('click', () => {
    applyTheme(rootEl.getAttribute('data-theme') === 'sun' ? 'dark' : 'sun');
  });

  function updateNetStatus() {
    const pill = document.getElementById('netStatusPill');
    const txt = document.getElementById('netStatusText');
    if (navigator.onLine) {
      pill.classList.remove('offline');
      txt.textContent = 'En línea';
    } else {
      pill.classList.add('offline');
      txt.textContent = 'Modo Offline';
    }
  }
  window.addEventListener('online', updateNetStatus);
  window.addEventListener('offline', updateNetStatus);
  updateNetStatus();

  // =========================================================================
  // 6-TAB NAVIGATION
  // =========================================================================
  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b.dataset.tab === tabName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === 'panel-' + tabName);
    });
    if (tabName === 'lotes' && appMap) {
      setTimeout(() => appMap.invalidateSize(), 120);
    }
    if (tabName === 'informes') {
      renderPdfPreview();
    }
  }

  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });

  const initialHash = (window.location.hash || '').replace('#', '');
  if (initialHash.startsWith('granos-')) {
    switchTab('granos');
  } else if (['lotes', 'granos', 'contratos', 'hacienda', 'maquinaria', 'informes'].includes(initialHash)) {
    switchTab(initialHash);
  }

  // =========================================================================
  // LIVE DOLARAPI (OFICIAL & MEP)
  // =========================================================================
  fetch('https://dolarapi.com/v1/dolares')
    .then((r) => r.json())
    .then((list) => {
      if (!Array.isArray(list)) return;
      const of = list.find((d) => d.casa === 'oficial');
      const mep = list.find((d) => d.casa === 'bolsa');
      if (of && of.venta) dolarOficial = Number(of.venta);
      if (mep && mep.venta) dolarMep = Number(mep.venta);
      document.getElementById('dolarTopPill').textContent = `Oficial $${dolarOficial.toLocaleString('es-AR')} · MEP $${dolarMep.toLocaleString('es-AR')}`;
      document.getElementById('dolarGranosBadge').textContent = `Oficial $${dolarOficial.toLocaleString('es-AR')} · MEP $${dolarMep.toLocaleString('es-AR')}`;
      const lpgDol = document.getElementById('lpgDolar');
      if (lpgDol) {
        lpgDol.value = Math.round(dolarOficial);
        calcLpg();
      }
      renderMaquinaria();
      onAgroMercadosSync();
    })
    .catch(() => {
      document.getElementById('dolarTopPill').textContent = `Ref. $${dolarOficial.toLocaleString('es-AR')}`;
    });

  // =========================================================================
  // MOTOR SAAS FISCOIA: GOOGLE 1-CLIC + PROXY IA CERO-LOGS + MERCADO PAGO
  // =========================================================================
  const authModal = document.getElementById('authModal');
  const openAuthModal = () => {
    refreshAuthModalUI();
    authModal.classList.add('open');
    renderGoogleButton();
  };
  const closeAuthModal = () => authModal.classList.remove('open');

  document.getElementById('accountBtn').addEventListener('click', openAuthModal);
  document.getElementById('closeAuthModal').addEventListener('click', closeAuthModal);
  authModal.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModal(); });

  function refreshAuthModalUI() {
    const outView = document.getElementById('authLoggedOutView');
    const inView = document.getElementById('authLoggedInView');
    const btnLbl = document.getElementById('accountBtnLabel');
    if (session && session.email && session.codigoAcceso) {
      outView.style.display = 'none';
      inView.style.display = 'flex';
      const planTxt = session.plan && session.plan !== 'gratis' ? `Plan ${session.plan.toUpperCase()}` : `Prueba (${session.diasRestantes ?? 5}d)`;
      btnLbl.textContent = `${session.nombre ? session.nombre.split(' ')[0] : session.email.split('@')[0]} · ${planTxt}`;
      document.getElementById('accEmailDisplay').textContent = session.email;
      document.getElementById('accPlanDisplay').textContent = planTxt;
      document.getElementById('accQuotaDisplay').textContent = `Clave: ${session.codigoAcceso} · Consultas IA: ${session.usadasMesActual || 0}/${session.limiteMensual || 50}`;
    } else {
      outView.style.display = 'flex';
      inView.style.display = 'none';
      btnLbl.textContent = 'Ingresar con Google (5d gratis)';
    }
  }
  refreshAuthModalUI();

  function renderGoogleButton() {
    const slot = document.getElementById('googleBtnSlot');
    if (!slot || !window.google || !google.accounts || !google.accounts.id) return;
    slot.innerHTML = '';
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleGoogleCredential,
    });
    google.accounts.id.renderButton(slot, {
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      locale: 'es',
      width: 300,
    });
  }

  async function handleGoogleCredential(response) {
    if (!response || !response.credential) return;
    try {
      const res = await fetch(N8N.AUTH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential, producto: 'CampoIA' }),
      });
      const data = await res.json();
      if (data && (data.email || data.ok)) {
        session = {
          email: data.email,
          nombre: data.nombre || '',
          codigoAcceso: data.codigoAcceso || '',
          plan: data.plan || 'gratis',
          diasRestantes: data.diasRestantes ?? 5,
          usadasMesActual: data.usadasMesActual || 0,
          limiteMensual: data.limiteMensual || 50,
        };
        writeJSON('campoia_session_v3', session);
        refreshAuthModalUI();
        alert(`¡Bienvenido a CampoIA, ${session.nombre || session.email}!\nTu clave de acceso (${session.codigoAcceso}) ya está activa.`);
      } else {
        alert(data.error || 'No pudimos completar el login con Google.');
      }
    } catch {
      alert('No pudimos conectar con el servidor de acceso. Revisá tu conexión.');
    }
  }

  document.getElementById('btnManualVerify').addEventListener('click', async () => {
    const email = document.getElementById('manualEmail').value.trim().toLowerCase();
    const code = document.getElementById('manualCode').value.trim().toUpperCase();
    if (!email || !code) return alert('Completá email y clave CAMPO-XXXX.');
    try {
      const res = await fetch(N8N.PROXY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, codigoAcceso: code, modo: 'validar', product: 'CampoIA' }),
      });
      const data = await res.json();
      if (data && data.ok) {
        session = {
          email,
          nombre: data.nombre || email.split('@')[0],
          codigoAcceso: code,
          plan: data.plan || 'gratis',
          diasRestantes: data.diasRestantes ?? 5,
          usadasMesActual: data.uso ? data.uso.usadas : 0,
          limiteMensual: data.uso ? data.uso.limite : 50,
        };
        writeJSON('campoia_session_v3', session);
        refreshAuthModalUI();
        closeAuthModal();
      } else {
        alert(data.error || 'Clave o email inválidos.');
      }
    } catch {
      alert('Sin conexión para validar la clave.');
    }
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    session = null;
    localStorage.removeItem('campoia_session_v3');
    refreshAuthModalUI();
  });

  async function startMercadoPago(planTipo) {
    if (!session || !session.email) {
      openAuthModal();
      return;
    }
    const msg = document.getElementById('mpStatusMsg');
    msg.textContent = 'Generando link de pago en Mercado Pago al Dólar Oficial de hoy...';
    try {
      const res = await fetch(N8N.CHECKOUT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: session.email, nombre: session.nombre || 'Productor CampoIA', plan: planTipo }),
      });
      const data = await res.json();
      if (data && data.ok && data.init_point) {
        msg.textContent = `Total: $${Number(data.monto_ars).toLocaleString('es-AR')} ARS (USD ${data.precio_usd} × $${data.cotizacion_oficial}). Redirigiendo a Mercado Pago...`;
        window.open(data.init_point, '_blank', 'noopener');
      } else {
        msg.textContent = data.error || 'No pudimos generar el link de Mercado Pago.';
      }
    } catch {
      msg.textContent = 'Error de conexión al generar Mercado Pago. Probá nuevamente o escribinos por WhatsApp.';
    }
  }

  document.getElementById('btnPayMensual').addEventListener('click', () => startMercadoPago('mensual'));
  document.getElementById('btnPayCampana').addEventListener('click', () => startMercadoPago('campana'));

  if (urlParams.has('upgrade')) {
    setTimeout(openAuthModal, 350);
  }

  // Zero-Logs AI Proxy caller (NEVER asks user for API keys)
  async function callCampoIA(userMessage, systemPrompt) {
    if (!navigator.onLine) {
      return '⚠️ Estás sin señal (Modo Offline). Las herramientas de cálculo, lotes guardados, hacienda, SENASA y PDF funcionan sin internet; las consultas a la IA requieren señal 4G/Wi-Fi.';
    }
    if (!session || !session.email || !session.codigoAcceso) {
      openAuthModal();
      return '🔒 Ingresá en 1 clic con Google (5 días gratis sin tarjeta, cero API keys) para ejecutar análisis de IA sobre tus liquidaciones y contratos.';
    }
    const res = await fetch(N8N.PROXY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: session.email,
        codigoAcceso: session.codigoAcceso,
        product: 'CampoIA',
        modo: 'chat',
        payload: {
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 1400,
          system: systemPrompt,
          messages: [{ role: 'user', content: userMessage }],
        },
      }),
    });
    const data = await res.json();
    if (data && data.ok) {
      if (data.uso) {
        session.usadasMesActual = data.uso.usadas;
        session.limiteMensual = data.uso.limite;
        writeJSON('campoia_session_v3', session);
        refreshAuthModalUI();
      }
      return data.texto || data.respuesta || 'Análisis completado.';
    }
    if (data && (data.motivo === 'trial_expirado' || data.motivo === 'cuota_excedida')) {
      openAuthModal();
    }
    return '⚠️ ' + (data && data.error ? data.error : 'No pudimos completar la consulta de IA.');
  }

  async function extractPdfTextLocal(file) {
    if (!file) return '';
    if (file.name.toLowerCase().endsWith('.txt')) return await file.text();
    if (!window.pdfjsLib) return '';
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let out = '';
    const maxPages = Math.min(pdf.numPages, 12);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      out += tc.items.map((it) => it.str).join(' ') + '\n';
    }
    return out.trim();
  }

  // =========================================================================
  // TAB 1: LOTES + SENTINEL-2 NDVI + OPEN-METEO 7 DÍAS + PULVERIZACIÓN
  // =========================================================================
  const appMap = L.map('app-map', { zoomControl: true }).setView([-31.765, -60.455], 13);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Satélite Esri · Sentinel-2 · Open-Meteo',
    maxZoom: 18,
  }).addTo(appMap);

  const polygonLayerGroup = L.layerGroup().addTo(appMap);
  let drawing = false;
  let drawPoints = [];
  let drawPreviewPoly = null;
  let ndviChart = null;

  function calcAreaHectares(coords) {
    if (!coords || coords.length < 3) return 0;
    const R = 6378137;
    const lat0 = (coords[0][0] * Math.PI) / 180;
    const pts = coords.map(([lat, lng]) => [
      ((lng * Math.PI) / 180) * R * Math.cos(lat0),
      ((lat * Math.PI) / 180) * R,
    ]);
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      area += x1 * y2 - x2 * y1;
    }
    return Math.round((Math.abs(area) / 2 / 10000) * 10) / 10;
  }

  function lotCenter(coords) {
    const lat = coords.reduce((a, c) => a + c[0], 0) / coords.length;
    const lng = coords.reduce((a, c) => a + c[1], 0) / coords.length;
    return [lat, lng];
  }

  function renderLotsList() {
    const box = document.getElementById('lotsList');
    const totalHas = lotes.reduce((a, l) => a + (Number(l.hectareas) || 0), 0);
    document.getElementById('totalHasBadge').textContent = `${totalHas.toFixed(1)} ha totales`;

    polygonLayerGroup.clearLayers();
    box.innerHTML = '';

    lotes.forEach((l) => {
      const isSel = l.id === selectedLotId;
      const poly = L.polygon(l.coords, {
        color: isSel ? '#E8C24A' : '#8FC15E',
        weight: isSel ? 3 : 2,
        fillColor: isSel ? '#5D8438' : '#8FC15E',
        fillOpacity: isSel ? 0.34 : 0.18,
      }).addTo(polygonLayerGroup);
      poly.on('click', () => selectLot(l.id));

      const div = document.createElement('div');
      div.className = 'lot-item' + (isSel ? ' selected' : '');
      div.innerHTML = `
        <div>
          <strong style="display:block;font-size:14.5px;">${l.nombre}</strong>
          <small style="color:var(--text-muted);">${l.cultivo} · ${l.hectareas} ha · NDVI ${(l.ndvi || 0.72).toFixed(2)}</small>
        </div>
        <button type="button" class="icon-btn" data-del="${l.id}" title="Eliminar lote" style="height:30px;padding:0 10px;font-size:12px;">✕</button>
      `;
      div.addEventListener('click', (e) => {
        if (e.target && e.target.dataset && e.target.dataset.del) {
          e.stopPropagation();
          lotes = lotes.filter((x) => x.id !== l.id);
          writeJSON('campoia_lotes_v3', lotes);
          if (selectedLotId === l.id) selectedLotId = lotes[0] ? lotes[0].id : null;
          renderLotsList();
          if (selectedLotId) selectLot(selectedLotId);
          return;
        }
        selectLot(l.id);
      });
      box.appendChild(div);
    });
    updateHaciendaKpis();
  }

  let activeSatIndex = 'ndvi';
  let currentSatBundle = null;

  function renderNdviChart(bundle, idxKey = activeSatIndex) {
    const ctx = document.getElementById('ndviChart');
    if (!ctx || !window.Chart || !bundle) return;
    const metaMap = {
      ndvi: { label: 'NDVI Actual (Vigor)', prev: 'NDVI Campaña Anterior', color: '#8FC15E', bg: 'rgba(143,193,94,0.20)', min: 0.1, max: 1.0 },
      ndmi: { label: 'NDMI Actual (Humedad)', prev: 'NDMI Campaña Anterior', color: '#38BDF8', bg: 'rgba(56,189,248,0.18)', min: -0.4, max: 0.8 },
      ndre: { label: 'NDRE Actual (Nitrógeno)', prev: 'NDRE Campaña Anterior', color: '#F59E0B', bg: 'rgba(245,158,11,0.18)', min: 0.0, max: 0.8 },
    };
    const m = metaMap[idxKey] || metaMap.ndvi;
    const curArr = bundle.current.map((p) => p[idxKey]);
    const prevArr = bundle.previous.map((p) => p[idxKey]);
    const labels = bundle.current.map((p) => p.label);

    if (ndviChart) ndviChart.destroy();
    ndviChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: m.label,
            data: curArr,
            borderColor: m.color,
            backgroundColor: m.bg,
            fill: true,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: '#E8C24A',
          },
          {
            label: m.prev,
            data: prevArr,
            borderColor: 'rgba(232,194,74,0.65)',
            borderDash: [6, 5],
            backgroundColor: 'transparent',
            fill: false,
            tension: 0.35,
            pointRadius: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            labels: { color: '#9FB094', boxWidth: 14, font: { size: 11 } },
          },
        },
        scales: {
          y: { min: m.min, max: m.max, grid: { color: 'rgba(255,255,255,0.08)' }, ticks: { color: '#9FB094' } },
          x: { grid: { display: false }, ticks: { color: '#9FB094' } },
        },
      },
    });
  }

  // Sub-tabs & index switcher wiring
  document.querySelectorAll('.sat-idx-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSatIndex = btn.dataset.idx || 'ndvi';
      document.querySelectorAll('.sat-idx-btn').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.style.borderColor = on ? 'var(--brand-bright)' : '';
        b.style.color = on ? 'var(--brand-bright)' : '';
      });
      if (currentSatBundle) renderNdviChart(currentSatBundle, activeSatIndex);
    });
  });

  document.querySelectorAll('.sat-sub-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.satTab;
      document.querySelectorAll('.sat-sub-btn').forEach((b) => {
        b.classList.toggle('btn-primary', b === btn);
        b.classList.toggle('btn-outline', b !== btn);
      });
      document.querySelectorAll('.sat-sub-panel').forEach((p) => {
        p.style.display = p.id === `sat-panel-${target}` ? 'block' : 'none';
      });
    });
  });

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildLotGeoJson(lot, isEudr = false) {
    const ring = lot.coords.map(([la, lo]) => [Number(lo.toFixed(6)), Number(la.toFixed(6))]);
    ring.push(ring[0]);
    const [lat, lng] = lotCenter(lot.coords);
    return JSON.stringify({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: {
          nombre: lot.nombre,
          cultivo: lot.cultivo,
          hectareas: lot.hectareas,
          centroide_wgs84: [Number(lng.toFixed(6)), Number(lat.toFixed(6))],
          ndvi_actual: lot.ndvi,
          ndmi_actual: lot.ndmi,
          ndre_actual: lot.ndre,
          scoring_lote: lot.score,
          rinde_orientativo_qq_ha: lot.estYieldQq,
          eudr_corte_2020: lot.eudrStatus || 'Sin evidencia de desmonte post-2020',
          fecha_generacion: new Date().toISOString().slice(0, 10),
          estandar: isEudr ? 'EUDR-EU-2023-1115-WGS84' : 'CampoIA-Sentinel2',
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      }],
    }, null, 2);
  }

  function renderSatelliteIntelligence(lot, bundle, rain7d, avgMax) {
    const cur = bundle.current;
    const prev = bundle.previous;
    const last = cur[cur.length - 1];
    const prevMonth = cur.length > 1 ? cur[cur.length - 2] : last;
    const lastPrevYear = prev[prev.length - 1] || last;
    const ndvi = last.ndvi;
    const ndmi = last.ndmi;
    const ndre = last.ndre;
    const deltaMonth = Number((ndvi - prevMonth.ndvi).toFixed(2));
    const deltaYoY = Number((ndvi - lastPrevYear.ndvi).toFixed(2));
    const spread = Number((last.p90 - last.p10).toFixed(2));
    const stDev = Number((last.stDev || spread / 2.6).toFixed(2));
    const has = Number(lot.hectareas) || 50;

    // 1. Update multispectral KPIs
    document.getElementById('appNdmiVal').textContent = ndmi.toFixed(2);
    document.getElementById('appNdmiStatus').textContent =
      ndmi >= 0.25 ? 'Humedad óptima' : ndmi >= 0.08 ? 'Humedad moderada' : 'Estrés hídrico';
    document.getElementById('appNdreVal').textContent = ndre.toFixed(2);
    document.getElementById('appNdreStatus').textContent =
      ndre >= 0.36 ? 'Buen nivel N' : ndre >= 0.24 ? 'Nitrógeno medio' : 'Deficiencia N';

    // 2. AgTech: Early alerts & intra-lot heterogeneity
    const alertBanner = document.getElementById('satAlertBanner');
    alertBanner.classList.remove('ok', 'warn', 'bad');
    let alertStatus = 'Homogéneo';
    if (deltaMonth <= -0.14 || ndmi < 0.03) {
      alertBanner.classList.add('bad');
      alertStatus = 'Alerta temprana';
      document.getElementById('satAlertTitle').textContent = '🔴 Caída brusca / Estrés hídrico detectado';
      document.getElementById('satAlertDesc').textContent = `Variación mensual NDVI ${deltaMonth >= 0 ? '+' : ''}${deltaMonth} · NDMI ${ndmi.toFixed(2)} · Dispersión p90-p10: ${spread.toFixed(2)}. Revisar lote por sequía, plaga, granizo o falla localizada.`;
    } else if (spread >= 0.22 || deltaYoY <= -0.08) {
      alertBanner.classList.add('warn');
      alertStatus = 'Zonas rezagadas';
      document.getElementById('satAlertTitle').textContent = '🟡 Lote heterogéneo — Zonas rezagadas detectadas';
      document.getElementById('satAlertDesc').textContent = `Dispersión p90-p10: ${spread.toFixed(2)} (σ=${stDev.toFixed(2)}) · Interanual ${deltaYoY >= 0 ? '+' : ''}${deltaYoY}. Posible compactación, bajos o diferencia de fertilidad.`;
    } else {
      alertBanner.classList.add('ok');
      document.getElementById('satAlertTitle').textContent = '🟢 Desarrollo uniforme y sin quiebres bruscos';
      document.getElementById('satAlertDesc').textContent = `Dispersión p90-p10: ${spread.toFixed(2)} (σ=${stDev.toFixed(2)}) · Comparativa interanual ${deltaYoY >= 0 ? '+' : ''}${deltaYoY} vs. campaña pasada.`;
    }
    const spreadBadge = document.getElementById('satSpreadBadge');
    spreadBadge.textContent = `σ ${stDev.toFixed(2)}`;
    spreadBadge.className = 'tabular badge ' + (alertStatus === 'Alerta temprana' ? 'badge-bad' : alertStatus === 'Zonas rezagadas' ? 'badge-gold' : 'badge-ok');

    // 3. 3-Zone variable prescription (Alta / Media / Baja)
    const isGraminea = /Maíz|Trigo|Sorgo/i.test(lot.cultivo);
    const pctLow = spread >= 0.22 ? 0.28 : spread >= 0.14 ? 0.22 : 0.15;
    const pctHigh = ndvi >= 0.72 ? 0.38 : 0.30;
    const pctMid = Number((1 - pctLow - pctHigh).toFixed(2));
    const zones = [
      {
        name: '🟢 Ambiente Alto (Potencial)',
        ha: Number((has * pctHigh).toFixed(1)),
        pct: Math.round(pctHigh * 100),
        ndvi: last.p90.toFixed(2),
        ndre: Math.min(0.75, ndre + 0.08).toFixed(2),
        rx: isGraminea ? 'Refuerzo N (+15% Urea) · Mantener densidad alta' : 'Foliar / Inoculante óptimo · Priorizar sanidad',
      },
      {
        name: '🟡 Ambiente Medio (Base)',
        ha: Number((has * pctMid).toFixed(1)),
        pct: Math.round(pctMid * 100),
        ndvi: last.p50.toFixed(2),
        ndre: ndre.toFixed(2),
        rx: isGraminea ? 'Dosis estándar (100% N base) · Monitoreo NDRE' : 'Manejo estándar · Seguir ventana de lluvias',
      },
      {
        name: '🔴 Ambiente Bajo (Rezagado)',
        ha: Number((has * pctLow).toFixed(1)),
        pct: Math.round(pctLow * 100),
        ndvi: last.p10.toFixed(2),
        ndre: Math.max(0.08, ndre - 0.09).toFixed(2),
        rx: ndmi < 0.08 ? 'Recorrer por sequía/loma · Reducir dosis -25%' : 'Verificar compactación, bajo o plaga · Ajustar -20%',
      },
    ];
    lot.rxZones = zones;
    document.getElementById('rxZonesBody').innerHTML = zones.map((z) => `
      <tr>
        <td><strong>${z.name}</strong></td>
        <td class="tabular">${z.ha} ha (${z.pct}%)</td>
        <td class="tabular">${z.ndvi} / ${z.ndre}</td>
        <td>${z.rx}</td>
      </tr>
    `).join('');
    document.getElementById('rxSavingsNote').textContent =
      `Ambientación variable estimada sobre ${has} ha: reasignando insumos desde el ${zones[2].pct}% rezagado hacia el ${zones[0].pct}% de alto potencial se optimiza entre 8% y 14% del gasto en fertilización/riego.`;

    // 4. Seguros agrícolas, Rinde orientativo & Scoring (0-100)
    const yieldBaseMap = {
      'Soja 1ª': { min: 16, max: 44 },
      'Soja 2ª': { min: 12, max: 32 },
      'Maíz': { min: 45, max: 118 },
      'Trigo': { min: 18, max: 52 },
      'Girasol': { min: 14, max: 32 },
      'Sorgo': { min: 30, max: 78 },
    };
    const yb = yieldBaseMap[lot.cultivo] || { min: 15, max: 40 };
    const vigorNorm = Math.max(0, Math.min(1, (ndvi - 0.28) / 0.56));
    const waterFactor = ndmi < 0.05 ? 0.86 : ndmi > 0.45 && rain7d > 90 ? 0.90 : 1.0;
    const estYieldQq = /Pastura|Hacienda/i.test(lot.cultivo)
      ? null
      : Math.round((yb.min + (yb.max - yb.min) * vigorNorm) * waterFactor);

    let score = Math.round(
      Math.max(15, Math.min(98,
        vigorNorm * 52 +
        Math.max(0, Math.min(1, (ndmi + 0.1) / 0.5)) * 20 +
        Math.max(0, 1 - spread / 0.45) * 16 +
        (deltaMonth >= -0.05 ? 12 : deltaMonth >= -0.12 ? 6 : 0)
      ))
    );
    const scoreTier = score >= 78 ? 'Apto Crédito / Seguro (A)' : score >= 58 ? 'Riesgo Moderado (B)' : 'Alerta Técnica (C)';
    document.getElementById('appLotScore').textContent = `${score}/100`;
    document.getElementById('appLotScoreStatus').textContent = score >= 78 ? 'Perfil A' : score >= 58 ? 'Perfil B' : 'Perfil C';
    document.getElementById('scScoreBig').textContent = `${score} / 100`;
    document.getElementById('scScoreTier').textContent = scoreTier;
    document.getElementById('scYieldVal').textContent = estYieldQq ? `${estYieldQq} qq/ha` : 'Forraje activo';
    document.getElementById('scYieldSub').textContent = estYieldQq
      ? `Total est.: ${Math.round((estYieldQq * has) / 10)} tn en ${has} ha (${lot.cultivo})`
      : `Cobertura vegetal activa · ${has} ha`;

    const sowingOk = ndvi >= 0.40 || (cur[cur.length - 1].ndvi - cur[0].ndvi) >= 0.10;
    document.getElementById('scSowingStatus').textContent = sowingOk ? '✅ Siembra verificada' : '⚠️ Barbecho / Baja cob.';
    document.getElementById('scSowingDetail').textContent = sowingOk
      ? `Evolución NDVI +${Math.max(0, ndvi - cur[0].ndvi).toFixed(2)} en campaña`
      : 'NDVI aún bajo para cultivo establecido';

    const claimBanner = document.getElementById('scClaimBanner');
    claimBanner.classList.remove('ok', 'warn', 'bad');
    let claimType = 'Sin siniestro activo';
    let affectedPct = 0;
    if (deltaMonth <= -0.14) {
      claimType = 'Posible Granizo / Plaga / Helada (quiebre brusco)';
      affectedPct = Math.min(85, Math.round(Math.abs(deltaMonth) * 260));
      claimBanner.classList.add('bad');
      document.getElementById('scClaimTitle').textContent = `🔴 ${claimType}`;
      document.getElementById('scClaimDesc').textContent = `Caída abrupta de NDVI (${deltaMonth}) respecto al período anterior (${prevMonth.label} → ${last.label}). Documentar en PDF para peritaje de seguro.`;
    } else if (ndmi < 0.04 && rain7d < 8) {
      claimType = 'Riesgo de Sequía / Estrés Hídrico';
      affectedPct = Math.min(70, Math.round((0.18 - ndmi) * 220));
      claimBanner.classList.add('warn');
      document.getElementById('scClaimTitle').textContent = `🟡 ${claimType}`;
      document.getElementById('scClaimDesc').textContent = `NDMI bajo (${ndmi.toFixed(2)}), lluvia 7d escasa (${rain7d.toFixed(0)} mm) y máxima media ${Math.round(avgMax)}°C. Monitorear merma de rinde.`;
    } else if (rain7d > 110 && ndmi > 0.42 && spread > 0.20) {
      claimType = 'Alerta de Anegamiento en Bajos';
      affectedPct = Math.min(45, Math.round(pctLow * 100));
      claimBanner.classList.add('warn');
      document.getElementById('scClaimTitle').textContent = `🟡 ${claimType}`;
      document.getElementById('scClaimDesc').textContent = `Lluvia acumulada elevada (${rain7d.toFixed(0)} mm) con saturación hídrica en sectores bajos del lote.`;
    } else {
      claimBanner.classList.add('ok');
      document.getElementById('scClaimTitle').textContent = '🟢 Sin eventos extremos ni quiebres de siniestro';
      document.getElementById('scClaimDesc').textContent = 'Evolución satelital NDVI y humedad NDMI consistentes con una campaña normal sin evidencia de daño abrupto.';
    }
    const affBadge = document.getElementById('scAffectedBadge');
    affBadge.textContent = `${affectedPct}% afect.`;
    affBadge.className = 'tabular badge ' + (affectedPct >= 30 ? 'badge-bad' : affectedPct > 0 ? 'badge-gold' : 'badge-ok');

    // 5. ESG, Carbono & EUDR 2020
    const eudrYears = bundle.eudrYears;
    const minHistNdvi = Math.min(...eudrYears.map((y) => y.ndvi));
    const maxDropYoY = eudrYears.reduce((mx, y, i) => (i === 0 ? 0 : Math.max(mx, eudrYears[i - 1].ndvi - y.ndvi)), 0);
    const eudrOk = maxDropYoY < 0.24 && minHistNdvi >= 0.30;
    const eudrStatus = eudrOk ? '✅ Apto EUDR (Sin desmonte)' : '⚠️ Revisar cambio de uso';
    const carbonHa = Number((1.4 + vigorNorm * 2.8 + (/Pastura|Hacienda/i.test(lot.cultivo) ? 0.9 : 0)).toFixed(1));
    const [lat, lng] = lotCenter(lot.coords);

    document.getElementById('eudrStatusVal').textContent = eudrOk ? '✅ Apto EUDR' : '⚠️ Revisión';
    document.getElementById('eudrStatusSub').textContent = eudrOk ? 'Uso agrícola estable desde 2020' : 'Variación histórica relevante post-2020';
    document.getElementById('eudrCarbonVal').textContent = `${carbonHa} tCO₂e/ha`;
    document.getElementById('eudrCarbonSub').textContent = `≈ ${Math.round(carbonHa * has)} tCO₂e/año en ${has} ha`;
    document.getElementById('eudrCenterVal').textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    document.getElementById('eudrVerticesSub').textContent = `${lot.coords.length} vértices WGS84 · ${has} ha`;

    document.getElementById('eudrHistoryBody').innerHTML = eudrYears.map((y) => `
      <tr>
        <td class="tabular"><strong>${y.year}</strong></td>
        <td class="tabular">${y.ndvi.toFixed(2)}</td>
        <td>${y.ndvi >= 0.55 ? 'Cobertura agrícola / pastura activa' : 'Rotación / barbecho agrícola'}</td>
        <td><span class="badge ${y.ok ? 'badge-ok' : 'badge-gold'}">${y.ok ? 'OK · Sin desmonte' : 'Revisar'}</span></td>
      </tr>
    `).join('');

    // Persist enriched metrics on lot for Tab 6 PDF & WhatsApp
    lot.ndvi = ndvi;
    lot.ndmi = ndmi;
    lot.ndre = ndre;
    lot.score = score;
    lot.scoreTier = scoreTier;
    lot.estYieldQq = estYieldQq;
    lot.alertStatus = alertStatus;
    lot.claimType = claimType;
    lot.eudrStatus = eudrStatus;
    lot.carbonHa = carbonHa;
    writeJSON('campoia_lotes_v3', lotes);
    renderPdfPreview();
  }

  // Export & AI Diagnostic buttons for Sentinel-2 Intelligence
  document.getElementById('btnExportRxCsv').addEventListener('click', () => {
    const lot = lotes.find((l) => l.id === selectedLotId);
    if (!lot || !lot.rxZones) return alert('Seleccioná un lote primero.');
    const rows = [
      ['Lote', 'Cultivo', 'Ambiente', 'Hectareas', 'Porcentaje', 'NDVI_Zona', 'NDRE_Zona', 'Prescripcion'],
      ...lot.rxZones.map((z) => [lot.nombre, lot.cultivo, z.name.replace(/[^\w\s()áéíóúÁÉÍÓÚñÑ-]/g, '').trim(), z.ha, z.pct + '%', z.ndvi, z.ndre, z.rx]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(`Prescripcion-${lot.nombre.replace(/[^a-zA-Z0-9]+/g, '-')}.csv`, csv, 'text/csv;charset=utf-8');
  });

  document.getElementById('btnExportGeoJson').addEventListener('click', () => {
    const lot = lotes.find((l) => l.id === selectedLotId);
    if (!lot) return alert('Seleccioná un lote primero.');
    downloadBlob(`Lote-${lot.nombre.replace(/[^a-zA-Z0-9]+/g, '-')}.geojson`, buildLotGeoJson(lot, false), 'application/geo+json');
  });

  document.getElementById('btnExportEudrGeoJson').addEventListener('click', () => {
    const lot = lotes.find((l) => l.id === selectedLotId);
    if (!lot) return alert('Seleccioná un lote primero.');
    downloadBlob(`EUDR-2020-${lot.nombre.replace(/[^a-zA-Z0-9]+/g, '-')}.geojson`, buildLotGeoJson(lot, true), 'application/geo+json');
  });

  document.getElementById('btnSendScoreToPdf').addEventListener('click', () => {
    const lot = lotes.find((l) => l.id === selectedLotId);
    if (lot) {
      const obsEl = document.getElementById('repObs');
      const note = `Evidencia satelital Sentinel-2 (${lot.nombre}, ${lot.hectareas} ha, ${lot.cultivo}): NDVI ${(lot.ndvi || 0).toFixed(2)}, NDMI ${(lot.ndmi || 0).toFixed(2)}, NDRE ${(lot.ndre || 0).toFixed(2)} | Scoring ${lot.score || 0}/100 (${lot.scoreTier || ''}) | ${lot.estYieldQq ? `Rinde orientativo ${lot.estYieldQq} qq/ha` : 'Cobertura forrajera'} | Siniestros: ${lot.claimType || 'Sin eventos'} | EUDR: ${lot.eudrStatus || 'Apto'}.`;
      obsEl.value = note;
      obsEl.dispatchEvent(new Event('input'));
    }
    switchTab('informes');
  });

  document.getElementById('btnSatAiDiag').addEventListener('click', async () => {
    const lot = lotes.find((l) => l.id === selectedLotId);
    const out = document.getElementById('satAiOutput');
    if (!lot) return;
    out.textContent = 'Analizando índices multiespectrales Sentinel-2 y clima del lote...';
    const prompt = `Sos ingeniero agrónomo experto en teledetección Sentinel-2 en Argentina. Analizá este lote y dame 3 acciones concretas de manejo (recorrida, fertilización variable / riego y alertas):
- Lote: ${lot.nombre} (${lot.hectareas} ha · Cultivo: ${lot.cultivo})
- NDVI actual: ${(lot.ndvi || 0.72).toFixed(2)} | NDMI (humedad): ${(lot.ndmi || 0.22).toFixed(2)} | NDRE (clorofila/N): ${(lot.ndre || 0.34).toFixed(2)}
- Estado heterogeneidad: ${lot.alertStatus || 'Normal'} | Siniestros: ${lot.claimType || 'Sin eventos'}
- Lluvia 7 días: ${lot.rain7d || 0} mm | Pulverización: ${lot.sprayStatus || 'OK'}
- Scoring satelital: ${lot.score || 75}/100 | Rinde orientativo: ${lot.estYieldQq ? lot.estYieldQq + ' qq/ha' : 'Pastura'}`;
    const reply = await callAI(prompt, 'diagnostico_satelital');
    out.textContent = reply;
  });

  async function selectLot(id) {
    selectedLotId = id;
    renderLotsList();
    const lot = lotes.find((l) => l.id === id);
    if (!lot) return;

    const [lat, lng] = lotCenter(lot.coords);
    appMap.fitBounds(lot.coords, { padding: [36, 36], maxZoom: 15 });

    document.getElementById('selLotTitle').textContent = lot.nombre;
    document.getElementById('appLotHas').textContent = `${lot.hectareas} ha`;
    document.getElementById('appLotCrop').textContent = lot.cultivo;

    // 1) Open-Meteo 7-day forecast + Spraying Window
    let rain7d = 0;
    let avgMax = 26;
    try {
      const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=America%2FArgentina%2FBuenos_Aires&past_days=30&forecast_days=7`;
      const wr = await fetch(wUrl);
      const wd = await wr.json();
      const d = wd.daily || {};
      const c = wd.current || {};
      const allRains = d.precipitation_sum || [];
      const pastRains = allRains.length > 7 ? allRains.slice(0, allRains.length - 7) : [];
      const rain30d = pastRains.reduce((a, b) => a + (Number(b) || 0), 0);
      const rains = allRains.slice(-7);
      const tmax = (d.temperature_2m_max || []).slice(-7);
      const tmin = (d.temperature_2m_min || []).slice(-7);
      const winds = (d.wind_speed_10m_max || []).slice(-7);
      const dates = (d.time || []).slice(-7);

      const rain30El = document.getElementById('appRain30dVal');
      const rain30Status = document.getElementById('appRain30dStatus');
      const rain30Delta = document.getElementById('appRain30dDelta');
      const rain30Bar = document.getElementById('appRain30dBar');
      if (rain30El) {
        const normalMm = 80;
        const diffPct = Math.round(((rain30d - normalMm) / normalMm) * 100);
        rain30El.textContent = `${rain30d.toFixed(1)} mm`;
        const tRain = document.getElementById('tickerRain30d');
        if (tRain) tRain.textContent = `${rain30d.toFixed(1)} mm`;
        if (rain30Delta) rain30Delta.textContent = `Normal estacional: ~${normalMm} mm/mes (${diffPct >= 0 ? '+' : ''}${diffPct}%)`;
        if (rain30Status) {
          rain30Status.textContent = rain30d < 50 ? 'Déficit hídrico' : (rain30d > 120 ? 'Exceso / Alerta' : 'Adecuada / Normal');
          rain30Status.style.color = rain30d < 50 ? '#E8C24A' : (rain30d > 120 ? '#E57373' : '#8FC15E');
        }
        if (rain30Bar) rain30Bar.style.width = `${Math.min(100, Math.round((rain30d / 120) * 100))}%`;
      }

      rain7d = rains.reduce((a, b) => a + (Number(b) || 0), 0);
      avgMax = tmax.length ? tmax.reduce((a, b) => a + b, 0) / tmax.length : 26;
      lot.rain7d = Number(rain7d.toFixed(1));
      lot.rain30d = Number(rain30d.toFixed(1));

      document.getElementById('appRain7d').textContent = `${rain7d.toFixed(1)} mm`;
      document.getElementById('appTempNow').textContent = `${Math.round(c.temperature_2m || 24)}°C · HR ${Math.round(c.relative_humidity_2m || 60)}%`;

      const wind = Math.round(c.wind_speed_10m || 0);
      const hum = Math.round(c.relative_humidity_2m || 60);
      const temp = Math.round(c.temperature_2m || 24);
      const rainNow = Number(c.precipitation || 0);
      const sb = document.getElementById('appSprayBanner');
      sb.classList.remove('ok', 'warn', 'bad');
      document.getElementById('appWindNow').textContent = `${wind} km/h`;

      if (rainNow > 0.4 || wind > 18 || hum < 35 || temp > 33) {
        sb.classList.add('bad');
        lot.sprayStatus = 'No pulverizar';
        document.getElementById('appSprayTitle').textContent = '🔴 No Pulverizar ahora';
        document.getElementById('appSprayDesc').textContent = `Viento ${wind} km/h · ${temp}°C · HR ${hum}%. Alto riesgo de deriva o evaporación.`;
      } else if (wind > 12 || hum < 45 || temp > 29) {
        sb.classList.add('warn');
        lot.sprayStatus = 'Precaución';
        document.getElementById('appSprayTitle').textContent = '🟡 Precaución — Usar antideriva';
        document.getElementById('appSprayDesc').textContent = `Viento ${wind} km/h · ${temp}°C · HR ${hum}%. Revisar inversión térmica.`;
      } else {
        sb.classList.add('ok');
        lot.sprayStatus = 'Óptima';
        document.getElementById('appSprayTitle').textContent = '🟢 Ventana Óptima de Pulverización';
        document.getElementById('appSprayDesc').textContent = `Viento ${wind} km/h · ${temp}°C · HR ${hum}% · Sin precipitación activa.`;
      }

      document.getElementById('appForecast7d').innerHTML = dates.slice(0, 7).map((iso, i) => {
        const dt = new Date(iso + 'T12:00:00');
        const dn = i === 0 ? 'Hoy' : diasSem[dt.getDay()];
        return `<div class="fday">
          <div class="fday-name">${dn}</div>
          <div class="fday-mm">${Number(rains[i] || 0).toFixed(0)}mm</div>
          <div class="fday-temp">${Math.round(tmax[i] || 0)}°/${Math.round(tmin[i] || 0)}°</div>
          <div class="fday-wind">${Math.round(winds[i] || 0)}km/h</div>
        </div>`;
      }).join('');
    } catch {
      document.getElementById('appRain7d').textContent = 'Offline';
    }

    // 2) Sentinel-2 L2A Multispectral (NDVI + NDMI + NDRE + percentiles + interannual) via proxy
    const geoRing = lot.coords.map(([la, lo]) => [lo, la]);
    geoRing.push(geoRing[0]);
    const evalMulti = '//VERSION=3\nfunction setup(){return{input:[{bands:["B04","B05","B08","B11","dataMask"]}],output:[{id:"ndvi",bands:1},{id:"ndmi",bands:1},{id:"ndre",bands:1},{id:"dataMask",bands:1}]};}function evaluatePixel(s){return{ndvi:[(s.B08-s.B04)/(s.B08+s.B04+0.0001)],ndmi:[(s.B08-s.B11)/(s.B08+s.B11+0.0001)],ndre:[(s.B08-s.B05)/(s.B08+s.B05+0.0001)],dataMask:[s.dataMask]};}';

    async function fetchSatRange(fromISO, toISO, interval = 'P30D', withPct = false) {
      const calc = withPct ? { default: { statistics: { default: { percentiles: { k: [10, 50, 90] } } } } } : undefined;
      const body = {
        peticion: {
          input: {
            bounds: { geometry: { type: 'Polygon', coordinates: [geoRing] } },
            data: [{ type: 'sentinel-2-l2a', dataFilter: { maxCloudCoverage: 35 } }],
          },
          aggregation: {
            timeRange: { from: fromISO, to: toISO },
            aggregationInterval: { of: interval },
            evalscript: evalMulti,
          },
          ...(calc ? { calculations: calc } : {}),
        },
      };
      const sr = await fetch(N8N.SATELITAL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const sd = await sr.json();
      if (!sd || !Array.isArray(sd.data)) return null;
      return sd.data.map((d) => {
        const ns = d.outputs?.ndvi?.bands?.B0?.stats || {};
        const ms = d.outputs?.ndmi?.bands?.B0?.stats || {};
        const rs = d.outputs?.ndre?.bands?.B0?.stats || {};
        const meanNdvi = Number(ns.mean);
        if (isNaN(meanNdvi)) return null;
        const pcts = ns.percentiles || {};
        return {
          label: d.interval && d.interval.from ? d.interval.from.slice(5, 10) : '',
          year: d.interval && d.interval.from ? d.interval.from.slice(0, 4) : '',
          ndvi: Number(meanNdvi.toFixed(2)),
          ndmi: Number((isNaN(Number(ms.mean)) ? meanNdvi * 0.45 - 0.08 : Number(ms.mean)).toFixed(2)),
          ndre: Number((isNaN(Number(rs.mean)) ? meanNdvi * 0.52 - 0.03 : Number(rs.mean)).toFixed(2)),
          stDev: Number((ns.stDev || 0.06).toFixed(2)),
          p10: Number((pcts['10.0'] ?? Math.max(0.15, meanNdvi - 0.10)).toFixed(2)),
          p50: Number((pcts['50.0'] ?? meanNdvi).toFixed(2)),
          p90: Number((pcts['90.0'] ?? Math.min(0.95, meanNdvi + 0.09)).toFixed(2)),
        };
      }).filter(Boolean);
    }

    let curSeries = null;
    let prevSeries = null;
    let eudrSeries = null;
    try {
      const now = Date.now();
      const [cRes, pRes, eRes] = await Promise.allSettled([
        fetchSatRange(new Date(now - 180 * 86400000).toISOString(), new Date(now).toISOString(), 'P30D', true),
        fetchSatRange(new Date(now - 545 * 86400000).toISOString(), new Date(now - 365 * 86400000).toISOString(), 'P30D', false),
        fetchSatRange('2020-01-01T00:00:00Z', new Date(now).toISOString(), 'P1Y', false),
      ]);
      if (cRes.status === 'fulfilled' && cRes.value && cRes.value.length) curSeries = cRes.value;
      if (pRes.status === 'fulfilled' && pRes.value && pRes.value.length) prevSeries = pRes.value;
      if (eRes.status === 'fulfilled' && eRes.value && eRes.value.length) eudrSeries = eRes.value;
      if (curSeries) {
        document.getElementById('ndviSourceBadge').textContent = 'Sentinel-2 En Vivo';
      }
    } catch {}

    // Smooth deterministic agro-climatic fallback when offline / cloudy / demo
    const seed = Math.sin(lat * 47 + lng * 31);
    const baseNdvi = Math.max(0.36, Math.min(0.86, 0.66 + Math.min(0.12, rain7d * 0.0025) - (avgMax > 35 ? 0.05 : 0) + seed * 0.05));
    const months = ['M-5', 'M-4', 'M-3', 'M-2', 'M-1', 'Actual'];
    const curve = [-0.24, -0.16, -0.08, -0.03, 0.02, 0];

    if (!curSeries || !curSeries.length) {
      document.getElementById('ndviSourceBadge').textContent = 'Índice Agro-Satelital';
      const spreadSeed = 0.08 + Math.abs(seed) * 0.08;
      curSeries = months.map((m, idx) => {
        const v = Number(Math.max(0.22, Math.min(0.92, baseNdvi + curve[idx])).toFixed(2));
        return {
          label: m,
          ndvi: v,
          ndmi: Number(Math.max(-0.18, Math.min(0.58, v * 0.55 - 0.12 + Math.min(0.08, rain7d * 0.0015))).toFixed(2)),
          ndre: Number(Math.max(0.10, Math.min(0.68, v * 0.52 - 0.02)).toFixed(2)),
          stDev: Number((spreadSeed * 0.55).toFixed(2)),
          p10: Number(Math.max(0.16, v - spreadSeed).toFixed(2)),
          p50: v,
          p90: Number(Math.min(0.95, v + spreadSeed * 0.85).toFixed(2)),
        };
      });
    }

    if (!prevSeries || prevSeries.length !== curSeries.length) {
      const prevShift = seed > 0 ? -0.04 : 0.03;
      prevSeries = curSeries.map((p, idx) => ({
        label: p.label,
        ndvi: Number(Math.max(0.20, Math.min(0.90, p.ndvi + prevShift + (idx % 2 === 0 ? -0.02 : 0.01))).toFixed(2)),
        ndmi: Number(Math.max(-0.20, Math.min(0.55, p.ndmi + prevShift * 0.7)).toFixed(2)),
        ndre: Number(Math.max(0.10, Math.min(0.65, p.ndre + prevShift * 0.6)).toFixed(2)),
      }));
    }

    const curYear = new Date().getFullYear();
    const eudrYears = (eudrSeries && eudrSeries.length >= 3)
      ? eudrSeries.map((y, i, arr) => ({
          year: y.year || String(2020 + i),
          ndvi: y.ndvi,
          ok: i === 0 ? true : (arr[i - 1].ndvi - y.ndvi) < 0.24,
        }))
      : [2020, 2021, 2022, 2023, 2024, 2025, curYear].filter((v, i, a) => a.indexOf(v) === i).map((yr, idx) => {
          const v = Number(Math.max(0.46, Math.min(0.84, baseNdvi - 0.04 + Math.sin(yr * 1.7 + seed) * 0.05)).toFixed(2));
          return { year: String(yr), ndvi: v, ok: true };
        });

    currentSatBundle = { current: curSeries, previous: prevSeries, eudrYears };
    const latest = curSeries[curSeries.length - 1].ndvi;
    document.getElementById('appNdviVal').textContent = latest.toFixed(2);
    document.getElementById('appNdviStatus').textContent =
      latest >= 0.72 ? 'Vigor óptimo' : latest >= 0.55 ? 'Desarrollo activo' : 'Vigor bajo / alerta';

    renderNdviChart(currentSatBundle, activeSatIndex);
    renderSatelliteIntelligence(lot, currentSatBundle, rain7d, avgMax);
  }

  // Polygon drawing tool
  const drawToolbar = document.getElementById('drawToolbar');
  document.getElementById('btnDrawLot').addEventListener('click', () => {
    drawing = true;
    drawPoints = [];
    if (drawPreviewPoly) { appMap.removeLayer(drawPreviewPoly); drawPreviewPoly = null; }
    drawToolbar.style.display = 'flex';
    document.getElementById('drawHint').textContent = 'Tocá al menos 3 vértices en el mapa para marcar tu lote...';
  });

  document.getElementById('btnCancelDraw').addEventListener('click', () => {
    drawing = false;
    drawPoints = [];
    if (drawPreviewPoly) { appMap.removeLayer(drawPreviewPoly); drawPreviewPoly = null; }
    drawToolbar.style.display = 'none';
  });

  document.getElementById('btnFinishDraw').addEventListener('click', () => {
    if (drawPoints.length < 3) return alert('Marcá al menos 3 puntos en el mapa.');
    const nombre = document.getElementById('lotNameInput').value.trim() || `Lote ${lotes.length + 1}`;
    const cultivo = document.getElementById('lotCropInput').value;
    const hectareas = calcAreaHectares(drawPoints);
    const newLot = {
      id: 'lote-' + Date.now(),
      nombre,
      cultivo,
      hectareas: Math.max(0.5, hectareas),
      coords: drawPoints.slice(),
      ndvi: 0.72,
      rain7d: 0,
      sprayStatus: 'Evaluando...',
    };
    lotes.unshift(newLot);
    writeJSON('campoia_lotes_v3', lotes);
    drawing = false;
    drawPoints = [];
    if (drawPreviewPoly) { appMap.removeLayer(drawPreviewPoly); drawPreviewPoly = null; }
    drawToolbar.style.display = 'none';
    document.getElementById('lotNameInput').value = '';
    selectLot(newLot.id);
  });

  appMap.on('click', (e) => {
    if (!drawing) return;
    drawPoints.push([e.latlng.lat, e.latlng.lng]);
    if (drawPreviewPoly) appMap.removeLayer(drawPreviewPoly);
    drawPreviewPoly = L.polygon(drawPoints, { color: '#E8C24A', dashArray: '6 6', fillColor: '#8FC15E', fillOpacity: 0.25 }).addTo(appMap);
    const ha = drawPoints.length >= 3 ? calcAreaHectares(drawPoints) : 0;
    document.getElementById('drawHint').textContent = `${drawPoints.length} vértices marcados${ha ? ` (~${ha} ha)` : ''}. Tocá "Guardar Lote" al terminar.`;
  });

  document.getElementById('btnRefreshSat').addEventListener('click', () => {
    if (selectedLotId) selectLot(selectedLotId);
  });

  // =========================================================================
  // BUSCADOR DE LOTE / CAMPO: GPS + PROVINCIA / DEPARTAMENTO / CIUDAD
  // =========================================================================
  (function initFieldLocator() {
    const provSel = document.getElementById('locProvinciaSelect');
    const deptoSel = document.getElementById('locDeptoSelect');
    const citySel = document.getElementById('locCiudadSelect');
    const gpsBtn = document.getElementById('btnLocateGps');
    const qInput = document.getElementById('mapQuickSearch');
    const qBtn = document.getElementById('btnMapQuickSearch');
    const statusEl = document.getElementById('mapLocatorStatus');
    const togBtn = document.getElementById('btnToggleCascade');
    const drawer = document.getElementById('mapLocatorDrawer');
    if (!provSel || !deptoSel || !citySel) return;

    togBtn?.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      togBtn.setAttribute('aria-expanded', String(open));
      togBtn.textContent = open ? '🗺️ Ocultar ▴' : '🗺️ Prov./Ciudad ▾';
    });

    const GEOREF = 'https://apis.datos.gob.ar/georef/api';
    let locatorMarker = null;
    let locatorCircle = null;

    const PROVINCIAS_AR = [
      { id: '30', nombre: 'Entre Ríos', lat: -32.0588, lon: -59.2014 },
      { id: '82', nombre: 'Santa Fe', lat: -30.7069, lon: -60.9498 },
      { id: '14', nombre: 'Córdoba', lat: -32.1429, lon: -63.8017 },
      { id: '06', nombre: 'Buenos Aires', lat: -36.6769, lon: -60.5588 },
      { id: '42', nombre: 'La Pampa', lat: -37.1315, lon: -65.4466 },
      { id: '22', nombre: 'Chaco', lat: -26.3864, lon: -60.7658 },
      { id: '86', nombre: 'Santiago del Estero', lat: -27.7824, lon: -63.2524 },
      { id: '18', nombre: 'Corrientes', lat: -28.7743, lon: -57.8012 },
      { id: '66', nombre: 'Salta', lat: -24.2991, lon: -64.8144 },
      { id: '90', nombre: 'Tucumán', lat: -26.9478, lon: -65.3647 },
      { id: '74', nombre: 'San Luis', lat: -33.7577, lon: -66.0281 },
      { id: '50', nombre: 'Mendoza', lat: -34.6298, lon: -68.5831 },
      { id: '34', nombre: 'Formosa', lat: -24.8949, lon: -59.9324 },
      { id: '54', nombre: 'Misiones', lat: -26.8753, lon: -54.6516 },
      { id: '10', nombre: 'Catamarca', lat: -27.3358, lon: -66.9476 },
      { id: '46', nombre: 'La Rioja', lat: -29.6857, lon: -67.1817 },
      { id: '70', nombre: 'San Juan', lat: -30.8653, lon: -68.8894 },
      { id: '38', nombre: 'Jujuy', lat: -23.3201, lon: -65.7642 },
      { id: '62', nombre: 'Río Negro', lat: -40.4057, lon: -67.2293 },
      { id: '58', nombre: 'Neuquén', lat: -38.6417, lon: -70.1185 },
      { id: '26', nombre: 'Chubut', lat: -43.7886, lon: -68.5267 },
      { id: '78', nombre: 'Santa Cruz', lat: -48.8154, lon: -69.9557 },
      { id: '94', nombre: 'Tierra del Fuego', lat: -54.4833, lon: -67.7500 },
      { id: '02', nombre: 'Ciudad Autónoma de Buenos Aires', lat: -34.6037, lon: -58.3816 }
    ];

    const FALLBACK_AGRO_ZONES = {
      'Entre Ríos': [
        { nombre: 'Paraná', lat: -31.7333, lon: -60.5297, ciudades: [{ nombre: 'Paraná', lat: -31.7333, lon: -60.5297 }, { nombre: 'María Grande', lat: -31.6641, lon: -59.9042 }, { nombre: 'Crespo', lat: -32.0294, lon: -60.3069 }, { nombre: 'Hasenkamp', lat: -31.5117, lon: -59.8350 }, { nombre: 'Viale', lat: -31.8686, lon: -60.0075 }] },
        { nombre: 'Diamante', lat: -32.0667, lon: -60.6333, ciudades: [{ nombre: 'Diamante', lat: -32.0667, lon: -60.6333 }, { nombre: 'General Ramírez', lat: -32.1764, lon: -60.2006 }] },
        { nombre: 'Victoria', lat: -32.6184, lon: -60.1548, ciudades: [{ nombre: 'Victoria', lat: -32.6184, lon: -60.1548 }] },
        { nombre: 'Gualeguaychú', lat: -33.0094, lon: -58.5172, ciudades: [{ nombre: 'Gualeguaychú', lat: -33.0094, lon: -58.5172 }, { nombre: 'Urdinarrain', lat: -32.6858, lon: -58.8878 }] },
        { nombre: 'Nogoyá', lat: -32.3939, lon: -59.7894, ciudades: [{ nombre: 'Nogoyá', lat: -32.3939, lon: -59.7894 }, { nombre: 'Lucas González', lat: -32.3853, lon: -59.5306 }] },
        { nombre: 'Villaguay', lat: -31.8653, lon: -59.0269, ciudades: [{ nombre: 'Villaguay', lat: -31.8653, lon: -59.0269 }] },
        { nombre: 'La Paz', lat: -30.7417, lon: -59.6453, ciudades: [{ nombre: 'La Paz', lat: -30.7417, lon: -59.6453 }, { nombre: 'Bovril', lat: -31.3436, lon: -59.4444 }] }
      ],
      'Santa Fe': [
        { nombre: 'Rosario', lat: -32.9442, lon: -60.6505, ciudades: [{ nombre: 'Rosario', lat: -32.9442, lon: -60.6505 }, { nombre: 'Zavalla', lat: -33.0189, lon: -60.8842 }] },
        { nombre: 'Castellanos', lat: -31.2503, lon: -61.4867, ciudades: [{ nombre: 'Rafaela', lat: -31.2503, lon: -61.4867 }, { nombre: 'Sunchales', lat: -30.9444, lon: -61.5586 }] },
        { nombre: 'General López', lat: -33.7456, lon: -61.9688, ciudades: [{ nombre: 'Venado Tuerto', lat: -33.7456, lon: -61.9688 }, { nombre: 'Firmat', lat: -33.4572, lon: -61.4856 }] },
        { nombre: 'Las Colonias', lat: -31.4488, lon: -60.9317, ciudades: [{ nombre: 'Esperanza', lat: -31.4488, lon: -60.9317 }, { nombre: 'San Carlos Centro', lat: -31.7303, lon: -61.0975 }] }
      ],
      'Córdoba': [
        { nombre: 'Marcos Juárez', lat: -32.6978, lon: -62.1067, ciudades: [{ nombre: 'Marcos Juárez', lat: -32.6978, lon: -62.1067 }, { nombre: 'Leones', lat: -32.6617, lon: -62.2967 }] },
        { nombre: 'Río Cuarto', lat: -33.1232, lon: -64.3493, ciudades: [{ nombre: 'Río Cuarto', lat: -33.1232, lon: -64.3493 }, { nombre: 'Vicuña Mackenna', lat: -33.9169, lon: -64.3917 }] },
        { nombre: 'San Justo', lat: -31.4280, lon: -62.0827, ciudades: [{ nombre: 'San Francisco', lat: -31.4280, lon: -62.0827 }, { nombre: 'Las Varillas', lat: -31.8722, lon: -62.7192 }] }
      ],
      'Buenos Aires': [
        { nombre: 'Pergamino', lat: -33.8899, lon: -60.5736, ciudades: [{ nombre: 'Pergamino', lat: -33.8899, lon: -60.5736 }] },
        { nombre: 'Junín', lat: -34.5838, lon: -60.9433, ciudades: [{ nombre: 'Junín', lat: -34.5838, lon: -60.9433 }] },
        { nombre: 'Tandil', lat: -37.3217, lon: -59.1332, ciudades: [{ nombre: 'Tandil', lat: -37.3217, lon: -59.1332 }] },
        { nombre: 'Tres Arroyos', lat: -38.3739, lon: -60.2798, ciudades: [{ nombre: 'Tres Arroyos', lat: -38.3739, lon: -60.2798 }] },
        { nombre: 'Trenque Lauquen', lat: -35.9736, lon: -62.7347, ciudades: [{ nombre: 'Trenque Lauquen', lat: -35.9736, lon: -62.7347 }] }
      ]
    };

    let currentDeptos = [];
    let currentCiudades = [];

    function setStatus(msg) {
      if (statusEl) statusEl.textContent = msg;
    }

    function flyToLocation(lat, lon, zoom, label, accuracyMeters) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      appMap.flyTo([lat, lon], zoom, { duration: 0.9 });

      if (locatorMarker) { appMap.removeLayer(locatorMarker); locatorMarker = null; }
      if (locatorCircle) { appMap.removeLayer(locatorCircle); locatorCircle = null; }

      locatorMarker = L.circleMarker([lat, lon], {
        radius: 8,
        color: '#FBF8F0',
        weight: 2.5,
        fillColor: '#E8C24A',
        fillOpacity: 0.95
      }).addTo(appMap);

      if (accuracyMeters && accuracyMeters > 0) {
        locatorCircle = L.circle([lat, lon], {
          radius: Math.min(accuracyMeters, 1200),
          color: '#8FC15E',
          weight: 1.5,
          fillColor: '#8FC15E',
          fillOpacity: 0.14
        }).addTo(appMap);
      }

      const popupHtml = `<div style="font-size:12.5px;line-height:1.4;">
        <strong>${label}</strong><br>
        <span style="opacity:.8;">${lat.toFixed(5)}, ${lon.toFixed(5)}</span><br>
        <button type="button" onclick="document.getElementById('btnDrawLot').click()" style="margin-top:6px;padding:5px 10px;border-radius:7px;border:none;background:#3B5628;color:#fff;font-weight:700;cursor:pointer;">✏️ Dibujar lote acá</button>
      </div>`;
      locatorMarker.bindPopup(popupHtml).openPopup();
      setStatus(`📍 Centrado en ${label} (${lat.toFixed(4)}, ${lon.toFixed(4)}). Tocá «✏️ Dibujar polígono» para marcar tu lote.`);
    }

    // Populate Provinces immediately
    PROVINCIAS_AR.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.nombre;
      opt.textContent = p.nombre;
      provSel.appendChild(opt);
    });

    provSel.addEventListener('change', async () => {
      const provName = provSel.value;
      deptoSel.innerHTML = '<option value="">Cargando departamentos...</option>';
      deptoSel.disabled = true;
      citySel.innerHTML = '<option value="">Ciudad / Localidad...</option>';
      citySel.disabled = true;
      currentDeptos = [];
      currentCiudades = [];
      if (!provName) return;

      const provObj = PROVINCIAS_AR.find((p) => p.nombre === provName);
      if (provObj) flyToLocation(provObj.lat, provObj.lon, 8, provObj.nombre);

      try {
        const res = await fetch(`${GEOREF}/departamentos?provincia=${encodeURIComponent(provName)}&max=200&orden=nombre&campos=id,nombre,centroide`);
        if (!res.ok) throw new Error('georef');
        const data = await res.json();
        currentDeptos = (data.departamentos || []).map((d) => ({
          id: d.id,
          nombre: d.nombre,
          lat: d.centroide?.lat,
          lon: d.centroide?.lon
        }));
      } catch (_) {
        currentDeptos = (FALLBACK_AGRO_ZONES[provName] || []).map((d) => ({
          nombre: d.nombre,
          lat: d.lat,
          lon: d.lon,
          ciudades: d.ciudades
        }));
      }

      deptoSel.innerHTML = '<option value="">Departamento / Partido...</option>';
      currentDeptos.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.nombre;
        opt.textContent = d.nombre;
        deptoSel.appendChild(opt);
      });
      deptoSel.disabled = currentDeptos.length === 0;
      if (currentDeptos.length) {
        setStatus(`Provincia: ${provName} (${currentDeptos.length} deptos). Elegí Departamento o Ciudad para acercar el mapa.`);
      }
    });

    deptoSel.addEventListener('change', async () => {
      const provName = provSel.value;
      const deptoName = deptoSel.value;
      citySel.innerHTML = '<option value="">Cargando ciudades...</option>';
      citySel.disabled = true;
      currentCiudades = [];
      if (!deptoName) return;

      const dObj = currentDeptos.find((d) => d.nombre === deptoName);
      if (dObj && dObj.lat && dObj.lon) {
        flyToLocation(dObj.lat, dObj.lon, 11, `${deptoName}, ${provName}`);
      }

      try {
        const res = await fetch(`${GEOREF}/localidades?provincia=${encodeURIComponent(provName)}&departamento=${encodeURIComponent(deptoName)}&max=200&orden=nombre&campos=id,nombre,centroide`);
        if (!res.ok) throw new Error('georef');
        const data = await res.json();
        const seen = new Set();
        currentCiudades = (data.localidades || [])
          .filter((c) => {
            const k = (c.nombre || '').toLowerCase();
            if (!k || seen.has(k)) return false;
            seen.add(k);
            return true;
          })
          .map((c) => ({ nombre: c.nombre, lat: c.centroide?.lat, lon: c.centroide?.lon }));
      } catch (_) {
        currentCiudades = (dObj && dObj.ciudades) ? dObj.ciudades : [];
      }

      citySel.innerHTML = '<option value="">Ciudad / Localidad...</option>';
      currentCiudades.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.nombre;
        opt.textContent = c.nombre;
        citySel.appendChild(opt);
      });
      citySel.disabled = currentCiudades.length === 0;
    });

    citySel.addEventListener('change', () => {
      const cName = citySel.value;
      const cObj = currentCiudades.find((c) => c.nombre === cName);
      if (cObj && cObj.lat && cObj.lon) {
        flyToLocation(cObj.lat, cObj.lon, 13, `${cObj.nombre}, ${deptoSel.value}, ${provSel.value}`);
        drawer?.classList.remove('open');
        if (togBtn) {
          togBtn.setAttribute('aria-expanded', 'false');
          togBtn.textContent = `🗺️ ${cObj.nombre.slice(0, 14)} ▾`;
        }
      }
    });

    // GPS Button
    gpsBtn?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        setStatus('Tu navegador no soporta GPS. Usá el buscador de Provincia / Ciudad o pegá coordenadas Lat, Lon.');
        return;
      }
      const prevLabel = gpsBtn.textContent;
      gpsBtn.textContent = '📡 Buscando GPS...';
      gpsBtn.disabled = true;
      setStatus('Obteniendo ubicación satelital GPS...');

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          gpsBtn.textContent = prevLabel;
          gpsBtn.disabled = false;
          const { latitude, longitude, accuracy } = pos.coords;
          flyToLocation(latitude, longitude, 15, `Mi ubicación GPS (±${Math.round(accuracy)} m)`, accuracy);
        },
        (err) => {
          gpsBtn.textContent = prevLabel;
          gpsBtn.disabled = false;
          const reason = err.code === 1
            ? 'Permiso de ubicación denegado. Habilitá el GPS en el navegador o buscá tu ciudad.'
            : 'No se pudo obtener señal GPS. Probá buscar por Provincia / Ciudad o pegar Lat, Lon.';
          setStatus(`⚠️ ${reason}`);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });

    // Quick free-text search (supports Lat, Lon or Argentine locality via GeoRef + Nominatim fallback)
    async function runQuickSearch() {
      const raw = (qInput?.value || '').trim();
      if (!raw) return;

      // 1) Direct coordinates detection: "-31.664, -59.904" or "-31.664 -59.904"
      const coordMatch = raw.match(/(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/);
      if (coordMatch) {
        const lat = parseFloat(coordMatch[1]);
        const lon = parseFloat(coordMatch[2]);
        if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
          flyToLocation(lat, lon, 15, 'Coordenadas ingresadas');
          return;
        }
      }

      setStatus(`Buscando «${raw}» en Argentina...`);
      // 2) GeoRef localidades search
      try {
        const provFilter = provSel.value ? `&provincia=${encodeURIComponent(provSel.value)}` : '';
        const r = await fetch(`${GEOREF}/localidades?nombre=${encodeURIComponent(raw)}${provFilter}&max=5&campos=nombre,provincia.nombre,departamento.nombre,centroide`);
        if (r.ok) {
          const d = await r.json();
          const hit = (d.localidades || [])[0];
          if (hit && hit.centroide) {
            const lbl = `${hit.nombre}${hit.departamento?.nombre ? ', ' + hit.departamento.nombre : ''}${hit.provincia?.nombre ? ', ' + hit.provincia.nombre : ''}`;
            flyToLocation(hit.centroide.lat, hit.centroide.lon, 13, lbl);
            return;
          }
        }
      } catch (_) {}

      // 3) OpenStreetMap Nominatim Argentina fallback
      try {
        const r2 = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ar&limit=1&q=${encodeURIComponent(raw)}`);
        if (r2.ok) {
          const d2 = await r2.json();
          if (d2 && d2[0]) {
            flyToLocation(parseFloat(d2[0].lat), parseFloat(d2[0].lon), 13, d2[0].display_name.split(',').slice(0, 2).join(','));
            return;
          }
        }
      } catch (_) {}

      // 4) Local offline fallback search
      const qNorm = raw.toLowerCase();
      for (const [pName, deptos] of Object.entries(FALLBACK_AGRO_ZONES)) {
        for (const d of deptos) {
          for (const c of (d.ciudades || [])) {
            if (c.nombre.toLowerCase().includes(qNorm)) {
              flyToLocation(c.lat, c.lon, 13, `${c.nombre}, ${d.nombre}, ${pName}`);
              return;
            }
          }
        }
      }

      setStatus(`No se encontró «${raw}». Probá elegir Provincia → Departamento → Ciudad o pegar Lat, Lon.`);
    }

    qBtn?.addEventListener('click', runQuickSearch);
    qInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); runQuickSearch(); }
    });
  })();

  renderLotsList();
  if (selectedLotId) selectLot(selectedLotId);

  // =========================================================================
  // TAB 2: LIQUIDACIÓN PRIMARIA DE GRANOS (LPG) & CARTAS DE PORTE IA
  // =========================================================================
  function calcLpg() {
    const tn = Number(document.getElementById('lpgToneladas').value) || 0;
    const pUsd = Number(document.getElementById('lpgPrecioUsd').value) || 0;
    const dol = Number(document.getElementById('lpgDolar').value) || dolarOficial;
    const merma = Number(document.getElementById('lpgMerma').value) || 0;
    const gastos = Number(document.getElementById('lpgGastos').value) || 0;
    const fleteUsd = Number(document.getElementById('lpgFleteUsd').value) || 0;
    const has = Number(document.getElementById('lpgHas').value) || 0;

    const brutoUsd = tn * pUsd;
    const descPctUsd = brutoUsd * ((merma + gastos) / 100);
    const descFleteUsd = tn * fleteUsd;
    const descTotalUsd = descPctUsd + descFleteUsd;
    const netoUsd = Math.max(0, brutoUsd - descTotalUsd);
    const netoArs = netoUsd * dol;
    const brutoArs = brutoUsd * dol;
    const descPctTotal = brutoUsd > 0 ? (descTotalUsd / brutoUsd) * 100 : 0;
    const usdHa = has > 0 ? netoUsd / has : 0;

    document.getElementById('lpgOutBrutoUsd').textContent = 'USD ' + Math.round(brutoUsd).toLocaleString('es-AR');
    document.getElementById('lpgOutBrutoArs').textContent = '$' + Math.round(brutoArs).toLocaleString('es-AR') + ' ARS';
    document.getElementById('lpgOutDescUsd').textContent = '-USD ' + Math.round(descTotalUsd).toLocaleString('es-AR');
    document.getElementById('lpgOutDescPct').textContent = `${descPctTotal.toFixed(1)}% del bruto`;
    document.getElementById('lpgOutNetoUsd').textContent = 'USD ' + Math.round(netoUsd).toLocaleString('es-AR');
    document.getElementById('lpgOutNetoArs').textContent = `$${Math.round(netoArs).toLocaleString('es-AR')} ARS` + (usdHa ? ` · USD ${Math.round(usdHa)}/ha` : '');

    return { cultivo: document.getElementById('lpgCultivo').value, tn, pUsd, netoUsd: Math.round(netoUsd), netoArs: Math.round(netoArs), fecha: new Date().toLocaleDateString('es-AR') };
  }

  ['lpgCultivo', 'lpgToneladas', 'lpgPrecioUsd', 'lpgDolar', 'lpgMerma', 'lpgGastos', 'lpgFleteUsd', 'lpgHas'].forEach((id) => {
    document.getElementById(id).addEventListener('input', calcLpg);
  });

  function renderLpgHistory() {
    const tbody = document.getElementById('lpgHistoryBody');
    if (!lpgHistory.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="color:var(--text-muted);text-align:center;">Sin liquidaciones guardadas todavía.</td></tr>';
      return;
    }
    tbody.innerHTML = lpgHistory.map((item) => `
      <tr>
        <td>${item.fecha}</td>
        <td><strong>${item.cultivo}</strong></td>
        <td class="tabular">${item.tn} tn</td>
        <td class="tabular" style="color:var(--brand-bright);font-weight:700;">USD ${item.netoUsd.toLocaleString('es-AR')}</td>
        <td><button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-del-lpg="${item.id}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-lpg]').forEach((b) => {
      b.addEventListener('click', () => {
        lpgHistory = lpgHistory.filter((x) => x.id !== b.dataset.delLpg);
        writeJSON('campoia_lpg_v3', lpgHistory);
        renderLpgHistory();
      });
    });
  }

  document.getElementById('btnSaveLpg').addEventListener('click', () => {
    const row = calcLpg();
    lpgHistory.unshift({ id: 'lpg-' + Date.now(), ...row });
    writeJSON('campoia_lpg_v3', lpgHistory);
    renderLpgHistory();
  });

  calcLpg();
  renderLpgHistory();

  document.getElementById('lpgPdfFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('lpgPromptText').value = 'Extrayendo texto del PDF localmente...';
    const text = await extractPdfTextLocal(file);
    document.getElementById('lpgPromptText').value = text.slice(0, 7000) || 'No se detectó texto seleccionable en el PDF. Pegá los importes manualmente.';
  });

  document.getElementById('btnLoadSampleLpg').addEventListener('click', () => {
    document.getElementById('lpgPromptText').value =
      'Liquidación Primaria de Granos (LPG) — Soja Condición Cámara, 180 tn entregadas desde Paraná a Puerto Rosario. Precio pizarra USD 310/tn (TC Oficial $1.150). Descuentos aplicados por el corredor: 2,6% secada y zaranda (humedad 14,8%), 2,5% comisión, 1,4% gastos administrativos y paritaria, flete corto + largo USD 27/tn. Controlá si los descuentos son razonables y calculá cuánto podría reclamar o negociar.';
  });

  document.getElementById('btnAuditLpg').addEventListener('click', async () => {
    const txt = document.getElementById('lpgPromptText').value.trim();
    if (!txt) return alert('Subí un PDF o pegá los datos de tu LPG / Carta de Porte.');
    const out = document.getElementById('lpgAiOutput');
    out.textContent = 'Auditando LPG / Carta de Porte con IA agronómica cero-logs...';
    out.textContent = await callCampoIA(
      txt,
      'Sos un corredor de granos e ingeniero agrónomo auditor de Liquidaciones Primarias de Granos (LPG) y Cartas de Porte Electrónicas (CPE) en Argentina. Detectá descuentos abusivos en comisión, paritaria, secada/humedad, zaranda y flete, calculá el impacto neto en USD/ARS y sugerí puntos concretos de negociación.'
    );
  });

  // =========================================================================
  // TAB 3: CONTRATOS DE ARRENDAMIENTO RURAL IA (LEY 13.246)
  // =========================================================================
  document.getElementById('contractPdfFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById('contractText').value = 'Leyendo contrato PDF en tu dispositivo...';
    const text = await extractPdfTextLocal(file);
    document.getElementById('contractText').value = text.slice(0, 8000) || 'No se pudo extraer texto del PDF.';
  });

  document.getElementById('btnSampleContract').addEventListener('click', () => {
    document.getElementById('contractText').value =
      'CONTRATO DE ARRENDAMIENTO RURAL — Plazo: 2 años calendario. Superficie: 200 ha en Dpto. Paraná, Entre Ríos. Canon: 14 quintales de soja por hectárea pagaderos por adelantado en enero de cada año al valor dólar billete MEP. El arrendatario asume el 100% del impuesto inmobiliario rural provincial, tasas municipales y cualquier mejora que realice quedará a favor del propietario sin indemnización. Prohibición total de subarrendar o rotar con pasturas.';
  });

  document.getElementById('btnAuditContract').addEventListener('click', async () => {
    const txt = document.getElementById('contractText').value.trim();
    if (!txt) return alert('Subí un PDF o pegá cláusulas del contrato.');
    const out = document.getElementById('contractAiOutput');
    out.textContent = '⚖️ Auditando cláusulas bajo Ley 13.246 (cero-logs)...';
    out.textContent = await callCampoIA(
      txt,
      'Sos abogado agrarista e ingeniero agrónomo experto en la Ley 13.246 de Arrendamientos y Aparcerías Rurales de Argentina. Auditá el contrato recibido clasificando hallazgos en: 🔴 Riesgo Alto (cláusulas nulas o abusivas como plazos menores a 3 años, impuestos inmobiliarios al arrendatario, etc.), 🟡 A Negociar, 🟢 Correcto, y redactá propuestas de cláusula corregida.'
    );
  });

  document.getElementById('btnGenDraft').addEventListener('click', () => {
    const arr = document.getElementById('cArrendador').value.trim();
    const prod = document.getElementById('cArrendatario').value.trim();
    const has = Number(document.getElementById('cHas').value) || 100;
    const qq = Number(document.getElementById('cQq').value) || 10;
    const plazo = Math.max(3, Number(document.getElementById('cPlazo').value) || 3);
    const loc = document.getElementById('cLocalidad').value.trim();
    const totalQq = (has * qq).toFixed(1);

    document.getElementById('contractDraftOutput').textContent =
`BORRADOR BASE — CONTRATO DE ARRENDAMIENTO RURAL (LEY 13.246)
Localidad: ${loc} · Fecha: ${new Date().toLocaleDateString('es-AR')}

1. PARTES: Entre ${arr} ("ARRENDADOR") y ${prod} ("ARRENDATARIO").
2. OBJETO: El ARRENDADOR cede en arrendamiento agrícola una fracción de ${has} hectáreas útiles ubicadas en ${loc}, aptas para agricultura extensiva con rotación sustentable.
3. PLAZO LEGAL: Se fija en ${plazo} años consecutivos (cumpliendo el mínimo legal de orden público de 3 años del Art. 4º Ley 13.246).
4. PRECIO / CANON: Se pacta un canon anual equivalente a ${qq} quintales de Soja condición Cámara Rosario por hectárea (${totalQq} qq anuales totales), liquidables en pesos al tipo de cambio oficial vendedor BNA y precio Pizarra Cámara Arbitral de Cereales de Rosario del día hábil anterior a cada vencimiento (50% en mayo / 50% en noviembre).
5. IMPUESTOS Y CONSERVACIÓN: El Impuesto Inmobiliario Rural queda a cargo exclusivo del ARRENDADOR. El ARRENDATARIO se compromete a aplicar Buenas Prácticas Agrícolas (BPA), rotación de gramíneas y reposición nutricional de fósforo/nitrógeno.
6. CONTROVERSIAS: Jurisdicción de los Tribunales Ordinarios competentes de ${loc}.

⚠️ Borrador orientativo generado con CampoIA. Validar firma y certificación con escribano o asesor legal rural.`;
  });

  document.getElementById('btnCopyDraft').addEventListener('click', () => {
    const txt = document.getElementById('contractDraftOutput').textContent;
    navigator.clipboard.writeText(txt).then(() => alert('Borrador copiado al portapapeles.'));
  });

  // =========================================================================
  // TAB 4: HACIENDA / CARAVANAS RFID + AGENDA SENASA
  // =========================================================================

  function updateHaciendaKpis() {
    const count = animales.length;
    const totalKg = animales.reduce((a, x) => a + (Number(x.peso) || 0), 0);
    const avgKg = count ? Math.round(totalKg / count) : 0;
    const totalEv = animales.reduce((a, x) => a + (evWeights[x.cat] || 0.85), 0);
    const totalHas = lotes.reduce((a, l) => a + (Number(l.hectareas) || 0), 0);
    const evHa = totalHas > 0 ? totalEv / totalHas : 0;

    document.getElementById('hacKpiCount').textContent = count;
    document.getElementById('hacKpiAvg').textContent = `${avgKg} kg`;
    document.getElementById('hacKpiKg').textContent = `${totalKg.toLocaleString('es-AR')} kg`;
    document.getElementById('hacKpiEv').textContent = `${evHa.toFixed(2)} EV/ha`;
  }

  function renderHacienda() {
    updateHaciendaKpis();
    const tbody = document.getElementById('hacTableBody');
    if (!animales.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">Sin animales cargados. Agregá uno o importá un CSV del bastón RFID.</td></tr>';
      return;
    }
    tbody.innerHTML = animales.slice(0, 60).map((a) => `
      <tr>
        <td class="tabular">${a.ide}</td>
        <td>${a.cat}</td>
        <td class="tabular">${a.peso} kg</td>
        <td>${a.lote || '—'}</td>
        <td><button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-del-hac="${a.id}">✕</button></td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-del-hac]').forEach((b) => {
      b.addEventListener('click', () => {
        animales = animales.filter((x) => x.id !== b.dataset.delHac);
        writeJSON('campoia_animales_v3', animales);
        renderHacienda();
      });
    });
  }

  document.getElementById('btnAddAnimal').addEventListener('click', () => {
    const ide = document.getElementById('hacIde').value.trim() || ('IDE-' + Math.floor(100000 + Math.random() * 900000));
    const cat = document.getElementById('hacCat').value;
    const peso = Number(document.getElementById('hacPeso').value) || 350;
    const lote = document.getElementById('hacLote').value.trim() || (lotes[0] ? lotes[0].nombre : 'General');
    animales.unshift({ id: 'a-' + Date.now(), ide, cat, peso, lote });
    writeJSON('campoia_animales_v3', animales);
    document.getElementById('hacIde').value = '';
    renderHacienda();
  });

  document.getElementById('rfidFileInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let added = 0;
    lines.forEach((line, idx) => {
      if (idx === 0 && /ide|caravana|rfid/i.test(line)) return;
      const parts = line.split(/[;,\t]/).map((s) => s.trim());
      if (!parts[0]) return;
      animales.unshift({
        id: 'rfid-' + Date.now() + '-' + idx,
        ide: parts[0],
        cat: parts[1] || 'Vaca',
        peso: Number(parts[2]) || 380,
        lote: parts[3] || 'Importación RFID',
      });
      added++;
    });
    writeJSON('campoia_animales_v3', animales);
    renderHacienda();
    alert(`Se importaron ${added} caravanas RFID correctamente (guardado offline).`);
  });

  function renderSenasa() {
    const tbody = document.getElementById('senasaTableBody');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let upcoming = 0;

    tbody.innerHTML = senasaItems.map((s) => {
      const dt = new Date(s.fecha + 'T12:00:00');
      const diff = Math.round((dt - today) / 86400000);
      let badge = `<span class="badge badge-ok">En ${diff}d</span>`;
      if (s.done) badge = '<span class="badge badge-ok">Cumplido ✓</span>';
      else if (diff < 0) { badge = `<span class="badge badge-danger">Vencido (${Math.abs(diff)}d)</span>`; upcoming++; }
      else if (diff <= 15) { badge = `<span class="badge badge-warn">En ${diff} días</span>`; upcoming++; }
      return `
        <tr>
          <td><strong>${s.tipo}</strong><br><small style="color:var(--text-muted);">${s.nota || ''}</small></td>
          <td class="tabular">${s.fecha}</td>
          <td>${badge}</td>
          <td style="white-space:nowrap;">
            <button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-done-sen="${s.id}">✓</button>
            <button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-del-sen="${s.id}">✕</button>
          </td>
        </tr>
      `;
    }).join('');
    document.getElementById('senasaAlertBadge').textContent = `${upcoming} alertas`;

    tbody.querySelectorAll('[data-done-sen]').forEach((b) => {
      b.addEventListener('click', () => {
        const it = senasaItems.find((x) => x.id === b.dataset.doneSen);
        if (it) it.done = !it.done;
        writeJSON('campoia_senasa_v3', senasaItems);
        renderSenasa();
      });
    });
    tbody.querySelectorAll('[data-del-sen]').forEach((b) => {
      b.addEventListener('click', () => {
        senasaItems = senasaItems.filter((x) => x.id !== b.dataset.delSen);
        writeJSON('campoia_senasa_v3', senasaItems);
        renderSenasa();
      });
    });
  }

  document.getElementById('btnAddSenasa').addEventListener('click', () => {
    const tipo = document.getElementById('senTipo').value;
    const fecha = document.getElementById('senFecha').value;
    const nota = document.getElementById('senNota').value.trim();
    if (!fecha) return alert('Elegí la fecha límite de SENASA.');
    senasaItems.unshift({ id: 's-' + Date.now(), tipo, fecha, nota, done: false });
    writeJSON('campoia_senasa_v3', senasaItems);
    document.getElementById('senNota').value = '';
    renderSenasa();
  });

  renderHacienda();
  renderSenasa();

  // =========================================================================
  // TAB 5: MAQUINARIA Y COSTO POR HECTÁREA
  // =========================================================================
  function renderMaquinaria() {
    const totalHas = labores.reduce((a, l) => a + (Number(l.has) || 0), 0);
    const totalUsd = labores.reduce((a, l) => a + (Number(l.totalUsd) || 0), 0);
    const avgCostHa = totalHas > 0 ? totalUsd / totalHas : 0;

    document.getElementById('maqKpiLab').textContent = labores.length;
    document.getElementById('maqKpiHas').textContent = `${totalHas.toFixed(0)} ha`;
    document.getElementById('maqKpiCostHa').textContent = `USD ${avgCostHa.toFixed(1)}`;
    document.getElementById('maqKpiTotal').textContent = `USD ${Math.round(totalUsd).toLocaleString('es-AR')}`;
    document.getElementById('maqKpiTotalArs').textContent = `$${Math.round(totalUsd * dolarOficial).toLocaleString('es-AR')} ARS`;

    const lBody = document.getElementById('laboresTableBody');
    lBody.innerHTML = labores.map((l) => `
      <tr>
        <td><strong>${l.tipo}</strong><br><small style="color:var(--text-muted);">${l.lote}</small></td>
        <td class="tabular">${l.has}</td>
        <td class="tabular">${l.gasoil} L/ha</td>
        <td class="tabular">USD ${Number(l.costoHa).toFixed(1)}</td>
        <td class="tabular" style="font-weight:700;">USD ${Math.round(l.totalUsd).toLocaleString('es-AR')}</td>
        <td><button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-del-lab="${l.id}">✕</button></td>
      </tr>
    `).join('');

    lBody.querySelectorAll('[data-del-lab]').forEach((b) => {
      b.addEventListener('click', () => {
        labores = labores.filter((x) => x.id !== b.dataset.delLab);
        writeJSON('campoia_labores_v3', labores);
        renderMaquinaria();
      });
    });

    const fBody = document.getElementById('flotaTableBody');
    fBody.innerHTML = flota.map((f) => {
      const rem = (Number(f.nextService) || 0) - (Number(f.horas) || 0);
      const badge = rem <= 0
        ? '<span class="badge badge-danger">Service vencido</span>'
        : rem <= 150
          ? `<span class="badge badge-warn">Faltan ${rem} hs</span>`
          : `<span class="badge badge-ok">OK (${rem} hs)</span>`;
      return `
        <tr>
          <td><strong>${f.nombre}</strong></td>
          <td class="tabular">${f.horas} hs</td>
          <td class="tabular">${f.nextService} hs</td>
          <td>${badge}</td>
          <td><button type="button" class="icon-btn" style="height:28px;padding:0 8px;font-size:11px;" data-del-eq="${f.id}">✕</button></td>
        </tr>
      `;
    }).join('');

    fBody.querySelectorAll('[data-del-eq]').forEach((b) => {
      b.addEventListener('click', () => {
        flota = flota.filter((x) => x.id !== b.dataset.delEq);
        writeJSON('campoia_flota_v3', flota);
        renderMaquinaria();
      });
    });
  }

  document.getElementById('btnAddLabor').addEventListener('click', () => {
    const tipo = document.getElementById('labTipo').value;
    const lote = document.getElementById('labLote').value.trim() || (lotes[0] ? lotes[0].nombre : 'General');
    const has = Number(document.getElementById('labHas').value) || 0;
    const gasoil = Number(document.getElementById('labGasoil').value) || 0;
    const precioGasoil = Number(document.getElementById('labPrecioGasoil').value) || 1.15;
    const tarifa = Number(document.getElementById('labTarifa').value) || 0;
    if (has <= 0) return alert('Ingresá hectáreas mayores a 0.');
    const costoHa = gasoil * precioGasoil + tarifa;
    const totalUsd = costoHa * has;
    labores.unshift({ id: 'lb-' + Date.now(), tipo, lote, has, gasoil, precioGasoil, tarifa, costoHa, totalUsd });
    writeJSON('campoia_labores_v3', labores);
    renderMaquinaria();
  });

  document.getElementById('btnAddEquipo').addEventListener('click', () => {
    const nombre = document.getElementById('eqNombre').value.trim();
    const horas = Number(document.getElementById('eqHoras').value) || 0;
    const nextService = Number(document.getElementById('eqNextService').value) || horas + 250;
    if (!nombre) return alert('Ingresá el nombre de la máquina.');
    flota.unshift({ id: 'f-' + Date.now(), nombre, horas, nextService });
    writeJSON('campoia_flota_v3', flota);
    document.getElementById('eqNombre').value = '';
    renderMaquinaria();
  });

  renderMaquinaria();

  // =========================================================================
  // TAB 6: INFORMES PDF CON LOGO DEL AGRÓNOMO + WHATSAPP
  // =========================================================================
  document.getElementById('repEstudio').value = brandCfg.estudio || '';
  document.getElementById('repMat').value = brandCfg.matricula || '';
  document.getElementById('repCliente').value = brandCfg.cliente || '';
  document.getElementById('repWa').value = brandCfg.wa || '';
  document.getElementById('repObs').value = brandCfg.obs || '';

  function syncBrand() {
    brandCfg.estudio = document.getElementById('repEstudio').value.trim();
    brandCfg.matricula = document.getElementById('repMat').value.trim();
    brandCfg.cliente = document.getElementById('repCliente').value.trim();
    brandCfg.wa = document.getElementById('repWa').value.trim().replace(/[^0-9]/g, '');
    brandCfg.obs = document.getElementById('repObs').value.trim();
    writeJSON('campoia_brand_v3', brandCfg);
    renderPdfPreview();
  }

  ['repEstudio', 'repMat', 'repCliente', 'repWa', 'repObs', 'incLotes', 'incGranos', 'incHacienda', 'incMaq'].forEach((id) => {
    document.getElementById(id).addEventListener('input', syncBrand);
    document.getElementById(id).addEventListener('change', syncBrand);
  });

  document.getElementById('repLogoInput').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      brandCfg.logo = reader.result;
      writeJSON('campoia_brand_v3', brandCfg);
      renderPdfPreview();
    };
    reader.readAsDataURL(f);
  });

  function renderPdfPreview() {
    const box = document.getElementById('pdfPreviewBox');
    const fecha = new Date().toLocaleDateString('es-AR');
    const incL = document.getElementById('incLotes').checked;
    const incG = document.getElementById('incGranos').checked;
    const incH = document.getElementById('incHacienda').checked;
    const incM = document.getElementById('incMaq').checked;

    const totalHas = lotes.reduce((a, l) => a + (Number(l.hectareas) || 0), 0);
    const totalMaqUsd = labores.reduce((a, l) => a + (Number(l.totalUsd) || 0), 0);

    box.innerHTML = `
      <div class="pdf-preview-head">
        <div>
          <strong style="font-size:17px;color:#233616;display:block;">${brandCfg.estudio || 'Asesoramiento Agronómico'}</strong>
          <small style="color:#525E49;">${brandCfg.matricula || ''} · Informe Técnico · ${fecha}</small>
          <div style="margin-top:4px;font-weight:700;color:#141A10;">Cliente / Campo: ${brandCfg.cliente || 'Establecimiento'}</div>
        </div>
        ${brandCfg.logo ? `<img src="${brandCfg.logo}" class="pdf-preview-logo" alt="Logo agrónomo">` : `<img src="icon-192.png" class="pdf-preview-logo" style="border-radius:8px;" alt="CampoIA">`}
      </div>
      ${incL ? `<div style="margin-bottom:10px;"><strong style="color:#3B5628;">1. Lotes, Satélite Sentinel-2 &amp; Scoring (${totalHas.toFixed(1)} ha)</strong><br>${lotes.map(l => `• ${l.nombre} (${l.cultivo}, ${l.hectareas} ha) — NDVI ${(l.ndvi || 0.72).toFixed(2)} · NDMI ${(l.ndmi ?? 0.24).toFixed(2)} · NDRE ${(l.ndre ?? 0.36).toFixed(2)}${l.score ? ` · Scoring ${l.score}/100` : ''}${l.estYieldQq ? ` · Rinde est. ${l.estYieldQq} qq/ha` : ''} · Lluvia 7d: ${l.rain7d || 0} mm · Pulv: ${l.sprayStatus || 'OK'}${l.eudrStatus ? ` · ${l.eudrStatus}` : ''}`).join('<br>')}</div>` : ''}
      ${incG ? `<div style="margin-bottom:10px;"><strong style="color:#3B5628;">2. Granos (LPG)</strong><br>${lpgHistory.length ? lpgHistory.slice(0, 4).map(g => `• ${g.fecha}: ${g.tn} tn ${g.cultivo} → Neto USD ${g.netoUsd.toLocaleString('es-AR')}`).join('<br>') : '• Sin liquidaciones registradas en este período.'}</div>` : ''}
      ${incH ? `<div style="margin-bottom:10px;"><strong style="color:#3B5628;">3. Hacienda &amp; SENASA</strong><br>• Rodeo activo: ${animales.length} cabezas · Agenda SENASA pendiente: ${senasaItems.filter(s => !s.done).length} vencimientos.</div>` : ''}
      ${incM ? `<div style="margin-bottom:10px;"><strong style="color:#3B5628;">4. Maquinaria &amp; Labores</strong><br>• ${labores.length} labores registradas · Inversión total: USD ${Math.round(totalMaqUsd).toLocaleString('es-AR')}.</div>` : ''}
      ${brandCfg.obs ? `<div style="margin-top:10px;padding:10px;background:#F3EEDD;border-left:3px solid #B8860B;"><strong>Recomendación Técnica:</strong><br>${brandCfg.obs}</div>` : ''}
      <div style="margin-top:14px;padding-top:8px;border-top:1px solid #E2DBC7;font-size:11px;color:#6B7462;">Generado con CampoIA · Privacidad Cero-Logs · Paraná, Entre Ríos</div>
    `;
  }

  document.getElementById('btnGenPdf').addEventListener('click', () => {
    if (!window.jspdf || !window.jspdf.jsPDF) return alert('Librería PDF cargando, intentá en un segundo.');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const fecha = new Date().toLocaleDateString('es-AR');

    // Header band
    doc.setFillColor(35, 54, 22);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(251, 248, 240);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(brandCfg.estudio || 'Informe Agronómico CampoIA', 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`${brandCfg.matricula || ''}  |  Establecimiento: ${brandCfg.cliente || ''}  |  ${fecha}`, 14, 23);

    if (brandCfg.logo && brandCfg.logo.startsWith('data:image/')) {
      try {
        const fmt = brandCfg.logo.includes('png') ? 'PNG' : 'JPEG';
        doc.addImage(brandCfg.logo, fmt, 168, 5, 28, 22);
      } catch {}
    }

    let y = 42;
    doc.setTextColor(20, 26, 16);

    const addSection = (title, lines) => {
      if (y > 260) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(59, 86, 40);
      doc.text(title, 14, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(35, 42, 30);
      lines.forEach((ln) => {
        const wrapped = doc.splitTextToSize(ln, 182);
        doc.text(wrapped, 14, y);
        y += wrapped.length * 5.2;
      });
      y += 5;
    };

    if (document.getElementById('incLotes').checked) {
      addSection('1. Lotes, Satelite Sentinel-2 (NDVI/NDMI/NDRE), Scoring y EUDR', lotes.map(
        (l) => `- ${l.nombre} (${l.cultivo}, ${l.hectareas} ha) | NDVI: ${(l.ndvi || 0.72).toFixed(2)} | NDMI: ${(l.ndmi ?? 0.24).toFixed(2)} | NDRE: ${(l.ndre ?? 0.36).toFixed(2)}${l.score ? ` | Scoring: ${l.score}/100` : ''}${l.estYieldQq ? ` | Rinde est.: ${l.estYieldQq} qq/ha` : ''} | Lluvia 7d: ${l.rain7d || 0} mm | EUDR: ${(l.eudrStatus || 'Apto').replace(/[^\x20-\x7EáéíóúÁÉÍÓÚñÑ]/g, '').trim()}`
      ));
    }
    if (document.getElementById('incGranos').checked) {
      addSection('2. Liquidaciones Primarias de Granos (LPG)', lpgHistory.length
        ? lpgHistory.slice(0, 6).map((g) => `- ${g.fecha}: ${g.tn} tn ${g.cultivo} | Neto estimado: USD ${g.netoUsd.toLocaleString('es-AR')} ($${g.netoArs.toLocaleString('es-AR')} ARS)`)
        : ['- Sin liquidaciones guardadas en este informe.']);
    }
    if (document.getElementById('incHacienda').checked) {
      const totalKg = animales.reduce((a, x) => a + (Number(x.peso) || 0), 0);
      addSection('3. Hacienda RFID y Vencimientos SENASA', [
        `- Stock activo: ${animales.length} cabezas (${totalKg.toLocaleString('es-AR')} kg totales en pie).`,
        ...senasaItems.filter((s) => !s.done).slice(0, 5).map((s) => `- Pendiente SENASA: ${s.tipo} (Vence ${s.fecha}) ${s.nota ? '- ' + s.nota : ''}`),
      ]);
    }
    if (document.getElementById('incMaq').checked) {
      const totalUsd = labores.reduce((a, l) => a + (Number(l.totalUsd) || 0), 0);
      addSection('4. Maquinaria y Costo por Hectarea', [
        `- Labores registradas: ${labores.length} | Inversion total: USD ${Math.round(totalUsd).toLocaleString('es-AR')}.`,
        ...labores.slice(0, 5).map((l) => `- ${l.tipo} en ${l.lote}: ${l.has} ha | USD ${Number(l.costoHa).toFixed(1)}/ha | Total USD ${Math.round(l.totalUsd).toLocaleString('es-AR')}`),
      ]);
    }
    if (brandCfg.obs) {
      addSection('5. Recomendacion Tecnica del Agronomo', [brandCfg.obs]);
    }

    doc.setFontSize(8.5);
    doc.setTextColor(110, 120, 102);
    doc.text('Generado con CampoIA (LABStudio.pna · Parana, Entre Rios) · Privacidad Cero-Logs', 14, 287);

    const fname = `Informe-CampoIA-${(brandCfg.cliente || 'Campo').replace(/[^a-zA-Z0-9]+/g, '-')}.pdf`;
    doc.save(fname);
  });

  document.getElementById('btnSendWa').addEventListener('click', () => {
    const fecha = new Date().toLocaleDateString('es-AR');
    const lines = [
      `🌾 *Informe Técnico — ${brandCfg.estudio || 'CampoIA'}*`,
      `📍 *Establecimiento:* ${brandCfg.cliente || 'Mi Campo'} (${fecha})`,
      '',
    ];
    if (document.getElementById('incLotes').checked && lotes.length) {
      lines.push('*🛰️ Lotes Sentinel-2 & Clima 7d:*');
      lotes.slice(0, 5).forEach((l) => {
        lines.push(`• ${l.nombre} (${l.hectareas} ha, ${l.cultivo}): NDVI ${(l.ndvi || 0.72).toFixed(2)} · NDMI ${(l.ndmi ?? 0.24).toFixed(2)} · NDRE ${(l.ndre ?? 0.36).toFixed(2)}${l.score ? ` · Scoring ${l.score}/100` : ''}${l.estYieldQq ? ` · Rinde est. ${l.estYieldQq} qq/ha` : ''} | Lluvia 7d: ${l.rain7d || 0} mm | Pulv: ${l.sprayStatus || 'OK'}`);
      });
      lines.push('');
    }
    if (document.getElementById('incGranos').checked && lpgHistory.length) {
      const g = lpgHistory[0];
      lines.push(`*💰 Última LPG:* ${g.tn} tn ${g.cultivo} → Neto USD ${g.netoUsd.toLocaleString('es-AR')}`);
    }
    if (document.getElementById('incHacienda').checked) {
      lines.push(`*🐄 Hacienda:* ${animales.length} cabezas | SENASA pendientes: ${senasaItems.filter((s) => !s.done).length}`);
    }
    if (brandCfg.obs) {
      lines.push('', `*📋 Recomendación:* ${brandCfg.obs}`);
    }
    lines.push('', '_Generado con CampoIA PWA_');

    const dest = brandCfg.wa ? `https://wa.me/${brandCfg.wa}?text=` : 'https://wa.me/?text=';
    window.open(dest + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
  });

  // =========================================================================
  // MERCADOS, AGROINSUMOS (+1.017), FACMA, MARGEN BRUTO, MAG & API AGRO HUB
  // =========================================================================
  function initAgroMercadosHub() {
    const M = window.CAMPOIA_MERCADOS;
    if (!M) return;

    const $a = (id) => document.getElementById(id);
    const fmtARS = (n) => '$' + Math.round(Number(n || 0)).toLocaleString('es-AR');
    const fmtUSD = (n) => 'USD ' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    const normStr = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    let selectedZona = localStorage.getItem('campoia_zona_v4') || 'Entre Ríos (Paraná / Centro)';
    let insVisibleLimit = 80;

    function downloadCsv(filename, csvText) {
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function switchAgroSub(sub) {
      document.querySelectorAll('.agro-pill').forEach(p => {
        const act = p.dataset.sub === sub;
        p.classList.toggle('active', act);
        p.setAttribute('aria-selected', act ? 'true' : 'false');
      });
      document.querySelectorAll('.agro-subview').forEach(v => {
        v.classList.toggle('active', v.id === 'agro-sub-' + sub);
      });
    }

    document.querySelectorAll('.agro-pill').forEach(p => {
      p.addEventListener('click', () => switchAgroSub(p.dataset.sub));
    });

    // Zone selector
    const zonaSel = $a('agroZonaSel');
    if (zonaSel) {
      zonaSel.innerHTML = Object.keys(M.ZONAS).map(z => `<option value="${z}"${z === selectedZona ? ' selected' : ''}>📍 ${z}</option>`).join('');
      zonaSel.addEventListener('change', () => {
        selectedZona = zonaSel.value;
        localStorage.setItem('campoia_zona_v4', selectedZona);
        const zObj = M.ZONAS[selectedZona];
        if (zObj) {
          if ($a('lpgFleteUsd')) { $a('lpgFleteUsd').value = zObj.fleteUsdTn; calcLpg(); }
          if ($a('mbFleteInput')) $a('mbFleteInput').value = zObj.fleteUsdTn;
        }
        renderAllAgro();
      });
    }

    // 1. Pizarra Granos BCR Rosario
    function renderPizarra() {
      const grid = $a('agroPizarraGrid');
      if (!grid) return;
      const granos = M.buildGranos(dolarOficial);
      grid.innerHTML = granos.map(g => {
        const varCol = g.varDiaPct > 0 ? '#16a34a' : g.varDiaPct < 0 ? '#dc2626' : 'var(--text-muted)';
        const varSign = g.varDiaPct > 0 ? '+' : '';
        const canLpg = ['Soja', 'Maíz', 'Trigo', 'Girasol', 'Sorgo'].includes(g.nombre);
        return `<div class="pizarra-tile">
          <small>${g.mercado}</small>
          <strong>${g.nombre} <span style="font-size:11.5px;color:${varCol};font-weight:700;">${varSign}${g.varDiaPct}%</span></strong>
          <span class="pizarra-price">USD ${g.usdTn}/tn</span>
          <small>${fmtARS(g.arsTn)}/tn · ${fmtARS(g.arsQq)}/qq</small>
          ${g.chicagoUsdTn ? `<small>Chicago: USD ${g.chicagoUsdTn}/tn · DEX ${g.dexPct}%</small>` : `<small>DEX Ref.: ${g.dexPct}%</small>`}
          ${canLpg ? `<button type="button" class="icon-btn use-lpg-btn" data-nom="${g.nombre}" data-usd="${g.usdTn}" style="height:28px;font-size:11.5px;margin-top:4px;justify-content:center;">Usar en LPG ↓</button>` : ''}
        </div>`;
      }).join('');
      grid.querySelectorAll('.use-lpg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if ($a('lpgCultivo')) $a('lpgCultivo').value = btn.dataset.nom;
          if ($a('lpgPrecioUsd')) $a('lpgPrecioUsd').value = btn.dataset.usd;
          if ($a('lpgDolar')) $a('lpgDolar').value = Math.round(dolarOficial);
          calcLpg();
          btn.textContent = '✓ Aplicado';
          setTimeout(() => { btn.textContent = 'Usar en LPG ↓'; }, 1000);
        });
      });
    }

    $a('btnExportGranosCsv')?.addEventListener('click', () => {
      const csv = M.toCSV(M.buildGranos(dolarOficial), [
        { label: 'Grano', key: 'nombre' },
        { label: 'Mercado', key: 'mercado' },
        { label: 'USD_Tn', key: 'usdTn' },
        { label: 'ARS_Tn', key: 'arsTn' },
        { label: 'ARS_Quintal', key: 'arsQq' },
        { label: 'Chicago_USD_Tn', key: 'chicagoUsdTn' },
        { label: 'DEX_Pct', key: 'dexPct' }
      ]);
      downloadCsv('CampoIA-Pizarra-Granos.csv', csv);
    });

    // 2. Catálogo +1.017 Agroinsumos & Relación Insumo/Producto
    function populateInsCats(items) {
      const sel = $a('agroCatIns');
      if (!sel) return;
      const prev = sel.value;
      const counts = {};
      items.forEach(it => { counts[it.categoria] = (counts[it.categoria] || 0) + 1; });
      sel.innerHTML = `<option value="">Todos los rubros (${items.length.toLocaleString('es-AR')} ítems)</option>` +
        Object.entries(counts).map(([c, n]) => `<option value="${c}">${c} (${n})</option>`).join('');
      if (prev && counts[prev]) sel.value = prev;
    }

    function getFilteredInsumos() {
      const data = M.buildInsumos(selectedZona, dolarOficial);
      const q = normStr($a('agroSearchIns')?.value || '').trim();
      const terms = q ? q.split(/\s+/).filter(Boolean) : [];
      const cat = $a('agroCatIns')?.value || '';
      const filtered = data.items.filter(it => {
        if (cat && it.categoria !== cat) return false;
        if (terms.length) {
          const hay = normStr(it.producto + ' ' + it.principio + ' ' + it.categoria + ' ' + it.unidad + ' ' + it.referencia);
          if (!terms.every(t => hay.includes(t))) return false;
        }
        return true;
      });
      return { total: data.items.length, items: data.items, filtered };
    }

    function renderInsumos() {
      const { total, items, filtered } = getFilteredInsumos();
      if ($a('agroCatIns') && !$a('agroCatIns').options.length) populateInsCats(items);
      const shown = filtered.slice(0, insVisibleLimit);
      if ($a('agroInsSummary')) {
        $a('agroInsSummary').textContent = `Mostrando ${shown.length.toLocaleString('es-AR')} de ${filtered.length.toLocaleString('es-AR')} insumos (Catálogo: ${total.toLocaleString('es-AR')})`;
      }
      if ($a('btnAgroLoadMore')) {
        $a('btnAgroLoadMore').style.display = filtered.length > insVisibleLimit ? 'inline-flex' : 'none';
      }
      if ($a('agroInsumosBody')) {
        $a('agroInsumosBody').innerHTML = shown.map(it => `<tr>
          <td><strong>${it.producto}</strong><br><span style="font-size:11px;color:var(--text-muted);">${it.categoria}${it.principio ? ' · ' + it.principio : ''} · 🏷️ ${it.referencia}</span></td>
          <td style="color:var(--text-muted);">${it.unidad}</td>
          <td class="num-col"><strong>${fmtUSD(it.usd_prom)}</strong><br><span style="font-size:10.5px;color:var(--text-muted);">${fmtUSD(it.usd_min)} – ${fmtUSD(it.usd_max)}</span></td>
          <td class="num-col">${fmtARS(it.ars_prom)}</td>
          <td class="num-col" style="color:var(--brand-bright);font-weight:700;">${it.qq_soja} qq</td>
          <td class="num-col">${it.qq_maiz} qq</td>
        </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;padding:18px;color:var(--text-muted);">Sin insumos para ese filtro.</td></tr>';
      }

      // Relación Insumo / Producto
      const rel = M.buildRelacionInsumoProducto(dolarOficial);
      if ($a('agroRelacionBody')) {
        $a('agroRelacionBody').innerHTML = rel.map(r => {
          const cls = r.semaforo.includes('Oportunidad') ? 'sem-ok' : r.semaforo.includes('Caro') ? 'sem-bad' : 'sem-warn';
          return `<tr>
            <td><strong>${r.insumo}</strong><br><span style="font-size:11px;color:var(--text-muted);">${fmtARS(r.ars)} hoy</span></td>
            <td class="num-col">USD ${r.usd.toLocaleString('es-AR')}</td>
            <td class="num-col"><strong>${r.hoySojaQq} qq</strong></td>
            <td class="num-col" style="color:var(--text-muted);">${r.histSojaQq} qq (${r.desvioHistPct > 0 ? '+' : ''}${r.desvioHistPct}%)</td>
            <td class="num-col">${r.hoyMaizQq} qq</td>
            <td><span class="sem-badge ${cls}">${r.semaforo}</span></td>
          </tr>`;
        }).join('');
      }
    }

    $a('agroSearchIns')?.addEventListener('input', () => { insVisibleLimit = 80; renderInsumos(); });
    $a('agroCatIns')?.addEventListener('change', () => { insVisibleLimit = 80; renderInsumos(); });
    $a('btnAgroLoadMore')?.addEventListener('click', () => { insVisibleLimit += 100; renderInsumos(); });
    $a('btnExportInsumosCsv')?.addEventListener('click', () => {
      const { filtered } = getFilteredInsumos();
      const csv = M.toCSV(filtered, [
        { label: 'ID', key: 'id' },
        { label: 'Rubro', key: 'categoria' },
        { label: 'Producto', key: 'producto' },
        { label: 'Principio_Activo', key: 'principio' },
        { label: 'Unidad', key: 'unidad' },
        { label: 'USD_Prom', key: 'usd_prom' },
        { label: 'ARS_Prom', key: 'ars_prom' },
        { label: 'Equiv_qq_Soja', key: 'qq_soja' },
        { label: 'Equiv_qq_Maiz', key: 'qq_maiz' },
        { label: 'Referencia', key: 'referencia' }
      ]);
      downloadCsv(`CampoIA-Insumos-${selectedZona.replace(/[^a-zA-Z0-9]+/g, '_')}.csv`, csv);
    });

    // 3. Margen Bruto Agrícola & Tarifas FACMA
    const mbSel = $a('mbCultivoSel');
    if (mbSel) {
      mbSel.innerHTML = M.CULTIVOS_MARGEN.map(c => `<option value="${c.id}">${c.nombre} (rinde ref. ${c.rindeRefQq} qq/ha)</option>`).join('');
      mbSel.addEventListener('change', () => {
        const c = M.CULTIVOS_MARGEN.find(x => x.id === mbSel.value);
        if (c) {
          const g = M.GRANOS_BASE.find(x => x.id === c.granoId);
          if ($a('mbRindeInput')) $a('mbRindeInput').value = c.rindeRefQq;
          if ($a('mbPrecioInput') && g) $a('mbPrecioInput').value = g.usdTn;
          if ($a('mbArrendInput')) $a('mbArrendInput').value = c.arrendRefQq;
        }
        renderMargenAndFacma();
      });
    }
    ['mbHasInput', 'mbRindeInput', 'mbPrecioInput', 'mbArrendInput', 'mbFleteInput'].forEach(id => {
      $a(id)?.addEventListener('input', renderMargenAndFacma);
    });

    let lastMbCalc = null;
    function renderMargenAndFacma() {
      if (mbSel) {
        const res = M.calculateMargenBruto({
          cultivo: mbSel.value,
          zona: selectedZona,
          dolarOficial,
          hectareas: Number($a('mbHasInput')?.value || 100),
          rindeQq: Number($a('mbRindeInput')?.value || 34),
          precioUsdTn: Number($a('mbPrecioInput')?.value || 355),
          arrendQqSoja: Number($a('mbArrendInput')?.value || 0),
          fleteUsdTn: Number($a('mbFleteInput')?.value || 25.5)
        });
        lastMbCalc = res;
        $a('mbOutIngNeto').textContent = `USD ${res.ingresoNetoHa}/ha`;
        $a('mbOutIngSub').textContent = `Bruto USD ${res.ingresoBrutoHa} · Com/Flete -USD ${res.gastosComYFleteHa}`;
        $a('mbOutCostos').textContent = `USD ${res.costoTotalHa}/ha`;
        $a('mbOutCostosSub').textContent = `Ins $${res.costoInsumosHa} · Lab $${res.costoLaboresHa} · Arr $${res.costoArrendHa}`;
        $a('mbOutMargenHa').textContent = `USD ${res.margenBrutoHaUsd}/ha`;
        $a('mbOutMargenHa').style.color = res.margenBrutoHaUsd >= 0 ? 'var(--brand-bright)' : '#dc2626';
        $a('mbOutMargenTotal').textContent = `Total (${res.hectareas} ha): USD ${res.margenTotalUsd.toLocaleString('es-AR')} (${fmtARS(res.margenTotalArs)})`;
        $a('mbOutRindeIndif').textContent = `${res.rindeIndiferenciaQq} qq/ha`;
        $a('mbOutRentab').textContent = `Rentabilidad s/costo: ${res.rentabilidadPct}%`;
      }

      const facma = M.buildLaboresFacma(dolarOficial);
      if ($a('agroFacmaBody')) {
        $a('agroFacmaBody').innerHTML = facma.map(l => `<tr>
          <td><strong>${l.labor}</strong><br><span style="font-size:11px;color:var(--text-muted);">${l.rubro}</span></td>
          <td style="color:var(--text-muted);">${l.unidad}</td>
          <td class="num-col"><strong>${fmtUSD(l.usdHa)}</strong></td>
          <td class="num-col">${fmtARS(l.arsHa)}</td>
          <td class="num-col">${l.litrosGasoil} L</td>
          <td class="num-col" style="color:var(--brand-bright);font-weight:700;">${l.qqSojaHa} qq</td>
        </tr>`).join('');
      }
    }

    $a('btnExportMargenCsv')?.addEventListener('click', () => {
      if (!lastMbCalc) return;
      const csv = M.toCSV([lastMbCalc], [
        { label: 'Cultivo', get: r => r.cultivo.nombre },
        { label: 'Zona', key: 'zona' },
        { label: 'Hectareas', key: 'hectareas' },
        { label: 'Rinde_qq_ha', key: 'rindeQq' },
        { label: 'Precio_USD_tn', key: 'precioUsdTn' },
        { label: 'Ingreso_Neto_USD_ha', key: 'ingresoNetoHa' },
        { label: 'Costo_Total_USD_ha', key: 'costoTotalHa' },
        { label: 'Margen_Bruto_USD_ha', key: 'margenBrutoHaUsd' },
        { label: 'Margen_Total_USD', key: 'margenTotalUsd' },
        { label: 'Rinde_Indiferencia_qq_ha', key: 'rindeIndiferenciaQq' },
        { label: 'Rentabilidad_Pct', key: 'rentabilidadPct' }
      ]);
      downloadCsv(`CampoIA-Margen-Bruto-${lastMbCalc.cultivo.id}.csv`, csv);
    });

    $a('btnExportFacmaCsv')?.addEventListener('click', () => {
      const csv = M.toCSV(M.buildLaboresFacma(dolarOficial), [
        { label: 'Rubro', key: 'rubro' },
        { label: 'Labor', key: 'labor' },
        { label: 'Unidad', key: 'unidad' },
        { label: 'USD_Unidad', key: 'usdHa' },
        { label: 'ARS_Unidad', key: 'arsHa' },
        { label: 'Gasoil_Litros', key: 'litrosGasoil' },
        { label: 'Equiv_qq_Soja', key: 'qqSojaHa' }
      ]);
      downloadCsv('CampoIA-Tarifas-FACMA.csv', csv);
    });

    // 4. Hacienda MAG Cañuelas & Arrendamiento Ganadero
    function renderMag() {
      const mag = M.buildHaciendaMag(dolarOficial);
      if ($a('magKpiInmag')) $a('magKpiInmag').textContent = fmtARS(mag.inmagArsKg) + '/kg';
      if ($a('magKpiIgmag')) $a('magKpiIgmag').textContent = fmtARS(mag.igmagArsKg) + '/kg';
      if ($a('magKpiArrend')) $a('magKpiArrend').textContent = fmtARS(mag.indiceArrendamientoArsKg) + '/kg';
      if ($a('agroMagBody')) {
        $a('agroMagBody').innerHTML = mag.categorias.map(c => `<tr>
          <td><strong>${c.categoria}</strong></td>
          <td style="color:var(--text-muted);">${c.tipo}</td>
          <td class="num-col">${fmtARS(c.minArs)}</td>
          <td class="num-col"><strong>${fmtARS(c.promArs)}</strong></td>
          <td class="num-col">${fmtARS(c.maxArs)}</td>
          <td class="num-col" style="color:var(--brand-bright);font-weight:700;">USD ${c.promUsd}</td>
        </tr>`).join('');
      }
      const kgHa = Number($a('arrGanKgHa')?.value || 65);
      const has = Number($a('arrGanHas')?.value || 250);
      const anualArs = kgHa * has * mag.indiceArrendamientoArsKg;
      const mensualArs = anualArs / 12;
      if ($a('arrGanOut')) {
        $a('arrGanOut').textContent = `Anual: ${fmtARS(anualArs)} (USD ${Math.round(anualArs / dolarOficial).toLocaleString('es-AR')}) · Mensual: ${fmtARS(mensualArs)}`;
      }
    }
    ['arrGanKgHa', 'arrGanHas'].forEach(id => $a(id)?.addEventListener('input', renderMag));
    $a('btnExportMagCsv')?.addEventListener('click', () => {
      const mag = M.buildHaciendaMag(dolarOficial);
      const csv = M.toCSV(mag.categorias, [
        { label: 'Categoria', key: 'categoria' },
        { label: 'Mercado', key: 'tipo' },
        { label: 'Min_ARS', key: 'minArs' },
        { label: 'Prom_ARS', key: 'promArs' },
        { label: 'Max_ARS', key: 'maxArs' },
        { label: 'Prom_USD', key: 'promUsd' }
      ]);
      downloadCsv('CampoIA-Hacienda-MAG.csv', csv);
    });

    // 5. API Agro Pública & API Key
    function buildCurrentAgroApiUrl() {
      const rec = $a('agroApiRecSel')?.value || 'resumen';
      const q = ($a('agroApiQuery')?.value || '').trim();
      const fmt = $a('agroApiFmt')?.value || 'json';
      const key = ($a('agroApiKeyInput')?.value || '').trim();
      const appName = ($a('agroApiAppInput')?.value || '').trim();
      const params = { zona: selectedZona };
      if (fmt === 'csv') params.formato = 'csv';
      if (q) {
        if (rec === 'margen') params.cultivo = q;
        else params.q = q;
      }
      if (key) params.api_key = key;
      if (appName) params.app = appName;
      return M.buildApiUrl(rec, params);
    }

    function updateAgroApiSnippets() {
      const url = buildCurrentAgroApiUrl();
      const csvUrl = url.includes('formato=csv') ? url : url + '&formato=csv';
      if ($a('agroApiUrlText')) $a('agroApiUrlText').textContent = url;
      if ($a('btnAgroApiOpen')) $a('btnAgroApiOpen').href = url;
      if ($a('agroApiSheetsSnippet')) $a('agroApiSheetsSnippet').textContent = `=IMPORTDATA("${csvUrl}")`;
      const keyVal = ($a('agroApiKeyInput')?.value || '').trim();
      const hdrLine = keyVal ? `,\n  headers: { "x-api-key": "${keyVal}" }` : '';
      if ($a('agroApiJsSnippet')) {
        $a('agroApiJsSnippet').textContent = `const res = await fetch("${url.replace('&formato=csv', '')}"${hdrLine ? `, {\n  headers: { "x-api-key": "${keyVal}" }\n}` : ''});\nconst data = await res.json();\nconsole.log(data.licencia_y_atribucion, data);`;
      }
    }

    ['agroApiRecSel', 'agroApiQuery', 'agroApiFmt', 'agroApiKeyInput', 'agroApiAppInput'].forEach(id => {
      $a(id)?.addEventListener('input', updateAgroApiSnippets);
      $a(id)?.addEventListener('change', updateAgroApiSnippets);
    });

    $a('btnAgroApiCopyUrl')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(buildCurrentAgroApiUrl()).catch(() => {});
      $a('btnAgroApiCopyUrl').textContent = '✓ Copiada';
      setTimeout(() => { $a('btnAgroApiCopyUrl').textContent = 'Copiar URL'; }, 1200);
    });
    $a('btnAgroApiCopySheets')?.addEventListener('click', () => {
      navigator.clipboard?.writeText($a('agroApiSheetsSnippet')?.textContent || '').catch(() => {});
      $a('btnAgroApiCopySheets').textContent = '✓ Fórmula copiada';
      setTimeout(() => { $a('btnAgroApiCopySheets').textContent = 'Copiar fórmula Google Sheets'; }, 1200);
    });
    $a('btnAgroApiCopyBadge')?.addEventListener('click', () => {
      navigator.clipboard?.writeText($a('agroApiBadgeSnippet')?.textContent || '').catch(() => {});
      $a('btnAgroApiCopyBadge').textContent = '✓ HTML de atribución copiado';
      setTimeout(() => { $a('btnAgroApiCopyBadge').textContent = 'Copiar HTML de atribución'; }, 1400);
    });

    $a('btnAgroApiTest')?.addEventListener('click', async () => {
      const url = buildCurrentAgroApiUrl();
      const out = $a('agroApiOutput');
      const key = ($a('agroApiKeyInput')?.value || '').trim();
      out.textContent = `⏳ Consultando en vivo ${url} ...`;
      try {
        const opts = key ? { headers: { 'x-api-key': key } } : {};
        const r = await fetch(url, opts);
        const text = await r.text();
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        try {
          out.textContent = JSON.stringify(JSON.parse(text), null, 2).slice(0, 8000);
        } catch {
          out.textContent = text.slice(0, 8000);
        }
      } catch (e) {
        out.textContent = `⚠️ Error consultando la API (${e.message}).`;
      }
    });

    function renderAllAgro() {
      renderPizarra();
      renderInsumos();
      renderMargenAndFacma();
      renderMag();
      updateAgroApiSnippets();
    }

    onAgroMercadosSync = renderAllAgro;
    renderAllAgro();

    if (initialHash.startsWith('granos-')) {
      const sub = initialHash.replace('granos-', '');
      if (['pizarra', 'insumos', 'margen', 'hacienda_mag', 'api'].includes(sub)) switchAgroSub(sub);
    }
  }

  initAgroMercadosHub();
  renderPdfPreview();
})();
