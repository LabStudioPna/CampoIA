/* ==========================================================================
   CAMPOIA v3.0 — PWA INSTALLER + BOT SOPORTE AGRO 24/7 (WEB)
   Conecta con n8n: POST /webhook/campoia-soporte-bot
   ========================================================================== */
(function () {
  if (window.__campoWidgetLoaded) return;
  window.__campoWidgetLoaded = true;

  const BOT_ENDPOINT = 'https://vps-6064485-x.dattaweb.com/webhook/campoia-soporte-bot';
  const WA_LINK = 'https://wa.me/5493435344597?text=Hola%2C%20necesito%20ayuda%20con%20CampoIA';

  // Register Service Worker for Offline PWA
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    });
  }

  // PWA Install Prompt handler
  let deferredPrompt = window.__labDeferredPrompt || null;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !window.MSStream;

  
  window.addEventListener("lab-pwa-ready", () => {
    if (window.__labDeferredPrompt) {
      deferredPrompt = window.__labDeferredPrompt;
      document.querySelectorAll("[data-install-pwa], #landingInstallPwaBtn, #installPwaBtn, #appInstallPwaBtn, #campoPwaBtn").forEach((b) => {
        if (b) b.style.display = "inline-flex";
      });
    }
  });
  if (window.__labDeferredPrompt) {
    deferredPrompt = window.__labDeferredPrompt;
  }
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.querySelectorAll('#landingInstallPwaBtn, #appInstallPwaBtn, #campoPwaBtn').forEach((btn) => {
      if (btn) btn.style.display = 'inline-flex';
    });
  });

  window.campoTriggerPwaInstall = async function () {
    if (isStandalone) {
      alert('CampoIA ya está instalada como aplicación en este dispositivo.');
      return;
    }
    const pEvt = deferredPrompt || window.__labDeferredPrompt;
    if (pEvt) {
      pEvt.prompt();
      try { await pEvt.userChoice; } catch (_) {}
      deferredPrompt = null; window.__labDeferredPrompt = null;
      return;
    }
    if (false) {
      try { await deferredPrompt.userChoice; } catch (_) {}
      deferredPrompt = null;
      return;
    }
    if (isIOS) {
      alert('Para instalar CampoIA en iPhone/iPad:\n1) Tocá el botón Compartir (cuadrado con flecha hacia arriba).\n2) Elegí "Agregar a pantalla de inicio".');
    } else {
      alert('Para instalar CampoIA como app offline:\nTocá el menú del navegador (⋮) y elegí "Instalar aplicación" o "Agregar a la pantalla principal".');
    }
  };

  document.addEventListener('click', (e) => {
    if (e.target && (e.target.closest('[data-install-pwa], #landingInstallPwaBtn, #appInstallPwaBtn'))) {
      window.campoTriggerPwaInstall();
    }
  });

  // Inject floating Bot Agro 24/7 styles & markup (CampoIA palette)
  const style = document.createElement('style');
  style.textContent = `
    #campo-bot-fab{position:fixed;right:20px;bottom:20px;z-index:9990;display:flex;align-items:center;gap:10px;
      height:52px;padding:0 18px;border-radius:999px;border:1px solid rgba(143,193,94,.48);
      background:linear-gradient(135deg,#4F7334 0%,#2B421B 100%);color:#FBF8F0;font-family:Inter,system-ui,sans-serif;
      font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 14px 36px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.25);
      transition:transform .18s ease,box-shadow .18s ease}
    #campo-bot-fab:hover{transform:translateY(-2px);box-shadow:0 18px 42px rgba(0,0,0,.5)}
    #campo-bot-fab .dot{width:8px;height:8px;border-radius:50%;background:#E8C24A;box-shadow:0 0 8px #E8C24A}
    #campo-bot-box{position:fixed;right:20px;bottom:84px;z-index:9991;width:360px;max-width:calc(100vw - 24px);
      height:490px;max-height:calc(100vh - 110px);display:none;flex-direction:column;border-radius:20px;overflow:hidden;
      background:rgba(14,24,15,.94);backdrop-filter:blur(22px);border:1px solid rgba(251,248,240,.16);
      box-shadow:0 28px 70px rgba(0,0,0,.55);color:#FBF8F0;font-family:Inter,system-ui,sans-serif}
    #campo-bot-box.open{display:flex}
    .cb-head{padding:14px 16px;background:linear-gradient(135deg,rgba(59,86,40,.92),rgba(24,38,18,.95));
      border-bottom:1px solid rgba(251,248,240,.12);display:flex;align-items:center;justify-content:space-between;gap:10px}
    .cb-title{display:flex;align-items:center;gap:10px}
    .cb-title img{width:30px;height:30px;border-radius:8px}
    .cb-title strong{display:block;font-size:14px;color:#FBF8F0}
    .cb-title small{display:block;font-size:11.5px;color:#B7E488}
    .cb-close{background:rgba(255,255,255,.1);border:0;color:#FBF8F0;width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:18px}
    .cb-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:13.5px;line-height:1.5}
    .cb-msg{padding:10px 12px;border-radius:12px;max-width:88%;white-space:pre-wrap;word-wrap:break-word}
    .cb-msg.bot{align-self:flex-start;background:rgba(251,248,240,.08);border:1px solid rgba(251,248,240,.1);color:#F7F4EA}
    .cb-msg.user{align-self:flex-end;background:#4F7334;color:#FFFDF7}
    .cb-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}
    .cb-chip{font-size:11.5px;padding:6px 10px;border-radius:999px;border:1px solid rgba(143,193,94,.35);
      background:rgba(93,132,56,.18);color:#D7E8C3;cursor:pointer}
    .cb-chip:hover{background:rgba(93,132,56,.34)}
    .cb-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid rgba(251,248,240,.12);background:rgba(10,17,11,.7)}
    .cb-form input{flex:1;height:40px;padding:0 12px;border-radius:10px;border:1px solid rgba(251,248,240,.16);
      background:rgba(251,248,240,.06);color:#FBF8F0;font-size:13.5px;outline:none}
    .cb-form button{height:40px;padding:0 14px;border-radius:10px;border:0;background:#D4A017;color:#141A10;font-weight:700;cursor:pointer}
    .cb-foot{padding:6px 12px;font-size:11px;color:#93A488;display:flex;justify-content:space-between;background:rgba(10,17,11,.85)}
    .cb-foot a{color:#E8C24A;text-decoration:underline}
    @media(max-width:768px){#campo-bot-fab{bottom:76px;right:14px;height:46px;padding:0 14px;font-size:13px}#campo-bot-box{bottom:130px;right:12px}}
  `;
  document.head.appendChild(style);

  const fab = document.createElement('button');
  fab.id = 'campo-bot-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Abrir soporte CampoIA 24/7');
  fab.innerHTML = '<svg style="width:18px;height:18px;stroke:#E8C24A;stroke-width:1.85;fill:none;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;" viewBox="0 0 24 24"><path d="M14.5 9.5L18.5 3.5l2 .8"/><path d="M7.5 10h9c1.2 2.2 1.2 5.4-.3 7.6A4.8 4.8 0 0 1 12 20a4.8 4.8 0 0 1-4.2-2.4C6.3 15.4 6.3 12.2 7.5 10z" fill="#E8C24A" fill-opacity="0.22"/><path d="M6.8 10h10.4M9.5 20.5h5"/></svg><span>Soporte Agro 24/7</span>';

  const box = document.createElement('div');
  box.id = 'campo-bot-box';
  box.innerHTML = `
    <div class="cb-head">
      <div class="cb-title">
        <img src="icon-192.png" alt="CampoIA">
        <div><strong>Asistente CampoIA 24/7</strong><small>Soporte técnico · Ventas · Agro IA</small></div>
      </div>
      <button type="button" class="cb-close" aria-label="Cerrar chat">×</button>
    </div>
    <div class="cb-msgs" id="cbMsgs">
      <div class="cb-msg bot">¡Hola! Soy el asistente 24/7 de CampoIA (Paraná, Entre Ríos). Preguntame sobre NDVI satelital, Clima 7 días, LPG de granos, contratos, SENASA, PWA offline o precios en pesos al dólar oficial.</div>
    </div>
    <div class="cb-chips">
      <button type="button" class="cb-chip" data-q="¿Cuánto sale CampoIA en pesos?">Precios USD→ARS</button>
      <button type="button" class="cb-chip" data-q="¿Necesito API keys para usar CampoIA?">¿Lleva API keys?</button>
      <button type="button" class="cb-chip" data-q="¿Funciona offline en el campo sin señal?">¿Funciona offline?</button>
    </div>
    <form class="cb-form" id="cbForm">
      <input type="text" id="cbInput" placeholder="Escribí tu consulta..." autocomplete="off" required>
      <button type="submit">Enviar</button>
    </form>
    <div class="cb-foot">
      <span>Cero-logs · LABStudio.pna</span>
      <a href="${WA_LINK}" target="_blank" rel="noopener">WhatsApp humano →</a>
    </div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(box);

  fab.addEventListener('click', () => box.classList.toggle('open'));
  box.querySelector('.cb-close').addEventListener('click', () => box.classList.remove('open'));

  const msgs = box.querySelector('#cbMsgs');
  const form = box.querySelector('#cbForm');
  const input = box.querySelector('#cbInput');

  async function sendQuestion(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const u = document.createElement('div');
    u.className = 'cb-msg user';
    u.textContent = clean;
    msgs.appendChild(u);

    const b = document.createElement('div');
    b.className = 'cb-msg bot';
    b.textContent = 'Pensando...';
    msgs.appendChild(b);
    msgs.scrollTop = msgs.scrollHeight;

    try {
      const res = await fetch(BOT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: clean })
      });
      const data = await res.json();
      b.textContent = (data && data.respuesta) ? data.respuesta : 'No pudimos responder ahora. Escribinos por WhatsApp al +54 9 3435 344597.';
    } catch (_) {
      b.textContent = 'Sin conexión en este momento. Cuando recuperes señal te respondo o escribinos por WhatsApp al +54 9 3435 344597.';
    }
    msgs.scrollTop = msgs.scrollHeight;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = '';
    sendQuestion(q);
  });

  box.querySelectorAll('.cb-chip').forEach((c) => {
    c.addEventListener('click', () => sendQuestion(c.dataset.q));
  });
})();
