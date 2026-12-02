/* Matteo Fain – fainmatteo.com */
(function () {
  "use strict";

  /* --- Un solo ciclo per scroll e ridimensionamento ------------------------ */
  // Tutti gli effetti legati allo scroll si aggiornano insieme, una volta per fotogramma.
  const frameTasks = [];
  let frameQueued = false;
  function onFrame(task) { frameTasks.push(task); task(); }
  function queueFrame() {
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(() => { frameQueued = false; frameTasks.forEach((t) => t()); });
  }
  window.addEventListener("scroll", queueFrame, { passive: true });
  window.addEventListener("resize", queueFrame);

  // Altezza dello schermo per gli effetti legati allo scroll. Su telefono la barra degli indirizzi
  // compare e scompare cambiando innerHeight di qualche decina di pixel: usarla direttamente faceva
  // saltare foto, tagli diagonali e polaroid. Lì si aggiorna solo quando cambia la larghezza
  // (rotazione del telefono), come le unità svh del CSS.
  const touchMQ = window.matchMedia("(hover: none)");
  let stableH = window.innerHeight, stableW = window.innerWidth;
  // true quando il ridimensionamento è solo la barra degli indirizzi del telefono (cambia l'altezza)
  let barOnlyResize = false;
  window.addEventListener("resize", () => {
    barOnlyResize = touchMQ.matches && window.innerWidth === stableW;
    if (!barOnlyResize) { stableH = window.innerHeight; stableW = window.innerWidth; }
  });
  // ricalcoli delle misure: sul telefono solo quando cambia davvero lo schermo (rotazione), non a
  // ogni comparsa della barra degli indirizzi mentre si scorre (ricalcolarli lì faceva scattare lo scroll)
  const onResize = (fn) => window.addEventListener("resize", (e) => { if (!barOnlyResize) fn(e); });
  const viewH = () => touchMQ.matches ? stableH : window.innerHeight;

  /* --- Statistiche (Umami, senza cookie: vedi privacy.html) ---------------- */
  // Conta solo le azioni che contano per un portfolio. Se lo script di Umami non c'è o è bloccato, non fa nulla.
  function track(name, data) { try { if (window.umami) window.umami.track(name, data); } catch (_) {} }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    if (href.startsWith("mailto:")) track("Email click");
    else if (href === "#contact" && a.classList.contains("cta")) track("Let's talk", { from: a.closest(".site-nav") ? "menu" : "page" });
    else {
      const net = (href.match(/(instagram|linkedin|youtube|vimeo)\.com/) || [])[1];
      if (net) track("Social click", { network: net });
    }
  });
  // fin dove arrivano i visitatori: ogni sezione si conta una volta per visita
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      seen.unobserve(entry.target);
      track("Section reached", { section: entry.target.id });
    }), { threshold: 0.25 });
    ["work", "services", "process", "about", "clients", "contact"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) seen.observe(el);
    });
  }

  /* --- Pagina ferma sotto menu, player e visualizzatore foto --------------- */
  // ognuno chiede e rilascia il blocco per conto suo: la pagina torna a scorrere
  // solo quando nessuno dei tre è aperto
  const scrollLocks = new Set();
  function lockScroll(who, on) {
    on ? scrollLocks.add(who) : scrollLocks.delete(who);
    document.body.style.overflow = scrollLocks.size ? "hidden" : "";
  }

  /* --- Anno nel footer ---------------------------------------------------- */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* --- Menu: fondo leggero quando si lascia l'apertura ------------------- */
  const nav = document.getElementById("site-nav");
  const hero = document.getElementById("top");

  // l'apertura resta ferma (sticky): conta quanto si è scorso, non se è ancora sullo schermo
  onFrame(() => {
    // appena si inizia a scorrere: il blocco dei lavori che scende passa sotto il menu, sfocato
    nav.classList.toggle("is-scrolled", window.scrollY > 4);
  });

  // Scorrendo verso il basso il menu si nasconde, appena si torna su ricompare.
  // Resta sempre visibile in cima alla pagina, con il menu a tutto schermo aperto e mentre si usa
  // la tastiera dentro il menu. Piccoli movimenti (meno di 8 px) non cambiano niente.
  let lastY = window.scrollY;
  onFrame(() => {
    const y = window.scrollY;
    const delta = y - lastY;
    const keep = y < nav.offsetHeight * 2 || nav.classList.contains("is-menu-open") ||
      nav.contains(document.activeElement) || document.body.style.overflow === "hidden";
    if (keep) {
      setNavHidden(false);
      lastY = y;
      return;
    }
    if (Math.abs(delta) < 8) return;
    setNavHidden(delta > 0);
    lastY = y;
  });
  function setNavHidden(hidden) {
    nav.classList.toggle("is-hidden", hidden);
    document.documentElement.classList.toggle("nav-hidden", hidden);
  }
  // con la tastiera il menu riappare appena ci si entra
  nav.addEventListener("focusin", () => setNavHidden(false));

  // altezza del piè di pagina: Contatti + piè di pagina riempiono esattamente lo schermo, così in fondo
  // "07 — Contact" arriva appena sotto il menu
  const footer = document.querySelector(".site-footer");
  const footerH = () => footer && document.documentElement.style.setProperty("--footer-h", footer.offsetHeight + "px");
  footerH();
  onResize(footerH);

  /* --- "Let's talk" che chiama ------------------------------------------- */
  // dopo 40 secondi sul sito il pulsante del menu si illumina tre volte, una sola volta per visita;
  // non succede se la persona è già arrivata ai Contatti o ha già cliccato il pulsante
  let contactSeen = false;
  const navCta = document.querySelector(".cta--nav");
  if (navCta) {
    let called = false;
    try { called = sessionStorage.getItem("cta-called") === "1"; } catch (e) { /* niente memoria: va bene lo stesso */ }
    navCta.addEventListener("click", () => { contactSeen = true; });
    if (!called) setTimeout(() => {
      if (contactSeen || document.hidden) return;
      navCta.classList.add("is-calling");
      navCta.addEventListener("animationend", () => navCta.classList.remove("is-calling"), { once: true });
      try { sessionStorage.setItem("cta-called", "1"); } catch (e) { /* idem */ }
    }, 40000);
  }

  /* --- Menu mobile ------------------------------------------------------- */
  const toggle = document.getElementById("menu-toggle");
  const menu = document.getElementById("mobile-menu");

  const navdrop = document.getElementById("navdrop");
  const navLabel = navdrop.querySelector(".navdrop__label");
  // su schermo largo le voci stanno in fila nella barra e il pulsante del menu non c'è
  const inlineMQ = window.matchMedia("(min-width: 1024px)");
  let currentLabel = "Menu";
  let menuTimer = 0;

  function setLabel(text) {
    if (text === navLabel.textContent) return;
    navLabel.classList.remove("is-rolling");
    void navLabel.offsetWidth; // riavvia l'animazione
    navLabel.textContent = text;
    navLabel.classList.add("is-rolling");
  }

  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    nav.classList.toggle("is-menu-open", open);
    setLabel(open ? "Close" : currentLabel);
    lockScroll("menu", open);
    clearTimeout(menuTimer); // riaperto durante la chiusura: non deve sparire a metà
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add("is-open"));
    } else {
      menu.classList.remove("is-open");
      menuTimer = setTimeout(() => { menu.hidden = true; }, 400);
    }
  }

  // non menu.hidden: durante la chiusura è ancora visibile
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-menu-open")));
  // finestra allargata col menu aperto: si chiude, le voci sono tornate nella barra
  inlineMQ.addEventListener("change", (e) => { if (e.matches && !menu.hidden) setMenu(false); });
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  // Work nel menu del telefono: apre e chiude il sottomenu con le categorie
  const workToggle = menu.querySelector(".mobile-menu__toggle");
  const workSub = document.getElementById("menu-work");
  if (workToggle && workSub) {
    workToggle.addEventListener("click", () => {
      const open = workToggle.getAttribute("aria-expanded") !== "true";
      workToggle.setAttribute("aria-expanded", String(open));
      workSub.hidden = !open;
    });
    // una categoria: stacco a nero (come dal menu del computer); al buio si chiude il menu, si sceglie
    // la categoria e si salta ai lavori, poi lo schermo riappare
    workSub.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      const id = a.getAttribute("href").slice(1);
      dipThen(() => {
        setMenu(false);
        if (openCategory) openCategory(id);
      });
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) setMenu(false);
  });

  /* --- Linea sotto il menu: quanta pagina è già stata scorsa ---------------- */
  const progress = nav.querySelector(".site-nav__progress");
  let progressQueued = false;
  function updateProgress() {
    progressQueued = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
  }
  window.addEventListener("scroll", () => {
    if (progressQueued) return;
    progressQueued = true;
    requestAnimationFrame(updateProgress);
  }, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  /* --- Link interni: scorrono alla posizione vera della sezione ------------ */
  // Lavori e pannello rosso restano fermi (sticky) durante le transizioni: il browser
  // calcolerebbe la destinazione dalla loro posizione del momento. Qui la misuro senza sticky.
  function sectionY(el) {
    const root = document.documentElement;
    root.classList.add("is-measuring");
    const y = el.getBoundingClientRect().top + window.scrollY;
    root.classList.remove("is-measuring");
    return y - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  }
  const dip = document.createElement("div");
  dip.className = "page-dip";
  dip.setAttribute("aria-hidden", "true");
  document.body.appendChild(dip);
  let dipping = false;
  function dipTo(y) { dipThen(() => window.scrollTo(0, y)); }
  // stacco a nero: lo schermo sfuma al nero, "action" cambia la pagina sotto, poi riappare
  function dipThen(action) {
    if (dipping) return;
    dipping = true;
    dip.classList.add("is-on");
    setTimeout(() => {
      const root = document.documentElement;
      root.style.scrollBehavior = "auto";
      action();
      root.style.scrollBehavior = "";
      // due fotogrammi per far assestare sezioni ferme e animazioni, poi si riapre
      requestAnimationFrame(() => requestAnimationFrame(() => {
        dip.classList.remove("is-on");
        setTimeout(() => { dipping = false; }, 500);
      }));
    }, 320);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    const id = a.getAttribute("href").slice(1);
    const target = id === "top" ? document.body : document.getElementById(id);
    if (!target || (data && data.categories.some((c) => c.id === id))) return; // i filtri usano l'hash
    e.preventDefault();
    // "Back to top": torna subito all'inizio, senza scorrimento né dissolvenza
    if (a.classList.contains("site-footer__top")) { window.scrollTo({ top: 0, behavior: "instant" }); return; }
    const y = id === "top" ? 0 : sectionY(target);
    // sezione lontana: stacco a nero come nel montaggio (lo schermo sfuma, la pagina salta, poi
    // riappare) invece di far sfrecciare tutte le sezioni in mezzo. Vicina: scorrimento normale.
    if (!reducedMotion && Math.abs(y - window.scrollY) > window.innerHeight * 1.5) dipTo(y);
    else window.scrollTo({ top: y, behavior: reducedMotion ? "auto" : "smooth" });
    // "Skip to content": anche il focus della tastiera passa ai lavori
    if (a.classList.contains("skip-link")) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
  });

  /* --- Link attivo in base alla sezione visibile ------------------------- */
  const links = [...document.querySelectorAll(".site-nav__links a")];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);

  // attiva l'ultima sezione il cui inizio ha superato il terzo superiore dello schermo
  // (funziona anche per sezioni basse come la fascia dei loghi)
  function updateActive() {
    const line = window.innerHeight * 0.35;
    let current = null;
    sections.forEach((s) => { if (s.getBoundingClientRect().top <= line) current = s; });
    // in fondo alla pagina l'ultima sezione (Contact) non arriva in alto: la attivo comunque
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections[sections.length - 1];
    links.forEach((a) => a.classList.toggle("is-active", !!current && a.getAttribute("href") === "#" + current.id));
    // nella pillola: il nome della sezione corrente
    const link = current && links.find((a) => a.getAttribute("href") === "#" + current.id);
    currentLabel = link ? link.textContent.trim() : "Menu";
    if (menu.hidden) setLabel(currentLabel);
    // "Let's talk" nel menu: nella sezione Contact non serve
    nav.classList.toggle("is-at-contact", !!current && current.id === "contact");
    if (current && current.id === "contact") contactSeen = true;
  }
  onFrame(updateActive);

  /* --- Showreel: compare in dissolvenza quando parte davvero -------------- */
  const heroVideo = document.querySelector(".hero__video");
  const heroIframe = heroVideo && heroVideo.querySelector("iframe");

  // Il video resta nascosto finché non scorre davvero (niente spinner di Vimeo):
  // se Vimeo non risponde, restano il muro da studio e il logo.
  window.addEventListener("load", () => {
    if (!heroIframe || !window.Vimeo) return;
    const player = new Vimeo.Player(heroIframe);
    player.on("timeupdate", function reveal(data) {
      if (data.seconds > 0.1) {
        heroVideo.classList.add("is-playing");
        player.off("timeupdate", reveal);
      }
    });

    // fuori dallo schermo lo showreel si mette in pausa
    new IntersectionObserver(([entry]) => {
      (entry.isIntersecting ? player.play() : player.pause()).catch(() => {});
    }).observe(heroVideo);
  });

  /* ======================================================================
     Lavori (generati da projects.json)
     ====================================================================== */
  // Scelta di Matteo: animazioni sempre complete, anche se il dispositivo chiede "riduci movimento"
  const reducedMotion = false;
  const work = document.getElementById("work");
  const list = document.getElementById("work-list");
  const intro = document.getElementById("work-intro");
  const filterList = document.querySelector(".filters__list");

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // pulsante audio: 4 barre ferme con audio spento, in movimento con audio acceso
  const SOUND = '<button class="video__sound" type="button" aria-label="Turn sound on" aria-pressed="false"><i><b></b><b></b><b></b><b></b></i></button>';
  const ARROW = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="${d}"/></svg>`;

  // crop: [sopra, sotto], frazioni del fotogramma con bande nere già nel file video:
  // il player si ingrandisce e si sposta così nel riquadro 16:9 resta solo l'immagine
  function videoHTML(id, hash, title, poster, crop) {
    const keep = crop ? 1 - crop[0] - crop[1] : 1;
    const style = crop ? ` style="--crop-h:${(100 / keep).toFixed(2)}%;--crop-top:${(-100 * crop[0] / keep).toFixed(2)}%"` : "";
    return `<div class="video" data-vimeo="${esc(id)}" data-hash="${esc(hash || "")}" data-title="${esc(title)}"${style}>
              <button class="video__open" type="button" aria-label="${esc(title)}: open the video with sound"></button>
              ${poster ? `<img class="video__poster" data-src="${esc(poster)}"${poster.startsWith("assets/posters/")
                ? ` data-srcset="${esc(poster.replace(".webp", "-800.webp"))} 800w, ${esc(poster)} 1600w" sizes="(max-width: 1023px) 100vw, 1000px"` : ""}
                alt="" decoding="async">` : ""}
              ${SOUND}
            </div>`;
  }

  function projectHTML(p) {
    const credits = p.credits.map((c) => {
      const i = c.indexOf(":");
      // il credito con il mio nome è in evidenza
      const isMe = c.includes("Matteo Fain");
      const me = isMe ? ' class="is-me"' : "";
      // il sottotitolo del progetto descrive quello che ho fatto io: va sotto il mio credito
      const detail = isMe && p.subtitle ? `<small class="project__detail">${esc(p.subtitle)}</small>` : "";
      return i > 0
        ? `<li${me}><span>${esc(c.slice(0, i))}</span>${esc(c.slice(i + 1).trim())}${detail}</li>`
        : `<li${me}>${esc(c)}${detail}</li>`;
    }).join("");
    const logos = p.logos.map((l) =>
      `<img data-src="${esc(l.src)}" alt="${esc(l.alt)}" decoding="async">`).join("");

    return `<article class="project slide" data-category="${esc(p.category)}" data-name="${esc(p.title)}" id="project-${esc(p.id)}">
      ${videoHTML(p.vimeo, "", p.title, p.thumbnail, p.crop)}
      <div class="project__meta">
        <div class="project__body">
        <div class="project__head">
          <h3 class="project__title">${esc(p.title)}</h3>
        </div>
        <ul class="project__credits">${credits}</ul>
        ${logos ? `<div class="project__logos">${logos}</div>` : ""}
        </div>
      </div>
    </article>`;
  }

  // Reel come slide dello showcase (dopo i progetti della stessa categoria): una pagina con
  // tutti gli orizzontali e una con tutti i verticali. Colonne e file dipendono da quanti sono.
  function reelSlidesHTML(reels, categories) {
    // per: video della pagina più piena del gruppo, così le pagine dello stesso formato hanno video della stessa misura
    const slide = ({ id: category, label }, group, name, items, kind, per = items.length) => {
      const n = items.length;
      // nome letto dagli screen reader: "label" in projects.json è solo il nome interno del file
      const title = (i) => `${label} reel ${i + 1} of ${n} (${kind === "h" ? "horizontal" : "vertical"})`;
      const many = kind === "h" ? n > 8 : n > 6;
      // orizzontali: fino a 6 per pagina, tre per riga sul computer (video più grandi)
      // verticali: tutti in una pagina; se sono più di 6, due file sul computer
      const cols = kind === "h" ? [many ? 3 : 2, many ? 5 : n <= 6 ? 3 : 4] : [3, many ? Math.ceil(n / 2) : Math.max(5, per)];
      return `<article class="slide slide--reels" data-category="${esc(category)}" data-group="${group}" data-name="${name}">
        <p class="slide__num label"></p>
        <div class="slide__grid slide__grid--${kind}" style="--cm:${cols[0]};--cd:${cols[1]};--rd:${Math.ceil(n / cols[1])}">
          ${items.map((r, i) => videoHTML(r.vimeo, r.hash, title(i), r.poster)).join("")}
        </div>
      </article>`;
    };
    // orizzontali: al massimo 8 per pagina, divisi in parti uguali (video più grandi);
    // verticali: sempre una pagina sola (Social: 11 verticali, poi 12 orizzontali = 6 + 6)
    const pages = (items) => {
      const n = Math.ceil(items.length / 8);
      const size = Math.ceil(items.length / n);
      return Array.from({ length: n }, (_, i) => items.slice(i * size, (i + 1) * size)).filter((p) => p.length);
    };
    // Social: una sola pagina con l'interruttore Vertical / Horizontal e un carosello infinito per
    // formato (vedi setupCarousels); sotto il reel al centro la sua categoria ("tag" in projects.json)
    const carousel = (label, name, items, kind, shown) => {
      const n = items.length;
      const title = (i) => `${label} reel ${i + 1} of ${n} (${kind === "h" ? "horizontal" : "vertical"})`;
      return `<div class="reel-carousel reel-carousel--${kind}" id="reels-${kind}" data-kind="${kind}" role="group" aria-roledescription="carousel" aria-label="${esc(name)}"${shown ? "" : " hidden"}>
          <span class="reel-carousel__sizer" aria-hidden="true"></span>
          <div class="reel-carousel__track">
          ${items.map((r, i) => `<div class="reel-carousel__item">${videoHTML(r.vimeo, r.hash, title(i), r.poster)}${r.tag ? `<p class="reel-carousel__tag label">${esc(r.tag)}</p>` : ""}</div>`).join("")}
          </div>
          <button class="reel-carousel__arrow reel-carousel__arrow--prev" type="button" aria-label="Previous reel">${ARROW("M15 5l-7 7 7 7")}</button>
          <button class="reel-carousel__arrow reel-carousel__arrow--next" type="button" aria-label="Next reel">${ARROW("M9 5l7 7-7 7")}</button>
        </div>`;
    };
    const carouselSlide = ({ id: category, label }, v, h) => `<article class="slide slide--reels slide--carousel" data-category="${esc(category)}" data-group="Reels" data-name="Reels">
        ${v.length && h.length ? `<div class="reel-switch" role="group" aria-label="Reel format">
          <button class="reel-switch__btn label" type="button" aria-pressed="true" aria-controls="reels-v" data-kind="v">Vertical</button>
          <button class="reel-switch__btn label" type="button" aria-pressed="false" aria-controls="reels-h" data-kind="h">Horizontal</button>
        </div>` : ""}
        ${v.length ? carousel(label, "Vertical reels", v, "v", true) : ""}
        ${h.length ? carousel(label, "Horizontal reels", h, "h", !v.length) : ""}
      </article>`;
    return categories.map((category) => {
      const of = (o) => reels.filter((r) => r.category === category.id && r.orientation === o);
      if (category.id === "social") return carouselSlide(category, of("vertical"), of("horizontal"));
      const h = pages(of("horizontal"));
      const v = of("vertical").length ? [of("vertical")] : [];
      const hs = h.map((p, i) => slide(category, "16:9", `Horizontal reels${h.length > 1 ? " " + (i + 1) : ""}`, p, "h"));
      const vs = v.map((p, i) => slide(category, "9:16", `Vertical reels${v.length > 1 ? " " + (i + 1) : ""}`, p, "v", Math.max(...v.map((x) => x.length))));
      // più pagine di orizzontali (Social): prima i verticali, poi gli orizzontali (9:16, 16:9, 16:9);
      // altrimenti prima gli orizzontali e poi i verticali
      if (hs.length > 1) {
        return Array.from({ length: Math.max(hs.length, vs.length) }, (_, i) => (vs[i] || "") + (hs[i] || "")).join("");
      }
      return hs.join("") + vs.join("");
    }).join("");
  }

  /* --- Loghi: stessa altezza "visiva" a prescindere dalle proporzioni ----- */
  // Un logo molto largo con la stessa altezza di uno quadrato sembra enorme:
  // l'altezza scala con la radice delle proporzioni.
  function sizeLogo(img, base, maxFactor = 1.5) {
    const apply = () => {
      const ratio = img.naturalWidth / img.naturalHeight || 1;
      img.style.height = Math.round(Math.min(base * maxFactor, Math.max(base * 0.45, base / Math.sqrt(ratio)))) + "px";
    };
    img.complete && img.naturalWidth ? apply() : img.addEventListener("load", apply, { once: true });
  }

  /* --- Video: caricamento pigro, play/pausa allo scroll, audio al click --- */
  // Tutti i video stanno nello showcase: suona solo la slide attiva (vedi syncPlayback)
  let showcaseInView = false;
  let workCovered = false; // il pannello di Services copre del tutto i lavori
  const videos = new Map(); // elemento .video -> { player, visible }

  // I video dei progetti non partono finché la pagina (e lo showreel) non ha finito di
  // caricarsi: così non rubano banda all'apertura. Un click li carica comunque subito.
  let pageReady = false;
  const pending = new Set();
  window.addEventListener("load", () => setTimeout(() => {
    pageReady = true;
    pending.forEach((el) => loadVideo(el));
    pending.clear();
  }, 1200));

  function loadVideo(el, force = false) {
    if (videos.has(el) || !window.Vimeo) return;
    if (!pageReady && !force) { pending.add(el); return; }
    const hash = el.dataset.hash ? `h=${el.dataset.hash}&` : "";
    const iframe = document.createElement("iframe");
    iframe.src = `https://player.vimeo.com/video/${el.dataset.vimeo}?${hash}background=1&autoplay=1&loop=1&muted=1&autopause=0&playsinline=1&dnt=1`;
    iframe.allow = "autoplay; fullscreen; picture-in-picture";
    iframe.title = el.dataset.title;
    iframe.tabIndex = -1;
    el.prepend(iframe);

    const visible = !!el.closest(".slide.is-active") && showcaseInView && !workCovered && modal.hidden;
    const state = { player: new Vimeo.Player(iframe), visible };
    videos.set(el, state);
    state.player.on("timeupdate", function reveal(d) {
      if (d.seconds > 0.1) { el.classList.add("is-playing"); state.player.off("timeupdate", reveal); }
    });
    // con background=1 il video parte da solo: se intanto è uscito dallo schermo, lo fermo
    state.player.on("play", () => { if (!state.visible) state.player.pause().catch(() => {}); });
  }

  /* --- Player completo: al click il video si apre con audio e controlli ---- */
  const modal = document.createElement("div");
  modal.className = "player-modal";
  modal.hidden = true;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "Video player");
  modal.innerHTML = `<button class="player-modal__close label" type="button">Close
      <svg class="arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button>
    <div class="player-modal__frame"></div>`;
  document.body.appendChild(modal);
  const modalFrame = modal.querySelector(".player-modal__frame");
  let lastFocus = null;
  let modalTimer = 0;

  // Animazione "FLIP": il riquadro del player parte esattamente da dove sta il video
  // nella pagina e si allarga fino alla sua posizione finale (o il contrario in chiusura)
  let openedFrom = null;
  function flip(el, opening) {
    if (reducedMotion) return;
    const from = el.getBoundingClientRect();
    modalFrame.style.transition = "none";
    modalFrame.style.transform = "";
    const to = modalFrame.getBoundingClientRect();
    const t = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    if (opening) {
      modalFrame.style.transform = t;
      modalFrame.getBoundingClientRect(); // applica subito la posizione di partenza
      modalFrame.style.transition = "";
      modalFrame.style.transform = "";
    } else {
      modalFrame.style.transition = "";
      modalFrame.style.transform = t;
    }
  }

  function openPlayer(el) {
    const hash = el.dataset.hash ? `h=${el.dataset.hash}&` : "";
    const title = el.dataset.title;
    track("Video opened", { video: title || "" });
    clearTimeout(modalTimer); // riaperto durante la chiusura: il nuovo video non va svuotato
    modalFrame.classList.toggle("is-vertical", !!el.closest(".slide__grid--v"));
    // la miniatura fa da sfondo al riquadro mentre il player si carica (continuità visiva)
    const poster = el.querySelector(".video__poster");
    modalFrame.style.backgroundImage = poster ? `url("${poster.currentSrc || poster.src}")` : "";
    openedFrom = el;
    modalFrame.innerHTML = `<iframe src="https://player.vimeo.com/video/${el.dataset.vimeo}?${hash}autoplay=1&title=0&byline=0&portrait=0&playsinline=1&dnt=1"
      allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(title)}"></iframe>`;
    // i video di sfondo si fermano mentre il player è aperto
    videos.forEach((state, v) => { state.player.pause().catch(() => {}); setSound(v, false); });
    lastFocus = document.activeElement;
    modal.hidden = false;
    flip(el, true);
    requestAnimationFrame(() => modal.classList.add("is-open"));
    lockScroll("player", true);
    modal.querySelector(".player-modal__close").focus();
  }

  function closePlayer() {
    if (modal.hidden) return;
    modal.classList.remove("is-open");
    lockScroll("player", false);
    if (openedFrom && document.body.contains(openedFrom)) flip(openedFrom, false);
    modalTimer = setTimeout(() => { modal.hidden = true; modalFrame.innerHTML = ""; modalFrame.style.transform = ""; }, 550);
    videos.forEach((state) => { if (state.visible) state.player.play().catch(() => {}); });
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest(".player-modal__close")) closePlayer();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePlayer(); });

  // immagini pigre: data-src (e data-srcset) diventano src quando servono
  function loadImages(root) {
    root.querySelectorAll("img[data-src]").forEach((img) => {
      img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
      if (img.dataset.srcset) { img.srcset = img.dataset.srcset; img.removeAttribute("data-srcset"); }
      img.src = img.dataset.src;
      img.removeAttribute("data-src");
    });
  }

  /* --- Audio sul posto: il pulsante con le barre accende/spegne l'audio ---- */
  function setSound(el, on) {
    el.classList.toggle("is-unmuted", on);
    const btn = el.querySelector(".video__sound");
    if (btn) {
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
    }
    const state = videos.get(el);
    if (!state) return;
    state.player.setVolume(on ? 1 : 0).catch(() => {});
    state.player.setMuted(!on).catch(() => {});
  }

  function toggleSound(el) {
    loadVideo(el, true);
    const on = !el.classList.contains("is-unmuted");
    if (on) videos.forEach((_, other) => { if (other !== el) setSound(other, false); });
    setSound(el, on);
    if (on) videos.get(el)?.player.play().catch(() => {});
    if (on) track("Video sound on", { video: el.dataset.title || "" });
  }

  // Comparsa morbida
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -10% 0px" });

  // servizi, step, about…
  document.querySelectorAll(".reveal").forEach((el) => reducedMotion ? el.classList.add("is-visible") : revealObserver.observe(el));

  // Social: il reel appena lasciato resta sopra gli altri mentre si rimpicciolisce,
  // ma sotto quello nuovo sotto il cursore
  work.addEventListener("pointerout", (e) => {
    const v = e.target.closest('.slide[data-category="social"] .slide__grid .video');
    if (!v || e.pointerType !== "mouse" || v.contains(e.relatedTarget)) return;
    v.classList.add("is-leaving");
    clearTimeout(v._leaveTimer);
    v._leaveTimer = setTimeout(() => v.classList.remove("is-leaving"), 700);
  });

  // Click sul pulsante con le barre = audio sul posto; click sul resto del video = player completo
  work.addEventListener("click", (e) => {
    const v = e.target.closest(".video");
    if (!v) return;
    if (e.target.closest(".video__sound")) toggleSound(v);
    else openPlayer(v);
  });

  /* --- Showcase dei lavori ----------------------------------------------- */
  // Desktop (da 1024 px): la sezione resta ferma e scorrendo la pagina cambia il progetto,
  // con i pallini verticali a sinistra. Telefono e tablet: i progetti scorrono in orizzontale
  // con lo swipe, pallini in orizzontale.
  const desktopMQ = window.matchMedia("(min-width: 1024px)");
  // scorrimento per slide, in altezze di schermo (più corto quando le slide sono tante)
  const stepFor = (n) => (n > 8 ? 0.5 : 0.8);
  let showcase = null, stage = null, dotsNav = null, items = [], activeIndex = -1;
  let stageTop = 0, stageH = 0;

  /* --- Social: caroselli infiniti di reel ---------------------------------- */
  // Una fila continua di reel tutti uguali che scorre piano da sola, senza posizioni fisse.
  // Il centro fa da lente: più un reel si avvicina al centro, più è grande e luminoso, con un
  // passaggio continuo. Si trascina con mouse o dito (con inerzia, si ferma dove lo si lascia),
  // si scorre con il trackpad; frecce e clic su un reel lo portano al centro con un movimento morbido.
  const carousels = new Map(); // elemento .reel-carousel -> stato
  const LENS_MIN = 0.86;        // misura dei reel lontani dal centro (il centrale è 1)
  const LENS_DIM = 0.42;        // velo scuro massimo sui reel lontani
  const DRIFT = 18;             // scorrimento automatico, px al secondo
  const bell = (t) => (t >= 1 ? 0 : (1 + Math.cos(Math.PI * t)) / 2);   // 1 al centro, 0 dal raggio in poi
  function renderCarousel(st) {
    const span = st.w + st.gap;
    const L = span * st.n;
    const R = span * 1.7;                  // raggio della lente
    const edge = st.tw / 2 + st.w;         // oltre: fuori vista, non si tocca
    st.items.forEach((item, i) => {
      let x = (((i * span - st.off) % L) + L) % L;
      if (x > L / 2) x -= L;               // distanza dal centro, in px
      const c = st.cache[i];
      c.x = x;
      const out = Math.abs(x) > edge;
      if (out) { if (c.on !== false) { item.style.visibility = "hidden"; c.on = false; } return; }
      if (c.on !== true) { item.style.visibility = ""; c.on = true; }
      const b = bell(Math.abs(x) / R);
      item.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), 0, 0) scale(${(LENS_MIN + (1 - LENS_MIN) * b).toFixed(4)})`;
      const dim = ((1 - b) * LENS_DIM).toFixed(2);
      if (c.dim !== dim) { item.style.setProperty("--dim", dim); c.dim = dim; }
      const lens = (b * b).toFixed(2);
      if (c.lens !== lens) { item.style.setProperty("--lens", lens); c.lens = lens; }
      const z = String(Math.round(b * 50));
      if (c.z !== z) { item.style.zIndex = z; c.z = z; }
      const center = Math.abs(x) < st.w * 0.3;
      if (c.center !== center) { item.classList.toggle("is-center", center); c.center = center; }
    });
  }
  function layoutCarousel(st) {
    const cw = st.el.clientWidth;
    if (!cw) return;
    const desk = desktopMQ.matches;
    const ar = st.kind === "v" ? 9 / 16 : 16 / 9;
    const maxH = st.el.querySelector(".reel-carousel__sizer").offsetHeight;
    st.gap = desk ? 22 : 12;
    st.cw = cw;
    // computer: circa 5 verticali o 3 orizzontali nella fila; telefono: il centrale più largo
    const fit = st.kind === "v" ? (desk ? cw / 5.4 - st.gap : cw * 0.5) : (desk ? cw / 3.15 - st.gap : cw * 0.72);
    st.w = Math.min(maxH * ar, fit);
    const h = st.w / ar;
    st.el.style.height = Math.round(h) + "px";
    st.items.forEach((item) => { item.style.width = st.w + "px"; item.style.height = h + "px"; });
    // il centro della fila è il centro della pagina, come il titolo sopra (sul computer lo stage è
    // spostato a destra dalla colonna dei pallini): la fila e le frecce si restringono da un lato
    const r = st.el.getBoundingClientRect();
    st.shift = desk ? document.documentElement.clientWidth / 2 - (r.left + r.width / 2) : 0;
    st.tw = cw - 2 * Math.abs(st.shift);
    st.el.style.setProperty("--inset-l", Math.max(0, 2 * st.shift).toFixed(1) + "px");
    st.el.style.setProperty("--inset-r", Math.max(0, -2 * st.shift).toFixed(1) + "px");
    renderCarousel(st);
  }
  // porta il punto "off" al centro con una frenata morbida
  function glideCarousel(st, to) {
    st.vel = 0;
    st.tween = { from: st.off, to, t0: performance.now(), dur: Math.min(900, 520 + Math.abs(to - st.off) * 0.25) };
    st.idleUntil = performance.now() + 2600;
    wakeCarousels();
  }
  // un solo ciclo per i caroselli che si vedono: scorrimento automatico, inerzia, movimenti morbidi
  let carouselLoop = 0;
  const carouselActive = (st) => !st.el.hidden && st.el.closest(".slide.is-active") && showcaseInView && !workCovered && modal.hidden && !document.hidden;
  function wakeCarousels() {
    if (carouselLoop) return;
    let last = performance.now(), lastSync = 0;
    const tick = (now) => {
      const dt = Math.min(50, now - last);
      last = now;
      let any = false;
      carousels.forEach((st) => {
        if (!carouselActive(st)) return;
        any = true;
        if (st.drag) return;   // durante il trascinamento comanda il dito (pointermove)
        if (st.tween) {
          const t = Math.min(1, (now - st.tween.t0) / st.tween.dur);
          st.off = st.tween.from + (st.tween.to - st.tween.from) * (1 - Math.pow(1 - t, 3));
          if (t >= 1) st.tween = null;
        } else if (Math.abs(st.vel) > 0.02) {
          st.off += st.vel * dt;
          st.vel *= Math.pow(0.94, dt / 16.7);
        } else if (!st.hover && now > st.idleUntil && !st.el.querySelector(".video.is-unmuted")) {
          st.off += (DRIFT * dt) / 1000;
        } else return;
        renderCarousel(st);
      });
      // quali reel suonano: qualche volta al secondo, non a ogni fotogramma
      if (now - lastSync > 400) { lastSync = now; syncPlayback(); }
      carouselLoop = any ? requestAnimationFrame(tick) : 0;
    };
    carouselLoop = requestAnimationFrame(tick);
  }
  // reel di un carosello: suona se si vede (computer) o se è quello al centro (telefono).
  // null = video non in un carosello
  function carouselShows(v) {
    const item = v.parentElement;
    if (!item || !item.classList.contains("reel-carousel__item")) return null;
    const st = carousels.get(item.closest(".reel-carousel"));
    if (!st) return null;
    if (st.el.hidden || !st.w) return false;   // il formato non scelto nell'interruttore
    const x = st.cache[st.items.indexOf(item)].x;
    if (x === undefined) return false;
    return desktopMQ.matches ? Math.abs(x) < st.tw / 2 : Math.abs(x) < st.w * 0.5;
  }
  function setupCarousels(root) {
    root.querySelectorAll(".reel-carousel").forEach((el) => {
      const items = [...el.querySelectorAll(".reel-carousel__item")];
      const st = { el, kind: el.dataset.kind, items, n: items.length, off: 0, vel: 0, w: 0, gap: 12, cw: 0, tw: 0, shift: 0,
        tween: null, drag: null, hover: false, idleUntil: 0, cache: items.map(() => ({})) };
      carousels.set(el, st);
      const span = () => st.w + st.gap;
      // frecce: un reel avanti o indietro (dal punto in cui si sta già andando)
      const step = (dir) => glideCarousel(st, (st.tween ? st.tween.to : Math.round(st.off / span()) * span()) + dir * span());
      el.querySelector(".reel-carousel__arrow--prev").addEventListener("click", () => step(-1));
      el.querySelector(".reel-carousel__arrow--next").addEventListener("click", () => step(1));
      el.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
        if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      });
      // col mouse sopra la fila si ferma (per scegliere con calma)
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") st.hover = true; });
      el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { st.hover = false; st.idleUntil = performance.now() + 800; } });
      // trascinamento: la fila segue il dito; al rilascio continua con l'inerzia e rallenta da sola.
      // touch-action: pan-y (CSS) lascia alla pagina lo scroll verticale.
      let dragged = false;
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.target.closest(".reel-carousel__arrow")) return;
        st.tween = null;
        st.vel = 0;
        st.drag = { x: e.clientX, off: st.off, lastX: e.clientX, lastT: performance.now(), v: 0, id: e.pointerId, moved: false };
        dragged = false;
        wakeCarousels();
      });
      el.addEventListener("pointermove", (e) => {
        const d = st.drag;
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x;
        if (!d.moved && Math.abs(dx) > 6) { d.moved = dragged = true; el.setPointerCapture(e.pointerId); el.classList.add("is-dragging"); }
        if (!d.moved) return;
        const now = performance.now();
        const dt = now - d.lastT;
        if (dt >= 12) {
          d.v = d.v * 0.3 + (-(e.clientX - d.lastX) / dt) * 0.7;   // px/ms nel verso della fila
          d.lastX = e.clientX; d.lastT = now;
        }
        st.off = d.off - dx;
        renderCarousel(st);
      });
      const release = (e) => {
        const d = st.drag;
        if (!d || e.pointerId !== d.id) return;
        st.drag = null;
        el.classList.remove("is-dragging");
        if (d.moved) {
          // fermo prima di lasciare: niente slancio
          st.vel = performance.now() - d.lastT > 90 ? 0 : Math.max(-4, Math.min(4, d.v));
          st.idleUntil = performance.now() + 2600;
          setTimeout(() => { dragged = false; }, 0);
        }
      };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      // click: dopo un trascinamento non apre niente; su un reel laterale lo porta al centro;
      // su quello al centro fa quello di sempre (player completo, o audio con il pulsante a barre)
      el.addEventListener("click", (e) => {
        const item = e.target.closest(".reel-carousel__item");
        if (!item) return;
        if (dragged) { e.preventDefault(); e.stopPropagation(); return; }
        const x = st.cache[items.indexOf(item)].x || 0;
        if (Math.abs(x) > st.w * 0.3) { e.preventDefault(); e.stopPropagation(); glideCarousel(st, st.off + x); }
      }, true);
      // trackpad in orizzontale: la fila scorre insieme alle dita (lo scroll verticale resta alla pagina)
      el.addEventListener("wheel", (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        st.tween = null;
        st.vel = 0;
        st.off += e.deltaX;
        st.idleUntil = performance.now() + 2000;
        renderCarousel(st);
      }, { passive: false });
      // misure: quando cambia la larghezza (categoria mostrata, rotazione, finestra)
      let lastW = 0;
      const relayout = () => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; layoutCarousel(st); } };
      if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(el);
      layoutCarousel(st);
    });
    // interruttore Vertical / Horizontal: il formato scelto compare in dissolvenza al posto dell'altro
    root.querySelectorAll(".reel-switch").forEach((sw) => {
      const btns = [...sw.querySelectorAll(".reel-switch__btn")];
      sw.addEventListener("click", (e) => {
        const btn = e.target.closest(".reel-switch__btn");
        if (!btn || btn.getAttribute("aria-pressed") === "true") return;
        btns.forEach((b) => {
          const on = b === btn;
          b.setAttribute("aria-pressed", String(on));
          const el = document.getElementById(b.getAttribute("aria-controls"));
          if (!el) return;
          el.hidden = !on;
          if (on) {
            el.classList.remove("is-entering");
            void el.offsetWidth;   // riparte l'animazione di entrata
            el.classList.add("is-entering");
            const st = carousels.get(el);
            if (st) layoutCarousel(st);
          }
        });
        syncPlayback();
        track("Reel format", { format: btn.dataset.kind === "h" ? "horizontal" : "vertical" });
      });
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wakeCarousels(); });
  }
  // computer: l'interruttore sta accanto al titolo della categoria (riga del foglietto);
  // telefono (dove il foglietto non c'è): sopra il carosello
  function placeReelSwitch() {
    const sw = document.querySelector(".reel-switch");
    const note = showcase && showcase.querySelector(".showcase__note");
    if (!sw || !note) return;
    const home = document.querySelector(".slide--carousel");
    const inNote = desktopMQ.matches && note.dataset.cat === (home && home.dataset.category);
    if (inNote && sw.parentElement !== note) note.insertBefore(sw, note.querySelector(".showcase__note-text"));
    if (!inNote && sw.parentElement !== home && home) home.prepend(sw);
  }
  // l'altezza disponibile sul computer dipende dalla scena: si rimisura quando cambia
  const relayoutCarousels = () => carousels.forEach((st) => layoutCarousel(st));

  function setupShowcase() {
    showcase = list.querySelector(".showcase");
    stage = list.querySelector(".showcase__stage");
    dotsNav = list.querySelector(".showcase__dots");

    dotsNav.addEventListener("click", (e) => {
      const dot = e.target.closest(".showcase__dot");
      if (dot) goToProject(Number(dot.dataset.index));
    });
    // telefono: freccine quasi trasparenti ai lati del video, per far capire che si può fare swipe
    // (si possono anche toccare)
    ["prev", "next"].forEach((dir) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `showcase__swipe showcase__swipe--${dir}`;
      b.setAttribute("aria-label", dir === "prev" ? "Previous project" : "Next project");
      b.innerHTML = ARROW(dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7");
      b.addEventListener("click", () => goToProject(activeIndex + (dir === "prev" ? -1 : 1)));
      showcase.appendChild(b);
    });
    stage.addEventListener("scroll", () => {
      if (desktopMQ.matches) return;
      const i = items.findIndex((p) => Math.abs(p.offsetLeft - stage.scrollLeft) < stage.clientWidth / 2);
      setActive(i);
    }, { passive: true });

    onFrame(updateFromScroll);
    // desktop: quando lo scroll si ferma a metà fra due progetti, la pagina si assesta
    // dolcemente sul progetto più vicino (niente slide "a metà")
    let settleTimer = 0, settling = false;
    window.addEventListener("scroll", () => {
      clearTimeout(settleTimer);
      if (settling || reducedMotion || !desktopMQ.matches || items.length < 2) return;
      settleTimer = setTimeout(settle, 220);
    }, { passive: true });
    function settle() {
      const total = list.offsetHeight - stageH;
      const listTop = list.getBoundingClientRect().top + window.scrollY - stageTop;
      const y = window.scrollY - listTop;
      if (y <= 0 || y >= total) return; // fuori dallo showcase
      const slot = total / items.length;
      const target = listTop + (Math.min(items.length - 1, Math.floor(y / slot)) + 0.5) * slot;
      if (Math.abs(target - window.scrollY) < 4 || Math.abs(target - window.scrollY) > slot * 0.45) return;
      settling = true;
      window.scrollTo({ top: target, behavior: "smooth" });
      setTimeout(() => { settling = false; }, 700);
    }
    onResize(layoutShowcase);
    onResize(() => requestAnimationFrame(measureNote));
    desktopMQ.addEventListener("change", () => { placeReelSwitch(); layoutShowcase(); activeIndex = -1; setActive(0); updateFromScroll(); });

    // video in pausa quando lo showcase non è sullo schermo
    new IntersectionObserver(([e]) => { showcaseInView = e.isIntersecting; syncPlayback(); }, { threshold: 0.2 }).observe(showcase);
  }

  function buildShowcase() {
    items = [...stage.querySelectorAll(".slide:not([hidden])")];
    list.hidden = items.length === 0;
    // pallini per gruppo (progetti, reel 16:9, reel 9:16); le pagine dei reel mostrano solo il formato
    const groups = {};
    items.forEach((p) => { const g = p.dataset.group || ""; (groups[g] = groups[g] || []).push(p); });
    dotsNav.innerHTML = items.map((p, i) => {
      const g = p.dataset.group || "";
      const k = groups[g].indexOf(p);
      const label = p.querySelector(".slide__num");
      if (label) label.textContent = g;
      const cls = g === "9:16" ? " showcase__dot--tall" : "";
      const first = k === 0 && i > 0 ? " is-group-start" : "";
      return `<button class="showcase__dot${cls}${first}" type="button" data-index="${i}" aria-label="${esc(p.dataset.name)} (${i + 1} of ${items.length})"></button>`;
    }).join("");
    stage.scrollLeft = 0;
    if (slideResize) { slideResize.disconnect(); items.forEach((p) => slideResize.observe(p)); }
    layoutShowcase();
    activeIndex = -1;
    setActive(0);
  }

  function layoutShowcase() {
    if (!showcase) return;
    if (desktopMQ.matches && items.length) {
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 90;
      stageTop = navH - 1 + document.getElementById("filters").offsetHeight;
      stageH = window.innerHeight - stageTop;
      work.style.setProperty("--stage-top", stageTop + "px");
      work.style.setProperty("--stage-h", stageH + "px");
      list.style.height = stageH + (items.length - 1) * window.innerHeight * stepFor(items.length) + "px";
      stage.style.height = "";
      relayoutCarousels();
    } else {
      list.style.height = "";
      fitStage();
    }
  }

  function updateFromScroll() {
    if (!desktopMQ.matches || !items.length) return;
    const total = list.offsetHeight - stageH;
    if (total <= 0) { setActive(0); return; }
    const p = Math.min(0.9999, Math.max(0, (stageTop - list.getBoundingClientRect().top) / total));
    setActive(Math.floor(p * items.length));
  }

  function goToProject(i) {
    const behavior = reducedMotion ? "auto" : "smooth";
    if (desktopMQ.matches) {
      const total = list.offsetHeight - stageH;
      const listTop = list.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: listTop - stageTop + ((i + 0.5) / items.length) * total, behavior });
    } else {
      stage.scrollTo({ left: items[i].offsetLeft, behavior });
    }
  }

  // telefono: lo stage è alto quanto la slide più alta della categoria e non cambia durante
  // lo swipe (un'altezza che cambia faceva saltare la pagina e scorrere il carosello in verticale)
  function fitStage() {
    if (desktopMQ.matches || !items.length) return;
    stage.style.height = Math.max(...items.map((p) => p.offsetHeight)) + "px";
    placeSwipe();
  }
  // freccine dello swipe: all'altezza del centro del video della slide attiva; spente ai due capi
  function placeSwipe() {
    if (!showcase || desktopMQ.matches) return;
    const active = items[Math.max(0, activeIndex)];
    const v = active && (active.querySelector(".slide__grid") || active.querySelector(".video"));
    if (!v) return;
    const y = v.getBoundingClientRect().top - showcase.getBoundingClientRect().top + v.offsetHeight / 2;
    showcase.style.setProperty("--swipe-y", Math.round(y) + "px");
    showcase.classList.toggle("is-first", activeIndex <= 0);
    showcase.classList.toggle("is-last", activeIndex >= items.length - 1);
    showcase.classList.toggle("is-single", items.length < 2);
    showcase.classList.toggle("is-carousel", !!active && active.classList.contains("slide--carousel"));
  }
  // le slide cambiano altezza quando arrivano loghi e font: lo stage le segue
  const slideResize = "ResizeObserver" in window ? new ResizeObserver(() => fitStage()) : null;

  function setActive(i) {
    if (!items.length) {
      // categoria senza slide (Photo): nessun progetto attivo, tutti i video in pausa
      activeIndex = -1;
      stage.querySelectorAll(".slide.is-active").forEach((p) => p.classList.remove("is-active"));
      videos.forEach((s) => { s.visible = false; s.player.pause().catch(() => {}); });
      return;
    }
    i = Math.max(0, Math.min(items.length - 1, i));
    if (i === activeIndex) return;
    activeIndex = i;
    // anche le slide nascoste (altre categorie) perdono lo stato attivo: niente schede sovrapposte
    stage.querySelectorAll(".slide").forEach((p) => p.classList.toggle("is-active", p === items[i]));
    // il foglietto sa quale progetto è in primo piano (prove di stile su un singolo progetto)
    const note = showcase.querySelector(".showcase__note");
    if (note) note.dataset.project = items[i].id || "";
    dotsNav.querySelectorAll(".showcase__dot").forEach((d, j) => d.setAttribute("aria-current", String(j === i)));
    // immagini del progetto attivo e del successivo
    loadImages(items[i]);
    if (items[i + 1]) loadImages(items[i + 1]);
    syncPlayback();
    placeSwipe();
  }

  // solo il video del progetto attivo è in riproduzione; il successivo si prepara
  // (non le pagine dei reel: fino a 15 player caricati per chi magari non ci arriva mai).
  // Telefono e tablet: i reel restano miniature, senza player di sfondo (15 insieme pesano
  // troppo su rete mobile e batteria); il tocco apre il video completo.
  const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 60));
  function syncPlayback() {
    if (carousels.size) wakeCarousels();
    items.forEach((p, j) => p.querySelectorAll(".video").forEach((v) => {
      const inCarousel = carouselShows(v);
      const play = j === activeIndex && showcaseInView && !workCovered && modal.hidden && inCarousel !== false;
      const reels = p.classList.contains("slide--reels");
      // caroselli: si caricano solo i reel che si vedono; griglie di reel: niente player sul telefono
      // (nei caroselli il player nuovo si crea quando il browser è libero: non interrompe lo scorrimento)
      if (inCarousel !== null) { if (play && !videos.has(v)) idle(() => loadVideo(v)); }
      else if (!(reels && !desktopMQ.matches) && (play || (j === activeIndex + 1 && !reels))) loadVideo(v);
      const s = videos.get(v);
      if (!s) return;
      s.visible = play;
      if (play) s.player.play().catch(() => {});
      else {
        s.player.pause().catch(() => {});
        if (v.classList.contains("is-unmuted")) setSound(v, false);
      }
    }));
  }

  /* --- Filtri ------------------------------------------------------------ */
  // la linea sotto il filtro attivo scivola fino al nuovo filtro
  // center = true solo quando si sceglie un filtro: la barra scorre per mostrarlo al centro.
  // Al ridimensionamento (anche la barra degli indirizzi del telefono che compare/scompare
  // mentre si scorre) si sposta solo la linea, senza far saltare la barra sotto il dito.
  function moveIndicator(center) {
    const bar = filterList.querySelector(".filters__indicator");
    const active = filterList.querySelector('.filter[aria-pressed="true"]');
    if (!bar || !active) return;
    bar.style.width = active.offsetWidth + "px";
    bar.style.height = active.offsetHeight + "px";
    bar.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    if (center !== true) return;
    const left = active.offsetLeft - (filterList.clientWidth - active.offsetWidth) / 2;
    filterList.scrollTo({ left: Math.max(0, left), behavior: reducedMotion ? "auto" : "smooth" });
  }
  let data = null;
  let openCategory = null;   // impostata quando arrivano i progetti

  // Telefono: il testo della categoria è tagliato a due righe (CSS) e "Read more" lo apre.
  // Il pulsante compare solo se il testo è davvero tagliato.
  const introMore = document.getElementById("work-intro-more");
  function clampIntro(open) {
    intro.classList.toggle("is-clamped", !open);
    introMore.setAttribute("aria-expanded", String(open));
    introMore.textContent = open ? "Show less" : "Read more";
    introMore.hidden = !open && intro.scrollHeight <= intro.clientHeight + 1;
  }
  const introOpen = () => introMore.getAttribute("aria-expanded") === "true";
  introMore.addEventListener("click", () => clampIntro(!introOpen()));
  let introWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === introWidth) return; // solo la barra degli indirizzi: il testo non cambia
    introWidth = window.innerWidth;
    if (!introOpen()) clampIntro(false);
  });
  if (document.fonts) document.fonts.ready.then(() => { if (!introOpen()) clampIntro(false); });

  // foglietto con la descrizione della categoria (computer): uno solo, fisso in alto a sinistra
  // nello showcase; cambia solo il testo. La sua altezza (--note-h) sposta sotto scheda e pallini.
  function updateNote(category) {
    document.querySelectorAll(".showcase__note").forEach((note) => {
      note.querySelector(".showcase__note-label").textContent = category ? category.label : "";
      note.querySelector(".showcase__note-text").textContent = category ? category.intro : "";
      note.hidden = !category || !category.intro;
      note.dataset.cat = category ? category.id : "";
    });
    placeReelSwitch();
    measureNote();
  }
  function measureNote() {
    const note = showcase && showcase.querySelector(".showcase__note");
    if (!note) return;
    // reel (Social): foglietto centrato sopra la griglia, che usa tutta la larghezza
    const slide = stage && stage.querySelector(".slide:not([hidden])");
    showcase.classList.toggle("is-reels", !!slide && slide.classList.contains("slide--reels"));
    showcase.style.setProperty("--note-h", (note.hidden ? 0 : note.offsetHeight) + "px");
    relayoutCarousels();   // lo spazio sotto il foglietto cambia l'altezza dei caroselli
    // progetti: il foglietto parte all'altezza del bordo alto del video
    // (offsetTop ignora gli effetti di entrata delle slide)
    const media = slide && !showcase.classList.contains("is-reels") && slide.querySelector(":scope > .video");
    if (!media || !desktopMQ.matches) { showcase.style.removeProperty("--note-top"); showcase.style.removeProperty("--media-gap"); return; }
    let y = 0, el = media;
    while (el && el !== showcase) { y += el.offsetTop; el = el.offsetParent; }
    showcase.style.setProperty("--note-top", Math.round(y) + "px");
    // in orizzontale segue la colonna della scheda (scheda e video sono centrati nella pagina)
    const meta = slide.querySelector(".project__meta");
    if (meta) {
      let x = 0, m = meta;
      while (m && m !== showcase) { x += m.offsetLeft; m = m.offsetParent; }
      showcase.style.setProperty("--note-left", Math.round(x) + "px");
    }
    // e scheda e pallini finiscono dove finisce il video
    showcase.style.setProperty("--media-gap", Math.max(0, Math.round(showcase.offsetHeight - y - media.offsetHeight)) + "px");
  }
  onResize(measureNote);

  function applyFilter(cat, animate) {
    filterList.querySelectorAll(".filter").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === cat)));
    moveIndicator(true);

    const swap = () => {
      list.querySelectorAll(".slide").forEach((p) => { p.hidden = p.dataset.category !== cat; });
      buildShowcase();
      const category = data.categories.find((c) => c.id === cat);
      intro.textContent = category ? category.intro : "";
      updateNote(category);
      requestAnimationFrame(measureNote);   // dopo l'impaginazione delle slide della categoria
      clampIntro(false);
      if (photoBox) photoBox.hidden = cat !== "photo";
      if (alsoBox) alsoBox.hidden = cat !== "startup";
    };

    if (!animate || reducedMotion) { swap(); return; }
    work.classList.add("is-filtering");
    setTimeout(() => {
      swap();
      // se si era già scesi nella lista, riparto dall'inizio dei lavori filtrati
      // sotto menu e barra delle categorie (non sotto il solo menu: la barra copriva l'inizio)
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h"));
      const barH = document.getElementById("filters").offsetHeight;
      const listTop = work.querySelector(".section-head").getBoundingClientRect().bottom + window.scrollY + 24 - navH - barH;
      if (window.scrollY > listTop) window.scrollTo({ top: listTop, behavior: "auto" });
      requestAnimationFrame(() => work.classList.remove("is-filtering"));
    }, 450);
  }

  // Start-up: loghi delle altre startup, alla stessa altezza visiva di quelli dei progetti
  const alsoBox = document.getElementById("work-also");
  if (alsoBox) alsoBox.querySelectorAll("img").forEach((img) => sizeLogo(img, window.matchMedia("(min-width: 768px)").matches ? 56 : 40));

  /* --- Foto e stills: tre file che scorrono in orizzontale con la pagina -- */
  const photoBox = document.getElementById("photo-box");
  const photoWall = document.getElementById("photo-wall");
  const ROWS = 3;

  function buildPhotoWall(photos) {
    if (!photoWall || !photos.length) return;
    const rows = Array.from({ length: ROWS }, () => []);
    photos.forEach((ph, i) => rows[i % ROWS].push(
      `<button class="photo__item" type="button" data-index="${i}" aria-label="${esc(ph.project)}: view larger">
        <img data-src="${esc(ph.src)}" width="${ph.size[0]}" height="${ph.size[1]}" alt="${esc(ph.project)} – still" decoding="async" draggable="false">
        <span class="photo__caption label">${esc(ph.project)}</span>
      </button>`));
    photoWall.innerHTML = rows.map((r) => `<div class="photo__row">${r.join("")}</div>`).join("");
    if (reducedMotion) photoWall.classList.add("is-static");

    // le immagini si scaricano quando la sezione si avvicina
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      loadImages(photoWall);
    }, { rootMargin: "100% 0px 100% 0px" });
    near.observe(photoWall);

    // file alterne: una verso sinistra, una verso destra, a velocità più bassa dello scroll
    const rowEls = [...photoWall.querySelectorAll(".photo__row")];
    let wallInView = false;
    // quando la sezione dei lavori si ferma (sticky) la parete non si sposta più sullo schermo: lo
    // scroll fatto nel frattempo (extra) viene sommato, così le file continuano a scorrere
    let lastY = window.scrollY, lastTop = null, extra = 0;
    const drift = () => {
      if (photoBox && photoBox.hidden) { lastTop = null; extra = 0; return; }
      const r = photoWall.getBoundingClientRect();
      const y = window.scrollY;
      if (lastTop !== null) {
        const dy = y - lastY, dt = r.top - lastTop;
        if (Math.abs(dy) > 0.5 && Math.abs(dt) < 0.5) extra = Math.max(0, extra + dy);
      }
      lastY = y;
      lastTop = r.top;
      if (!wallInView) return;
      const vh = viewH();
      const top = r.top - extra;
      const p = Math.min(1, Math.max(0, (vh - top) / (vh + r.height)));
      rowEls.forEach((row, i) => {
        const travel = Math.min(Math.max(0, row.scrollWidth - photoWall.clientWidth), (vh + r.height) * 0.45);
        const x = i % 2 ? -travel * (1 - p) : -travel * p;
        row.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      });
    };
    if (!reducedMotion) {
      new IntersectionObserver(([e]) => { wallInView = e.isIntersecting; drift(); }).observe(photoWall);
      onFrame(drift);
    }

    photoWall.addEventListener("click", (e) => {
      const item = e.target.closest(".photo__item");
      if (item) openLightbox(photos, Number(item.dataset.index));
    });
  }

  /* --- Visualizzatore foto (lightbox) ------------------------------------ */
  const lightbox = document.createElement("div");
  lightbox.className = "lightbox";
  lightbox.hidden = true;
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Photo viewer");
  lightbox.innerHTML = `<button class="lightbox__close label" type="button">Close
      <svg class="arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button>
    <button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Previous photo">${ARROW("M15 5l-7 7 7 7")}</button>
    <figure class="lightbox__figure"><img alt=""><figcaption class="lightbox__caption label"></figcaption></figure>
    <button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Next photo">${ARROW("M9 5l7 7-7 7")}</button>`;
  document.body.appendChild(lightbox);
  const lbImg = lightbox.querySelector("img");
  const lbCaption = lightbox.querySelector(".lightbox__caption");
  let lbPhotos = [], lbIndex = 0, lbFocus = null, lbTimer = 0;

  function showPhoto(i) {
    const n = lbPhotos.length;
    lbIndex = (i + n) % n;
    const ph = lbPhotos[lbIndex];
    lbImg.classList.remove("is-loaded");
    lbImg.onload = () => lbImg.classList.add("is-loaded");
    lbImg.src = ph.src;
    lbImg.alt = `${ph.project} – still`;
    lbCaption.textContent = `${ph.project} — ${String(lbIndex + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
    // la foto successiva è già pronta
    new Image().src = lbPhotos[(lbIndex + 1) % n].src;
  }

  function openLightbox(photos, i) {
    track("Photo opened", { project: photos[i] ? photos[i].project : "" });
    lbPhotos = photos;
    lbFocus = document.activeElement;
    showPhoto(i);
    clearTimeout(lbTimer);
    lightbox.hidden = false;
    requestAnimationFrame(() => lightbox.classList.add("is-open"));
    lockScroll("lightbox", true);
    lightbox.querySelector(".lightbox__close").focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.classList.remove("is-open");
    lockScroll("lightbox", false);
    lbTimer = setTimeout(() => { lightbox.hidden = true; }, 400);
    if (lbFocus) lbFocus.focus({ preventScroll: true });
  }

  lightbox.addEventListener("click", (e) => {
    if (e.target.closest(".lightbox__nav--prev")) showPhoto(lbIndex - 1);
    else if (e.target.closest(".lightbox__nav--next")) showPhoto(lbIndex + 1);
    else if (!e.target.closest(".lightbox__figure img")) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") showPhoto(lbIndex - 1);
    if (e.key === "ArrowRight") showPhoto(lbIndex + 1);
  });
  // swipe sul telefono
  let swipeX = null;
  lightbox.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
  lightbox.addEventListener("pointerup", (e) => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 50) showPhoto(lbIndex + (dx < 0 ? 1 : -1));
  });

  /* --- Carosello loghi clienti ------------------------------------------ */
  const tracks = [...document.querySelectorAll(".clients__track")];
  if (tracks.length) {
    const logoBase = window.matchMedia("(min-width: 768px)").matches ? 78 : 54;
    tracks.forEach((t) => {
      // quattro copie di ogni fila: metà fila (due copie) è sempre più larga dello schermo,
      // e scorrendo di metà fila (vedi @keyframes marquee) il giro è continuo
      const originals = [...t.children];
      for (let n = 0; n < 3; n++) {
        originals.forEach((li) => {
          const copy = li.cloneNode(true);
          copy.setAttribute("aria-hidden", "true");
          copy.querySelector("img").alt = "";
          // le copie non entrano nel giro del tasto Tab: ogni sito si raggiunge una volta sola
          const a = copy.querySelector("a");
          if (a) a.tabIndex = -1;
          t.appendChild(copy);
        });
      }
      // fascia sottile: anche i loghi verticali non superano ~1,1 volte la base
      t.querySelectorAll("img").forEach((img) => sizeLogo(img, logoBase, 1.1));
    });
    // velocità costante (~35 px/s) qualunque sia la larghezza dei loghi
    const setSpeed = () => tracks.forEach((t) => t.style.setProperty("--marquee-duration", (t.scrollWidth / 2 / 35) + "s"));
    // i loghi si scaricano solo quando la fascia si avvicina; poi si ricalcola la velocità
    const logosObserver = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      logosObserver.disconnect();
      const imgs = tracks.flatMap((t) => [...t.querySelectorAll("img[data-src]")]);
      Promise.all(imgs.map((img) => new Promise((done) => {
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        img.src = img.dataset.src;
        img.removeAttribute("data-src");
      }))).then(setSpeed);
    }, { rootMargin: "100% 0px 100% 0px" });
    logosObserver.observe(tracks[0]);
    // il carosello segue lo scroll: scorrendo i loghi accelerano (verso il basso nel loro verso,
    // verso l'alto al contrario), poi tornano piano alla velocità normale
    if (!reducedMotion && "getAnimations" in Element.prototype) {
      let rate = 1, lastY = window.scrollY, lastT = performance.now(), boost = 0, running = false, onScreen = false;
      const spin = (t) => {
        const dt = Math.max(1, t - lastT);
        const y = window.scrollY;
        const v = (y - lastY) / dt;           // px al millisecondo, con il segno
        lastY = y; lastT = t;
        boost += (Math.max(-6, Math.min(6, v * 2.2)) - boost) * 0.15;
        const target = 1 + boost;
        rate += (target - rate) * 0.2;
        if (Math.abs(rate) < 0.2) rate = rate < 0 ? -0.2 : 0.2;   // mai fermo del tutto
        tracks.forEach((tr) => tr.getAnimations().forEach((a) => { a.playbackRate = rate; }));
        if (onScreen || Math.abs(rate - 1) > 0.01) requestAnimationFrame(spin);
        else running = false;
      };
      new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen && !running) { running = true; lastY = window.scrollY; lastT = performance.now(); requestAnimationFrame(spin); }
      }).observe(tracks[0].parentElement);
    }
    // col mouse sopra un logo con il link: etichetta gialla "Visit website" che segue il puntatore
    // (il carosello intanto si ferma, vedi CSS)
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const marquee = document.querySelector(".clients__marquee");
      const tag = document.createElement("span");
      tag.className = "cursor-tag";
      tag.setAttribute("aria-hidden", "true");
      tag.textContent = "Visit website";
      document.body.appendChild(tag);
      // anche sui loghi delle startup nella categoria Start-up
      [marquee, document.getElementById("work-also")].filter(Boolean).forEach((area) => {
        area.addEventListener("pointermove", (e) => {
          tag.classList.toggle("is-visible", !!e.target.closest(".clients__link, .work__also-link"));
          tag.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY + 18}px, 0)`;
        });
        area.addEventListener("pointerleave", () => tag.classList.remove("is-visible"));
      });
    }
    // fuori dallo schermo l'animazione si ferma
    new IntersectionObserver(([e]) => tracks.forEach((t) => t.classList.toggle("is-paused", !e.isIntersecting))).observe(tracks[0]);
  }

  /* --- Form di contatto: invio diretto con Web3Forms --------------------- */
  // Il messaggio passa da web3forms.com, che lo inoltra per email (vedi privacy.html).
  // La chiave è pubblica per natura: identifica solo la casella di destinazione.
  // Se l'invio fallisce (o la chiave è vuota) si apre l'app di posta con il messaggio già scritto.
  const WEB3FORMS_KEY = "e4b78b84-0fa2-4cbc-a929-d1050e0f663c";

  // Domini email più comuni: se il visitatore ne scrive uno quasi uguale (gmial.com, hotmial.com,
  // gmail.con…) il form propone la correzione, così la risposta non finisce a un indirizzo sbagliato
  const COMMON_DOMAINS = [
    "gmail.com", "googlemail.com", "hotmail.com", "hotmail.it", "hotmail.ch", "outlook.com", "live.com",
    "msn.com", "yahoo.com", "yahoo.it", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com",
    "gmx.ch", "gmx.net", "gmx.de", "bluewin.ch", "sunrise.ch", "hispeed.ch", "web.de", "libero.it",
  ];
  // distanza fra due parole contando anche le lettere scambiate di posto (ia/ai)
  function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }
  // indirizzo corretto da proporre, oppure null (dominio già giusto, sconosciuto o ambiguo)
  function suggestEmail(email) {
    const at = email.lastIndexOf("@");
    if (at < 1) return null;
    const domain = email.slice(at + 1).toLowerCase();
    if (!domain || COMMON_DOMAINS.includes(domain)) return null;
    // domini corti: solo un errore di battitura (gmx.at non deve diventare gmx.ch)
    const max = domain.length >= 9 ? 2 : 1;
    const ranked = COMMON_DOMAINS.map((c) => [c, editDistance(domain, c)]).sort((x, y) => x[1] - y[1]);
    const [best, dist] = ranked[0];
    if (dist > max || ranked[1][1] === dist) return null;
    return email.slice(0, at + 1) + best;
  }

  const brief = document.getElementById("brief-form");
  if (brief) {
    const status = document.getElementById("brief-status");
    const hint = document.getElementById("email-hint");
    const done = document.getElementById("brief-done");
    const doneTitle = done.querySelector(".brief-done__title");
    // invio riuscito: il form lascia il posto alla conferma, alta quanto lui (la pagina non salta)
    function showDone(name, email) {
      done.style.minHeight = brief.offsetHeight + "px";
      doneTitle.textContent = `Thanks, ${name.split(/\s+/)[0]}!`;
      done.querySelector(".brief-done__email").textContent = email;
      brief.hidden = true;
      done.hidden = false;
      doneTitle.focus({ preventScroll: true });
    }
    // "Send another message": torna il form vuoto
    done.querySelector(".brief-done__again").addEventListener("click", () => {
      done.hidden = true;
      brief.hidden = false;
      brief.classList.remove("is-swapped-in");
      void brief.offsetWidth; // riavvia la dissolvenza
      brief.classList.add("is-swapped-in");
      brief.elements.name.focus({ preventScroll: true });
    });
    const emailField = brief.elements.email;
    // quando la proposta è stata mostrata all'invio, il secondo "Send" manda l'indirizzo così com'è
    let typoChecked = false;
    function showHint() {
      const suggestion = suggestEmail(emailField.value.trim());
      hint.textContent = "";
      typoChecked = false;
      if (!suggestion) return null;
      const fix = document.createElement("button");
      fix.type = "button";
      fix.textContent = suggestion;
      fix.addEventListener("click", () => {
        emailField.value = suggestion;
        hint.textContent = "";
        emailField.focus();
      });
      hint.append("Did you mean ", fix, "?");
      return suggestion;
    }
    emailField.addEventListener("blur", showHint);
    emailField.addEventListener("input", () => { hint.textContent = ""; typoChecked = false; });
    brief.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = brief.elements;
      const checks = [
        [f.name, f.name.value.trim() !== ""],
        [f.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())],
        [f.message, f.message.value.trim() !== ""],
        [f.consent.closest("label"), f.consent.checked],
      ];
      checks.forEach(([el, ok]) => el.classList.toggle("is-invalid", !ok));
      const firstBad = checks.find(([, ok]) => !ok);
      if (firstBad) {
        status.textContent = "Please fill in your name, a valid email, your project and accept the privacy policy.";
        (firstBad[0].matches("label") ? f.consent : firstBad[0]).focus();
        return;
      }
      // possibile errore nel dominio: si ferma una volta sola, poi invia comunque
      if (!typoChecked && (hint.textContent || showHint())) {
        typoChecked = true;
        status.textContent = "Please check your email address above. If it's correct, press Send again.";
        emailField.focus();
        return;
      }
      const v = (k) => f[k].value.trim();
      const subject = `Project brief${v("company") ? " – " + v("company") : ""}${v("service") ? " (" + v("service") + ")" : ""}`;
      // le righe facoltative vuote vengono saltate; la riga vuota separa i dati dal messaggio
      const body = [
        `Name: ${v("name")}`,
        `Email: ${v("email")}`,
        v("company") ? `Company / brand: ${v("company")}` : null,
        v("service") ? `What I need: ${v("service")}` : null,
        "",
        v("message"),
      ].filter((line) => line !== null).join("\n");
      const mailto = () => {
        window.location.href = `mailto:fainmatteo.video@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        status.textContent = "Your email app should open with the brief ready to send. If nothing happens, write to fainmatteo.video@gmail.com.";
      };
      if (!WEB3FORMS_KEY) { mailto(); return; }

      // invio diretto
      const button = brief.querySelector(".brief__submit");
      button.disabled = true;
      button.textContent = "Sending…";
      status.textContent = "";
      // FormData: richiesta "semplice", senza la verifica preliminare (preflight) del browser
      const payload = new FormData();
      Object.entries({
        access_key: WEB3FORMS_KEY,
        subject,
        from_name: v("name"),
        email: v("email"),
        company: v("company"),
        service: v("service"),
        message: v("message"),
      }).forEach(([k, val]) => payload.append(k, val));
      if (f.botcheck.checked) payload.append("botcheck", "on"); // casella trappola: la spuntano solo i bot
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: payload,
      })
        .then((r) => r.json())
        .then((res) => {
          if (!res.success) throw new Error(res.message);
          // l'indirizzo in chiaro: il visitatore lo rilegge e, se è sbagliato, se ne accorge subito
          showDone(v("name"), v("email"));
          track("Form sent");
          brief.reset();
          markEmpty();
          hint.textContent = "";
          typoChecked = false;
          status.textContent = "";
        })
        .catch(() => {
          status.textContent = "Sending failed. Your email app will open instead.";
          mailto();
        })
        .finally(() => {
          button.disabled = false;
          button.textContent = "Send";
        });
    });
    const service = brief.elements.service;
    const markEmpty = () => service.classList.toggle("is-empty", service.value === "");
    service.addEventListener("change", markEmpty);
    markEmpty();
    // l'errore sparisce appena il campo viene corretto
    brief.addEventListener("input", (e) => e.target.classList.remove("is-invalid"));
    brief.addEventListener("change", (e) => { if (e.target.name === "consent") e.target.closest("label").classList.remove("is-invalid"); });
  }

  // no-cache: il browser controlla sempre se projects.json è cambiato (nuovi progetti visibili subito)
  fetch("projects.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((json) => {
      data = json;
      filterList.innerHTML =
        data.categories.map((c) =>
          `<button class="filter label" data-filter="${esc(c.id)}" aria-pressed="false">${esc(c.label)}</button>`).join("");
      const indicator = document.createElement("span");
      indicator.className = "filters__indicator";
      indicator.setAttribute("aria-hidden", "true");
      filterList.appendChild(indicator);
      filterList.classList.add("has-indicator");
      // solo i cambi di larghezza contano (la barra degli indirizzi cambia solo l'altezza)
      let lastWidth = window.innerWidth;
      window.addEventListener("resize", () => {
        if (window.innerWidth === lastWidth) return;
        lastWidth = window.innerWidth;
        moveIndicator();
      });
      if (document.fonts) document.fonts.ready.then(() => moveIndicator());
      // sfumatura ai bordi quando ci sono altre categorie oltre lo schermo
      const fadeEdges = () => {
        const max = filterList.scrollWidth - filterList.clientWidth;
        filterList.classList.toggle("is-cut-left", filterList.scrollLeft > 4);
        filterList.classList.toggle("is-cut-right", filterList.scrollLeft < max - 4);
      };
      filterList.addEventListener("scroll", fadeEdges, { passive: true });
      onResize(fadeEdges);
      fadeEdges();
      // telefono: finché non la si tocca, la barra scorre piano verso destra e poi torna indietro,
      // così si capisce che ci sono altre categorie. Si ferma per sempre al primo tocco.
      if (!reducedMotion && window.matchMedia("(hover: none), (max-width: 767px)").matches) {
        const SPEED = 14;   // px al secondo
        const PAUSE = 1800; // ms di sosta a ogni capo
        let stopped = false, visible = false, dir = 1, pos = filterList.scrollLeft, last = 0, waitUntil = 0;
        const stop = () => { stopped = true; };
        ["pointerdown", "touchstart", "wheel"].forEach((ev) => filterList.addEventListener(ev, stop, { once: true, passive: true }));
        const drift = (t) => {
          if (stopped || !visible) { last = 0; return; }
          const max = filterList.scrollWidth - filterList.clientWidth;
          if (max > 8 && t >= waitUntil) {
            const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
            pos = Math.min(max, Math.max(0, pos + dir * SPEED * dt));
            filterList.scrollLeft = pos;
            if (pos >= max || pos <= 0) { dir = -dir; waitUntil = t + PAUSE; }
          }
          last = t;
          requestAnimationFrame(drift);
        };
        new IntersectionObserver(([e]) => {
          const was = visible;
          visible = e.isIntersecting;
          if (visible && !was && !stopped) { pos = filterList.scrollLeft; waitUntil = performance.now() + 900; requestAnimationFrame(drift); }
        }).observe(filterList);
      }
      filterList.addEventListener("click", (e) => {
        const b = e.target.closest(".filter");
        if (b && b.getAttribute("aria-pressed") !== "true") {
          applyFilter(b.dataset.filter, true);
          history.replaceState(null, "", "#" + b.dataset.filter);
          track("Category", { category: b.dataset.filter });
        }
      });

      // la barra si ferma sotto il menu: compare il fondo sfocato
      const filtersBox = document.getElementById("filters");
      // alla fine dei lavori la barra si dissolve: inizia quando ciò che segue l'ultimo video
      // ("Also worked with" o "Let's talk") entra dal basso ed è sparita prima che i lavori si
      // fermino (lì "Let's talk" resta a circa tre quarti dello schermo)
      const cta = document.querySelector(".work__cta");
      const also = document.getElementById("work-also");
      if (filtersBox) onFrame(() => {
        const stuck = filtersBox.getBoundingClientRect().top <= nav.offsetHeight + 1;
        filtersBox.classList.toggle("is-stuck", stuck);
        work.classList.toggle("has-stuck-filters", stuck);
        const end = also && !also.hidden ? also : cta;
        if (!end) return;
        const vh = viewH();
        const top = end.getBoundingClientRect().top;
        // la barra sale via quando ciò che segue l'ultimo video è entrato di un buon tratto
        filtersBox.classList.toggle("is-leaving", top < vh * 0.92);
      });

      list.innerHTML = `<div class="showcase">
          <nav class="showcase__dots" aria-label="Projects"></nav>
          <aside class="showcase__note"><p class="showcase__note-label label"></p><p class="showcase__note-text"></p></aside>
          <div class="showcase__stage">${data.projects.map(projectHTML).join("")}${reelSlidesHTML(data.reels, data.categories)}</div>
        </div>`;
      setupShowcase();
      setupCarousels(list);
      buildPhotoWall(data.photos || []);
      const projectLogoBase = window.matchMedia("(min-width: 768px)").matches ? 60 : 40;
      list.querySelectorAll(".project__logos img").forEach((img) => sizeLogo(img, projectLogoBase));
      // un indirizzo come fainmatteo.com/#documentary apre i lavori con quel filtro attivo
      const isCategory = (id) => data.categories.some((c) => c.id === id);
      // apre subito i lavori con una categoria (usato dal sottomenu del telefono, dentro lo stacco a nero)
      openCategory = (id) => {
        track("Category", { category: id });
        applyFilter(id, false);
        history.replaceState(null, "", "#" + id);
        work.scrollIntoView({ behavior: "auto" });
      };
      // sottomenu "Work" del menu del telefono: le stesse categorie dei filtri
      const menuWork = document.getElementById("menu-work");
      if (menuWork) menuWork.innerHTML = data.categories.map((c) => `<a href="#${esc(c.id)}">${esc(c.label)}</a>`).join("");
      const goToWork = () => requestAnimationFrame(() => work.scrollIntoView({ behavior: "auto" }));
      const fromHash = location.hash.slice(1);
      applyFilter(isCategory(fromHash) ? fromHash : data.categories[0].id, false);
      if (isCategory(fromHash)) goToWork();
      window.addEventListener("hashchange", () => {
        const id = location.hash.slice(1);
        if (!isCategory(id)) return;
        applyFilter(id, true);
        goToWork();
      });
    })
    .catch(() => {
      list.innerHTML = '<p class="muted">Projects could not be loaded. Please reload the page.</p>';
    });

  /* ======================================================================
     Effetti
     ====================================================================== */

  /* 2. Scorrendo, logo e frase dell'apertura si allontanano e il video si scurisce */
  // il blocco iniziale dei lavori (01 — Work, titolo, descrizione e categorie) sta appena sopra
  // l'inizio della sezione e si vede solo nella banda alta del sipario dell'apertura: scende da
  // sopra, mentre dalla banda bassa salgono i video
  const workHead = document.querySelector(".work__head");
  const workHint = document.querySelector(".filters__hint");
  const workFilters = document.getElementById("filters");
  const topBlock = [workHead, workHint, workFilters].filter(Boolean);
  let blockShift = 0;
  let filtersDocBottom = null;   // si ricalcola (null) quando cambia l'impaginazione
  // telefono e tablet: niente sipario, l'apertura scorre via normalmente e i lavori arrivano sotto
  // (il sipario, ricalcolato a ogni fotogramma sopra un video a tutto schermo, andava a scatti)
  const simpleMQ = window.matchMedia("(max-width: 1023px), (hover: none)");
  let openingReset = false;
  const pullHead = () => {
    filtersDocBottom = null;
    if (!workHead || !workFilters || !workHint) return;
    if (simpleMQ.matches) { workHead.style.marginTop = ""; return; }
    const current = parseFloat(workHead.style.marginTop) || 0;
    const mb = parseFloat(getComputedStyle(workHint).marginBottom) || 0;
    // distanza dall'inizio della sezione al fondo delle categorie, senza lo spostamento attuale
    const depth = workHint.offsetTop - current + workHint.offsetHeight + mb + workFilters.offsetHeight;
    workHead.style.marginTop = -depth + "px";
    // le due bande si incontrano a metà del logo dell'apertura
    // (offsetTop: posizione senza gli spostamenti dell'animazione di scroll)
    const content = hero && hero.querySelector(".hero__content");
    const logo = hero && hero.querySelector(".hero__logo img");
    meet = content && logo ? content.offsetTop + logo.offsetTop + logo.offsetHeight / 2 : viewH() / 2;
  };
  let meet = window.innerHeight / 2;
  // sipario: banda bassa = inizio dei lavori che sale (scrollY); la banda alta scende e le due si
  // incontrano all'altezza "meet"
  const curtain = () => {
    const vh = viewH();
    const s = window.scrollY;
    // la banda alta rallenta fino a fermarsi alla chiusura (ease-out): il blocco dei lavori che la
    // segue non inverte di colpo la direzione quando il sipario si chiude
    const t = Math.min(1, s / (vh - meet));
    return { top: meet * (1 - (1 - t) * (1 - t)), bottom: Math.min(s, vh - meet), closed: t >= 1 };
  };
  pullHead();
  onResize(pullHead);
  if (document.fonts) document.fonts.ready.then(pullHead);
  simpleMQ.addEventListener("change", () => { pullHead(); openingReset = false; queueFrame(); });
  // toglie una volta tutti gli spostamenti, le dissolvenze e il taglio lasciati dal sipario
  const resetOpening = () => {
    if (openingReset) return;
    openingReset = true;
    topBlock.forEach((el) => { el.style.transform = ""; el.style.opacity = ""; });
    document.querySelectorAll("#work-intro, #work-intro-more, .showcase__dots, .showcase__stage, .showcase__note, #photo-box").forEach((el) => { el.style.opacity = ""; });
    ["--hero-p", "--hero-cut-top", "--hero-cut"].forEach((v) => hero.style.removeProperty(v));
    hero.classList.remove("is-past");
  };
  if (!reducedMotion && hero) {
    onFrame(() => {
      if (simpleMQ.matches) { resetOpening(); return; }
      openingReset = false;
      // bordo inferiore della banda alta (finché l'apertura non è chiusa del tutto)
      const c = curtain();
      // il blocco iniziale scende intero insieme al bordo della banda alta: il suo fondo (le categorie)
      // coincide sempre con quel bordo, quindi non viene mai tagliato a metà; a sipario chiuso torna
      // nella sua posizione normale (spostamento 0)
      // (misurato sul fondo reale delle categorie, tolto lo spostamento già applicato)
      // Niente salto alla chiusura: lo spostamento si annulla da solo quando il blocco raggiunge la
      // sua posizione naturale (min 0), senza scattare a 0 nel momento in cui il sipario si chiude
      let dy = 0;
      if (workFilters) {
        // posizione "naturale" del fondo delle categorie: calcolata una volta (filtersDocBottom) e
        // poi solo aggiornata con lo scroll, senza rileggere la pagina a ogni fotogramma
        if (filtersDocBottom === null) filtersDocBottom = workFilters.getBoundingClientRect().bottom - blockShift + window.scrollY;
        const natural = filtersDocBottom - window.scrollY;
        dy = Math.min(0, c.top - natural);
      }
      blockShift = dy;
      const shift = dy > -0.5 ? "" : `translate3d(0, ${dy.toFixed(1)}px, 0)`;
      // e compare solo nell'ultimo tratto, quando il sipario si sta chiudendo (prima non si vede)
      const runTop = viewH() - meet;
      const fade = Math.max(0, Math.min(1, (window.scrollY - runTop * 0.7) / (runTop * 0.3)));
      const op = fade >= 1 ? "" : fade.toFixed(3);
      topBlock.forEach((el) => {
        if (el.style.transform !== shift) el.style.transform = shift;
        if (el.style.opacity !== op) el.style.opacity = op;
      });
      // anche la banda bassa (video, scheda, frase della categoria e pallini) compare in dissolvenza
      // nell'ultimo tratto, quando il sipario si sta chiudendo: come il blocco che scende dall'alto
      const run = viewH() - meet;
      const show = c.closed ? 1 : Math.max(0, Math.min(1, (window.scrollY - run * 0.7) / (run * 0.3)));
      const value = show >= 1 ? "" : show.toFixed(3);
      document.querySelectorAll("#work-intro, #work-intro-more, .showcase__dots, .showcase__stage, .showcase__note, #photo-box").forEach((el) => {
        if (el.style.opacity !== value) el.style.opacity = value;
      });
    });
    onFrame(() => {
      if (simpleMQ.matches) return;
      const p = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.8)));
      hero.style.setProperty("--hero-p", p.toFixed(3));
      // sipario: alto e basso si chiudono insieme, chiuso quando Selected works è a metà schermo
      const c = curtain();
      hero.style.setProperty("--hero-cut-top", c.top.toFixed(1) + "px");
      hero.style.setProperty("--hero-cut", c.bottom.toFixed(1) + "px");
      // coperta del tutto: si nasconde (è ferma dietro a tutta la pagina)
      hero.classList.toggle("is-past", window.scrollY > hero.offsetHeight * 1.05);
    });
  }

  /* 5. Pannello di Services/How I work: i lavori restano fermi e il pannello ci sale sopra;
        il bordo diagonale si raddrizza mentre sale */
  const act = document.getElementById("act");
  // i lavori si fermano quando il loro fondo tocca il fondo dello schermo
  // computer: punto di fermo in pixel; telefono: il CSS lo calcola in svh partendo da --work-h
  const pinWork = () => {
    work.style.setProperty("--work-top", Math.min(0, window.innerHeight - work.offsetHeight) + "px");
    work.style.setProperty("--work-h", work.offsetHeight + "px");
  };
  if ("ResizeObserver" in window) new ResizeObserver(pinWork).observe(work);
  onResize(pinWork);
  pinWork();
  if (act) {
    // quando il pannello copre tutto, i lavori sotto si nascondono e i video si fermano
    onFrame(() => {
      const covered = act.getBoundingClientRect().top <= 0;
      if (covered === workCovered) return;
      workCovered = covered;
      work.classList.toggle("is-covered", covered);
      syncPlayback();
    });
  }
  // il pannello si ferma a sua volta quando il suo fondo tocca lo schermo, e About ci sale sopra
  const about = document.getElementById("about");
  // stessa condizione del CSS: con mouse e schermo largo lavori e pannello restano agganciati
  const pinnedMQ = window.matchMedia("(min-width: 1024px) and (hover: hover)");
  const pinAct = () => {
    if (!act) return;
    act.style.setProperty("--act-top", Math.min(0, window.innerHeight - act.offsetHeight) + "px");
    act.style.setProperty("--act-h", act.offsetHeight + "px");
  };
  if (act && "ResizeObserver" in window) new ResizeObserver(pinAct).observe(act);
  onResize(pinAct);
  pinAct();
  const sheet = document.querySelector(".about__sheet");
  const contact = document.getElementById("contact");
  const clientsBox = document.getElementById("clients");
  const pinClients = () => clientsBox && clientsBox.style.setProperty("--clients-h", clientsBox.offsetHeight + "px");
  if (clientsBox && "ResizeObserver" in window) new ResizeObserver(pinClients).observe(clientsBox);
  onResize(pinClients);
  pinClients();
  let sheetFade = 0;
  const measureFade = () => { if (sheet) sheetFade = parseFloat(getComputedStyle(sheet).paddingBottom) || 0; };
  measureFade();
  onResize(measureFade);
  if (act && about) {
    // taglio diagonale di un bordo che sale: ripido quando entra dal basso, dritto quando arriva in cima
    const slantFor = (top, vh) => {
      if (reducedMotion) return 0;
      const p = Math.min(1, Math.max(0, 1 - top / vh));
      // desktop: da ripido a dritto. Telefono/tablet: inclinazione fissa, entro la sovrapposizione
      // delle sezioni (14vh). Cambiarla mentre si scorre la faceva andare a scatti su iPhone: il
      // calcolo arriva sempre un attimo dopo lo scorrimento nativo.
      return pinnedMQ.matches ? (1 - p) * vh * 0.24 : vh * 0.09;
    };
    // scrive solo se il valore cambia: con l'inclinazione fissa non si tocca più lo stile durante lo scroll
    const setEdge = (el, slant, width) => {
      const value = slant.toFixed(1) + "px";
      if (el.style.getPropertyValue("--slant") === value) return;
      el.style.setProperty("--slant", value);
      el.style.setProperty("--angle", (-Math.atan2(slant, width) * 180 / Math.PI).toFixed(3) + "deg");
    };
    onFrame(() => {
      // prima tutte le letture, poi le scritture (niente ricalcoli del layout a metà)
      const vh = viewH();
      const width = act.offsetWidth;
      const actTop = act.getBoundingClientRect().top;
      const aboutTop = about.getBoundingClientRect().top;
      // il foglio finisce in trasparenza: per il menu conta fino a metà della sfumatura
      const sheetBottom = sheet ? sheet.getBoundingClientRect().bottom - sheetFade / 2 : aboutTop;
      const navH = nav.offsetHeight;
      setEdge(act, slantFor(actTop, vh), width);
      setEdge(about, slantFor(aboutTop, vh), width);
      // Contatti: stesso taglio, inclinato al contrario
      const contactTop = contact ? contact.getBoundingClientRect().top : vh;
      if (contact) setEdge(contact, slantFor(contactTop, vh), width);
      act.classList.toggle("is-covered", aboutTop <= 0);
      // About copre tutto (anche il triangolo del taglio diagonale): sotto non serve più niente
      const gone = aboutTop <= -vh * 0.25;
      act.classList.toggle("is-gone", gone);
      work.classList.toggle("is-gone", gone);
      // il menu prende il colore del pannello chiaro che ha sotto (crema, poi il foglio di About)
      nav.classList.toggle("is-light", (actTop < navH && aboutTop > navH) || contactTop < navH);
      nav.classList.toggle("is-light-2", aboutTop <= navH && sheetBottom > navH);
    });
  }

  /* About, telefono: la storia ("My story") si apre e si chiude come una tendina */
  const pathToggle = document.querySelector(".about__more");
  const pathBox = document.getElementById("about-path");
  if (pathToggle && pathBox) {
    pathToggle.addEventListener("click", () => {
      const open = pathToggle.getAttribute("aria-expanded") !== "true";
      pathToggle.setAttribute("aria-expanded", String(open));
      pathBox.classList.toggle("is-open", open);
      track("My story", { open: open ? "yes" : "no" });
    });
    // a fine apertura la pagina è più lunga: le sezioni che si agganciano sotto ricalcolano le misure
    pathBox.addEventListener("transitionend", (e) => {
      if (e.target === pathBox && e.propertyName === "grid-template-rows") window.dispatchEvent(new Event("resize"));
    });
  }

  /* Testi che salgono da una maschera, riga per riga (riferimento: nickho-motorsports.nl)
     Ogni parola sta in una finestra (.mw) e sale dal basso; le parole della stessa riga partono
     insieme (--l = numero di riga). .is-in le mostra, .is-out le fa uscire verso l'alto. */
  function splitWords(root) {
    if (root.dataset.split) return;
    root.dataset.split = "1";
    const walk = (node) => {
      [...node.childNodes].forEach((ch) => {
        if (ch.nodeType === 1) { walk(ch); return; }
        if (ch.nodeType !== 3 || !ch.textContent.trim()) return;
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (!t.trim()) { frag.appendChild(document.createTextNode(t)); return; }
          const mask = document.createElement("span");
          mask.className = "mw";
          const word = document.createElement("span");
          word.className = "mw__in";
          word.textContent = t;
          mask.appendChild(word);
          frag.appendChild(mask);
        });
        ch.replaceWith(frag);
      });
    };
    walk(root);
  }
  // numera le righe del blocco (offsetTop ignora rotazioni e animazioni in corso)
  function orderLines(root) {
    const words = [...root.querySelectorAll(".mw")];
    const tops = words.map((w) => {
      let y = 0, el = w;
      while (el && el !== root) { y += el.offsetTop; el = el.offsetParent; }
      return y;
    });
    const lines = [...new Set(tops)].sort((a, b) => a - b).reduce((acc, t) => {
      if (!acc.length || t - acc[acc.length - 1] > 4) acc.push(t);
      return acc;
    }, []);
    words.forEach((w, i) => {
      const l = lines.findIndex((t) => Math.abs(t - tops[i]) <= 4);
      w.style.setProperty("--l", Math.max(0, l));
    });
  }
  const maskBlocks = [];
  function maskText(root, parts) {
    root.classList.add("mask-in");
    root.querySelectorAll(parts).forEach(splitWords);
    maskBlocks.push(root);
    orderLines(root);
  }
  function maskShow(root, on) {
    if (on) {
      if (root.classList.contains("is-in")) return;
      // riparte da sotto senza animazione, poi sale
      root.classList.add("is-reset");
      root.classList.remove("is-out");
      void root.offsetWidth;
      root.classList.remove("is-reset");
      root.classList.add("is-in");
    } else if (root.classList.contains("is-in")) {
      root.classList.remove("is-in");
      root.classList.add("is-out");
    }
  }
  let maskW = window.innerWidth;
  const reorderMasks = () => maskBlocks.forEach(orderLines);
  window.addEventListener("resize", () => {
    if (window.innerWidth === maskW) return;
    maskW = window.innerWidth;
    reorderMasks();
  });
  if (document.fonts) document.fonts.ready.then(reorderMasks);

  /* 6. How I work: un sentiero tratteggiato serpeggia da uno step all'altro (fogli a zig-zag)
        e si disegna scorrendo; il quadratino giallo in testa segue una linea di lettura sullo schermo */
  const route = document.querySelector(".process__route");
  if (route) {
    const svg = route.querySelector(".process__trail");
    const dash = route.querySelector(".process__dash");
    const reveal = route.querySelector(".process__reveal");
    const marker = route.querySelector(".process__marker");
    const steps = [...route.querySelectorAll(".process__step")];
    let samples = [], total = 0, total0 = 0, entries = [], lastLen = -1;
    const OVER = 40;   // quanto il sentiero prosegue oltre il fondo del pannello

    // il sentiero entra in ogni foglio dal centro del lato alto, lo attraversa (nascosto sotto il
    // foglio) ed esce dal lato libero, poi curva fino al foglio successivo. È una linea unica e
    // continua: il quadratino passa sotto i fogli invece di saltare da un bordo all'altro
    const buildTrail = () => {
      // il sentiero arriva fino al fondo del pannello crema, non solo dell'elenco
      const panel = route.closest(".act") || route;
      const W = route.clientWidth;
      const H = panel.getBoundingClientRect().bottom - route.getBoundingClientRect().top;
      if (!W || !steps.length) return;
      const list = steps[0].offsetParent;   // l'elenco (posizionato) dentro il percorso
      const ox = list.offsetLeft, oy = list.offsetTop;
      const box = steps.map((el) => ({ x: ox + el.offsetLeft, y: oy + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
      const r = (n) => n.toFixed(1);
      entries = box.map((b) => b.y);
      let d = "";
      box.forEach((b, i) => {
        const onLeft = b.x + b.w / 2 < W / 2;
        const free = onLeft ? W - (b.x + b.w) : b.x;            // spazio vuoto a lato del foglio
        // su schermi stretti il sentiero usa quasi tutto il margine libero, così si vede bene
        const reach = Math.max(24, free * (W < 600 ? 0.9 : 0.55));
        const inX = b.x + b.w / 2, inY = b.y;
        if (i === 0) {
          // parte dal centro, sotto il titolo, e scende nel primo foglio
          d += `M${r(W / 2)} 0 C${r(W / 2)} ${r(inY * 0.55)} ${r(inX)} ${r(inY * 0.45)} ${r(inX)} ${r(inY)}`;
        }
        const outX = onLeft ? b.x + b.w : b.x, outY = b.y + b.h / 2;
        const side = onLeft ? 1 : -1;
        const next = box[i + 1];
        if (next) {
          const nX = next.x + next.w / 2, nY = next.y;
          d += ` L${r(outX)} ${r(outY)} C${r(outX + side * reach)} ${r(outY)} ${r(nX)} ${r(nY - (nY - outY) * 0.55)} ${r(nX)} ${r(nY)}`;
        } else {
          // ultimo foglio: il sentiero scende fino al fondo del pannello e continua oltre il bordo
          // (OVER px, tagliati dal pannello): il quadratino esce del tutto invece di fermarsi
          const endX = outX + side * reach * 0.7;
          d += ` L${r(outX)} ${r(outY)} C${r(outX + side * reach)} ${r(outY)} ${r(endX)} ${r(outY + (H - outY) * 0.4)} ${r(endX)} ${r(H + OVER)}`;
        }
      });
      total0 = H;
      svg.style.height = H + OVER + "px";
      svg.setAttribute("viewBox", `0 0 ${W} ${H + OVER}`);
      dash.setAttribute("d", d);
      reveal.setAttribute("d", d);
      total = dash.getTotalLength();
      reveal.style.strokeDasharray = `${total} ${total}`;
      // campioni lungo il sentiero: per trovare in fretta il punto all'altezza della linea di lettura
      samples = [];
      const N = 360;
      for (let k = 0; k <= N; k++) {
        const len = (total * k) / N;
        const pt = dash.getPointAtLength(len);
        samples.push({ len, x: pt.x, y: pt.y });
      }
      lastLen = -1;
      drawTrail();
    };

    const drawTrail = () => {
      if (!samples.length) return;
      const vh = viewH();
      const top = route.getBoundingClientRect().top;
      // linea di lettura a 65% dello schermo; verso la fine scende fino in fondo, così il sentiero
      // è completo quando il fondo del pannello tocca lo schermo, prima che About ci salga sopra
      // (il quadratino è già uscito dal bordo quando il pannello si ferma)
      const bottom = top + total0;
      const f = 0.65 + 0.35 * Math.min(1, Math.max(0, (vh * 1.4 + OVER - bottom) / (vh * 0.4)));
      const extra = Math.max(0, Math.min(OVER, vh + OVER - bottom));
      const target = vh * f - top + extra;   // altezza della linea di lettura dentro il percorso
      // velocità costante lungo il sentiero: la lunghezza disegnata cresce in proporzione allo scroll
      const len = total * Math.min(1, Math.max(0, target / (total0 + OVER)));
      if (Math.abs(len - lastLen) < 0.5) return;
      lastLen = len;
      reveal.style.strokeDashoffset = (total - len).toFixed(1);
      const pt = dash.getPointAtLength(len);
      marker.style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
      route.classList.toggle("is-drawn", len > 2);
      steps.forEach((el, i) => el.classList.toggle("is-reached", pt.y >= entries[i] + 4));
    };

    // telefono: fogli compatti, l'elenco puntato si apre toccando il foglio
    const compactMQ = window.matchMedia("(max-width: 899px)");
    const setupCompact = () => steps.forEach((el) => {
      if (compactMQ.matches) {
        el.setAttribute("role", "button");
        el.tabIndex = 0;
        el.setAttribute("aria-expanded", String(el.classList.contains("is-open")));
      } else {
        el.removeAttribute("role");
        el.removeAttribute("tabindex");
        el.removeAttribute("aria-expanded");
      }
    });
    const toggleStep = (el) => {
      if (!compactMQ.matches) return;
      const open = el.classList.toggle("is-open");
      el.setAttribute("aria-expanded", String(open));
    };
    steps.forEach((el) => {
      el.addEventListener("click", () => toggleStep(el));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleStep(el); }
      });
    });
    setupCompact();
    compactMQ.addEventListener("change", setupCompact);

    // i fogli si riempiono appena entrano nello schermo, prima che arrivi il sentiero
    steps.forEach((el) => maskText(el, ".process__num, .process__text h3, .process__text p, .process__points li"));
    const fillObserver = new IntersectionObserver((list) => {
      list.forEach((entry) => {
        if (!entry.isIntersecting) return;
        maskShow(entry.target, true);
        fillObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    steps.forEach((el) => fillObserver.observe(el));

    if ("ResizeObserver" in window) new ResizeObserver(buildTrail).observe(route);
    onResize(buildTrail);
    if (document.fonts) document.fonts.ready.then(buildTrail);
    buildTrail();
    onFrame(drawTrail);
  }

  /* 7. Collaborazioni: la sezione si ferma e le foto salgono dal basso una alla volta;
        il testo di chi è in primo piano compare in dissolvenza */
  const partners = document.querySelector(".partners");
  if (partners && !reducedMotion) {
    const cards = [...partners.querySelectorAll(".partner")];
    const n = cards.length;
    partners.style.setProperty("--count", n);
    partners.classList.add("is-pinned");
    const imgs = cards.map((c) => c.querySelector(".partner__img"));
    // il testo di chi è in primo piano entra riga per riga; quello di prima esce verso l'alto
    const infos = cards.map((c) => c.querySelector(".partner__info"));
    infos.forEach((el) => maskText(el, ".partner__name, .label, .partner__text"));
    // telefono: la polaroid prende tutta l'altezza libera tra la frase e il testo del collaboratore
    // (la riga "photo" della griglia), così non resta piccola sugli schermi alti
    const pin = partners.querySelector(".partners__pin");
    let fitWidth = 0;
    const fitPhotos = () => {
      if (window.innerWidth >= 900) { partners.style.removeProperty("--photo-w"); return; }
      partners.style.removeProperty("--photo-w");
      // riga "photo": la seconda su telefono (titolo, foto, testo)
      const rowH = parseFloat(getComputedStyle(pin).gridTemplateRows.split(" ")[1]) || 0;
      // la polaroid è alta circa 1,22 volte la sua larghezza; un po' di margine per inclinazione e spostamenti
      const w = Math.min(320, pin.clientWidth * 0.8, (rowH * 0.88) / 1.22);
      if (w > 120) partners.style.setProperty("--photo-w", Math.round(w) + "px");
    };
    fitPhotos();
    if (document.fonts) document.fonts.ready.then(fitPhotos);
    window.addEventListener("resize", () => {
      // solo i cambi di larghezza: la barra degli indirizzi non cambia la scena (alta 100svh)
      if (window.innerWidth === fitWidth) return;
      fitWidth = window.innerWidth;
      fitPhotos();
    });
    fitWidth = window.innerWidth;
    // lo scroll dà la posizione "obiettivo"; le foto la raggiungono con un'inerzia morbida
    // (niente scatti con la rotella del mouse)
    const target = cards.map(() => 0);
    const shown = cards.map(() => 0);
    let current = -1, gliding = false;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const glide = () => {
      let moving = false;
      shown.forEach((v, i) => {
        const d = target[i] - v;
        shown[i] = Math.abs(d) < 0.001 ? target[i] : v + d * 0.11;
        if (shown[i] !== target[i]) moving = true;
        imgs[i].style.setProperty("--e", ease(shown[i]).toFixed(4));
      });
      gliding = moving;
      if (moving) requestAnimationFrame(glide);
    };
    onFrame(() => {
      const r = partners.getBoundingClientRect();
      const vh = viewH();
      if (r.bottom < -vh || r.top > vh * 2) return;
      // la prima foto inizia a entrare quando la sezione è a metà schermo
      const total = partners.offsetHeight - vh + vh * 0.5;
      const p = Math.min(1, Math.max(0, (vh * 0.5 - r.top) / total));
      let now = -1;
      cards.forEach((c, i) => {
        target[i] = Math.min(1, Math.max(0, (p * n - i) / 0.7));
        // il primo testo entra appena la prima foto inizia a salire
        if (target[i] > (i ? 0.5 : 0.15)) now = i;
      });
      if (now !== current) {
        current = now;
        cards.forEach((c, i) => {
          c.classList.toggle("is-current", i === current);
          maskShow(infos[i], i === current);
        });
      }
      if (!gliding) { gliding = true; requestAnimationFrame(glide); }
    });
  }

  /* 4. Titoli delle sezioni che salgono da una maschera */
  const titleObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-title-in");
      titleObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll(".section-head h2, .partners__title").forEach((title) => {
    title.innerHTML = `<span class="title-mask"><span>${title.innerHTML}</span></span>`;
    titleObserver.observe(title);
  });
})();
