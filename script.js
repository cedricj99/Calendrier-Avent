/* ==========================================================================
   Calendrier de l'Avent — logique de l'application
   Le contenu (textes et surprises) se trouve dans gifts.js.
   ========================================================================== */

/* --------------------------------------------------------------------------
   ⚙️  CONFIGURATION DÉVELOPPEUR
   -------------------------------------------------------------------------- */

/**
 * DEV_MODE
 *   true  → toutes les portes s'ouvrent, quelle que soit la date
 *           (un bandeau « Mode test » + un bouton de réinitialisation s'affichent).
 *   false → les vraies restrictions de date s'appliquent.
 * ⚠️ Remets DEV_MODE à false avant de publier le site !
 */
const DEV_MODE = false;

/**
 * DEV_SIMULATED_DATE
 *   Permet de tester la vraie logique de dates comme si on était un autre jour.
 *   Exemple : "2026-12-07" (format AAAA-MM-JJ). Laisse null en production.
 */
const DEV_SIMULATED_DATE = null;

/* -------------------------------------------------------------------------- */

(function () {
  'use strict';

  /* ======================================================================
     Constantes & réglages
     ====================================================================== */
  const TOTAL_DAYS = 24;
  const REVEAL_THRESHOLD = 0.6;       // 60 % gratté → révélation automatique
  const PROGRESS_CHECK_MS = 140;      // fréquence de calcul du pourcentage gratté
  const DAY_MS = 24 * 60 * 60 * 1000;

  const DEFAULT_SETTINGS = {
    year: new Date().getFullYear(),
    eyebrow: '',
    titleLine1: '24 jours',
    titleLine2: 'rien que pour toi',
    subtitle: 'Chaque jour jusqu’à Noël, une petite surprise t’attend derrière l’une de ces portes. Gratte doucement l’or pour la découvrir.',
    signature: 'Avec tout mon amour',
    christmasMessage: 'Joyeux Noël, mon amour. Toutes tes surprises restent ici, à portée de cœur.'
  };

  const userSettings =
    (typeof ADVENT_SETTINGS === 'object' && ADVENT_SETTINGS) ? ADVENT_SETTINGS : {};
  const settings = Object.assign({}, DEFAULT_SETTINGS, userSettings);

  const CALENDAR_YEAR = (function () {
    const year = Number(settings.year);
    return Number.isInteger(year) && year > 2000 && year < 3000 ? year : new Date().getFullYear();
  })();

  const STORAGE_KEY = 'advent-calendar-' + CALENDAR_YEAR + '-discovered';

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const prefersReducedMotion = () => !!(reducedMotionQuery && reducedMotionQuery.matches);

  /* ======================================================================
     Petites fonctions utilitaires
     ====================================================================== */
  const $ = (id) => document.getElementById(id);
  const random = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function toText(value) {
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number') return String(value);
    return '';
  }

  /** Refuse les liens dangereux (javascript:, data:…) */
  function safeUrl(value) {
    const url = toText(value);
    if (!url || /^\s*(javascript|data|vbscript):/i.test(url)) return '';
    return url;
  }

  function formatDay(day) {
    return (day === 1 ? '1er' : String(day)) + ' décembre';
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  const ICONS = {
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg class="door__star" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 1Q12 12 23 12Q12 12 12 23Q12 12 1 12Q12 12 12 1Z" fill="currentColor"/></svg>'
  };

  /* ======================================================================
     Stockage (localStorage avec repli en mémoire)
     ====================================================================== */
  const storage = (function () {
    const memory = {};
    let persistent = false;
    try {
      const testKey = '__advent_test__';
      window.localStorage.setItem(testKey, testKey);
      window.localStorage.removeItem(testKey);
      persistent = true;
    } catch (error) {
      persistent = false; // navigation privée, stockage bloqué…
    }

    return {
      get(key) {
        if (persistent) {
          try { return window.localStorage.getItem(key); } catch (error) { /* repli */ }
        }
        return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
      },
      set(key, value) {
        memory[key] = value;
        if (persistent) {
          try { window.localStorage.setItem(key, value); } catch (error) { /* ignoré */ }
        }
      },
      remove(key) {
        delete memory[key];
        if (persistent) {
          try { window.localStorage.removeItem(key); } catch (error) { /* ignoré */ }
        }
      }
    };
  })();

  function loadDiscovered() {
    try {
      const parsed = JSON.parse(storage.get(STORAGE_KEY) || '[]');
      if (!Array.isArray(parsed)) return new Set();
      return new Set(
        parsed.map(Number).filter((day) => Number.isInteger(day) && day >= 1 && day <= TOTAL_DAYS)
      );
    } catch (error) {
      return new Set();
    }
  }

  function saveDiscovered() {
    const days = Array.from(state.discovered).sort((a, b) => a - b);
    storage.set(STORAGE_KEY, JSON.stringify(days));
  }

  /* ======================================================================
     Surprises : normalisation des données de gifts.js
     ====================================================================== */
  function normalizeGifts(rawGifts) {
    const byDay = new Map();
    if (Array.isArray(rawGifts)) {
      rawGifts.forEach((gift) => {
        if (!gift || typeof gift !== 'object') return;
        const day = Number(gift.day);
        if (Number.isInteger(day) && day >= 1 && day <= TOTAL_DAYS && !byDay.has(day)) {
          byDay.set(day, gift);
        }
      });
    }

    const list = [];
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      const raw = byDay.get(day) || {};
      list.push({
        day,
        title: toText(raw.title) || 'Une surprise t’attend…',
        message: toText(raw.message),
        longMessage: toText(raw.longMessage),
        image: safeUrl(raw.image),
        imageAlt: toText(raw.imageAlt),
        icon: toText(raw.icon) || '✦',
        category: toText(raw.category),
        ctaLabel: toText(raw.ctaLabel),
        ctaUrl: safeUrl(raw.ctaUrl)
      });
    }
    return list;
  }

  const gifts = normalizeGifts(typeof ADVENT_GIFTS !== 'undefined' ? ADVENT_GIFTS : []);

  /* ======================================================================
     État de l'application
     ====================================================================== */
  const state = {
    discovered: loadDiscovered(),
    activeDay: null,
    returnFocus: null,
    pendingHighlight: null,
    dayKey: '',
    isClosing: false
  };

  const doors = {}; // day → <button>

  /* ======================================================================
     Logique des dates
     ====================================================================== */
  function parseLocalDate(isoString) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoString || '').trim());
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return isNaN(date.getTime()) ? null : date;
  }

  function getNow() {
    if (DEV_SIMULATED_DATE) {
      const simulated = parseLocalDate(DEV_SIMULATED_DATE);
      if (simulated) return simulated;
    }
    return new Date();
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  /**
   * Phase du calendrier :
   *  - "before" : avant le 1er décembre
   *  - "during" : du 1er au 24 décembre (todayDay = jour courant)
   *  - "after"  : à partir du 25 décembre
   */
  function getCalendarPhase() {
    const today = startOfDay(getNow());
    const firstDay = new Date(CALENDAR_YEAR, 11, 1);
    const lastDay = new Date(CALENDAR_YEAR, 11, TOTAL_DAYS);

    if (today < firstDay) {
      return { phase: 'before', todayDay: null, daysUntil: Math.round((firstDay - today) / DAY_MS) };
    }
    if (today > lastDay) {
      return { phase: 'after', todayDay: null, daysUntil: 0 };
    }
    return { phase: 'during', todayDay: today.getDate(), daysUntil: 0 };
  }

  /** Statut d'une porte : locked | today | available | discovered */
  function getDayInfo(day, phaseInfo) {
    const info = phaseInfo || getCalendarPhase();
    const isToday = info.phase === 'during' && info.todayDay === day;
    const isUnlocked =
      DEV_MODE ||
      info.phase === 'after' ||
      (info.phase === 'during' && day <= info.todayDay);

    let status;
    if (!isUnlocked) status = 'locked';
    else if (state.discovered.has(day)) status = 'discovered';
    else if (isToday) status = 'today';
    else status = 'available';

    return { status, isToday, isUnlocked };
  }

  function getDayKey() {
    const now = getNow();
    return now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate();
  }

  /* ======================================================================
     Références DOM
     ====================================================================== */
  const dom = {
    grid: $('calendarGrid'),
    sky: $('heroSky'),
    heroEyebrow: $('heroEyebrow'),
    heroTitleLine1: $('heroTitleLine1'),
    heroTitleLine2: $('heroTitleLine2'),
    heroSubtitle: $('heroSubtitle'),
    heroStatus: $('heroStatus'),
    heroAction: $('heroAction'),
    progressCount: $('progressCount'),
    progressWord: $('progressWord'),
    progressTrack: $('progressTrack'),
    progressFill: $('progressFill'),
    footerSignature: $('footerSignature'),

    modal: $('giftModal'),
    modalClose: $('modalClose'),
    giftEyebrow: $('giftEyebrow'),
    giftInstruction: $('giftInstruction'),
    scratchArea: $('scratchArea'),
    scratchContent: $('scratchContent'),
    scratchCanvas: $('scratchCanvas'),
    giftIcon: $('giftIcon'),
    giftCategory: $('giftCategory'),
    giftTitle: $('giftTitle'),
    giftMessage: $('giftMessage'),
    giftDetails: $('giftDetails'),
    giftFigure: $('giftFigure'),
    giftImage: $('giftImage'),
    giftLong: $('giftLong'),
    giftCta: $('giftCta'),
    revealButton: $('revealButton'),
    doneButton: $('doneButton'),
    fxCanvas: $('fxCanvas'),

    toast: $('toast'),
    announcer: $('announcer'),
    devBar: $('devBar'),
    devBarText: $('devBarText'),
    devReset: $('devReset')
  };

  /* ======================================================================
     En-tête
     ====================================================================== */
  function applySettings() {
    dom.heroEyebrow.textContent = toText(settings.eyebrow) || 'Décembre ' + CALENDAR_YEAR;
    dom.heroTitleLine1.textContent = toText(settings.titleLine1);
    dom.heroTitleLine2.textContent = toText(settings.titleLine2);
    dom.heroSubtitle.textContent = toText(settings.subtitle);
    dom.footerSignature.textContent = toText(settings.signature);

    const pageTitle = [toText(settings.titleLine1), toText(settings.titleLine2)].filter(Boolean).join(' ');
    if (pageTitle) document.title = pageTitle;
  }

  function renderProgress(phaseInfo) {
    let count = 0;
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      if (getDayInfo(day, phaseInfo).status === 'discovered') count++;
    }
    dom.progressCount.textContent = String(count);
    dom.progressWord.textContent = count > 1 ? 'surprises découvertes' : 'surprise découverte';
    dom.progressTrack.setAttribute('aria-valuenow', String(count));
    dom.progressTrack.setAttribute('aria-valuetext', count + ' sur ' + TOTAL_DAYS);
    dom.progressFill.style.width = (count / TOTAL_DAYS) * 100 + '%';
  }

  function renderHeroStatus(phaseInfo) {
    let message = '';
    let showAction = false;

    if (phaseInfo.phase === 'before') {
      message = phaseInfo.daysUntil === 1
        ? 'Plus qu’une nuit avant la première surprise…'
        : 'Encore ' + phaseInfo.daysUntil + ' jours avant la première surprise…';
      if (DEV_MODE) message += ' (mode test : tout est ouvert)';
    } else if (phaseInfo.phase === 'after') {
      message = toText(settings.christmasMessage);
    } else {
      const today = phaseInfo.todayDay;
      if (state.discovered.has(today)) {
        message = today === TOTAL_DAYS
          ? 'Toutes les portes sont ouvertes. Joyeux Noël ✦'
          : 'Surprise du jour découverte. Rendez-vous demain ✦';
      } else {
        message = today === TOTAL_DAYS
          ? 'La toute dernière porte t’attend…'
          : 'Aujourd’hui, la porte n°' + today + ' n’attend que toi.';
        showAction = true;
      }
    }

    dom.heroStatus.textContent = message;
    dom.heroAction.hidden = !showAction;
  }

  /* ======================================================================
     Grille des portes
     ====================================================================== */
  function buildCalendar() {
    const fragment = document.createDocumentFragment();
    for (let day = 1; day <= TOTAL_DAYS; day++) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.day = String(day);
      button.addEventListener('click', () => onDoorClick(day));
      button.addEventListener('animationend', (event) => {
        if (event.animationName === 'door-nudge') button.classList.remove('door--nudge');
      });
      doors[day] = button;
      item.appendChild(button);
      fragment.appendChild(item);
    }
    dom.grid.appendChild(fragment);
  }

  function renderDoor(day, phaseInfo) {
    const button = doors[day];
    const gift = gifts[day - 1];
    const info = getDayInfo(day, phaseInfo);

    const classes = ['door', 'door--' + info.status];
    if (info.isToday) classes.push('door--is-today');
    if (day === TOTAL_DAYS) classes.push('door--christmas');
    if (state.pendingHighlight === day && button.classList.contains('door--just-discovered')) {
      classes.push('door--just-discovered');
    }
    button.className = classes.join(' ');
    button.dataset.status = info.status;
    button.textContent = '';

    let label;

    if (info.status === 'discovered') {
      button.appendChild(createElement('span', 'door__number', String(day)));
      button.appendChild(createElement('span', 'door__icon', gift.icon));
      button.appendChild(createElement('span', 'door__title', gift.title));
      const meta = createElement('span', 'door__meta');
      meta.innerHTML = ICONS.check;
      meta.appendChild(document.createTextNode('Découverte'));
      button.appendChild(meta);
      label = formatDay(day) + ' — surprise découverte : ' + gift.title;
    } else {
      if (day === TOTAL_DAYS) button.insertAdjacentHTML('beforeend', ICONS.star);
      button.appendChild(createElement('span', 'door__number', String(day)));
      const meta = createElement('span', 'door__meta');

      if (info.status === 'locked') {
        meta.innerHTML = ICONS.lock;
        meta.appendChild(document.createTextNode('Bientôt'));
        label = formatDay(day) + ' — verrouillée jusqu’au ' + formatDay(day);
      } else if (info.status === 'today') {
        meta.textContent = 'Aujourd’hui';
        label = formatDay(day) + ' — ta surprise du jour, à découvrir';
      } else {
        meta.textContent = 'À découvrir';
        label = formatDay(day) + ' — surprise à découvrir';
      }
      button.appendChild(meta);
    }

    button.setAttribute('aria-label', label);
    if (info.status === 'locked') button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
    if (info.isToday) button.setAttribute('aria-current', 'date');
    else button.removeAttribute('aria-current');
  }

  function renderAll() {
    const phaseInfo = getCalendarPhase();
    for (let day = 1; day <= TOTAL_DAYS; day++) renderDoor(day, phaseInfo);
    renderProgress(phaseInfo);
    renderHeroStatus(phaseInfo);
    state.dayKey = getDayKey();
  }

  function onDoorClick(day) {
    const info = getDayInfo(day);
    if (info.status === 'locked') {
      nudgeLockedDoor(day);
      return;
    }
    openGift(day, doors[day]);
  }

  function nudgeLockedDoor(day) {
    showToast('Patience… cette surprise s’ouvrira le ' + formatDay(day) + '.');
    if (prefersReducedMotion()) return;
    const button = doors[day];
    button.classList.remove('door--nudge');
    void button.offsetWidth; // relance l'animation
    button.classList.add('door--nudge');
  }

  /* ======================================================================
     Toast & annonces accessibles
     ====================================================================== */
  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    // Laisse le temps au navigateur d'afficher l'élément avant la transition
    requestAnimationFrame(() => dom.toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('is-visible'), 3400);
  }

  function announce(message) {
    dom.announcer.textContent = '';
    setTimeout(() => { dom.announcer.textContent = message; }, 50);
  }

  /* ======================================================================
     Fenêtre de la surprise (modal)
     ====================================================================== */
  const supportsDialog = typeof dom.modal.showModal === 'function';
  let openToken = 0;

  function isModalOpen() {
    return dom.modal.hasAttribute('open');
  }

  function openGift(day, trigger) {
    const gift = gifts[day - 1];
    if (!gift || isModalOpen()) return;

    openToken++;
    const token = openToken;
    state.activeDay = day;
    state.returnFocus = trigger || document.activeElement;

    fillGiftContent(gift);
    resetModalState();

    dom.giftEyebrow.textContent = 'Jour ' + day + ' · ' + formatDay(day);
    dom.modal.setAttribute('aria-label', 'Surprise du ' + formatDay(day));

    showDialog();
    fxResize();

    if (state.discovered.has(day)) {
      showRevealed({ instant: true });
    } else if (scratch.supported) {
      prepareScratch(token);
    } else {
      enableScratchFallback();
    }
  }

  function fillGiftContent(gift) {
    dom.giftIcon.textContent = gift.icon;
    dom.giftCategory.textContent = gift.category;
    dom.giftTitle.textContent = gift.title;
    dom.giftMessage.textContent = gift.message;
  }

  function resetModalState() {
    dom.modal.classList.remove('is-closing');
    dom.scratchArea.className = 'scratch is-preparing';
    dom.scratchContent.setAttribute('aria-hidden', 'true');
    dom.giftDetails.hidden = true;
    dom.giftDetails.classList.remove('is-entering');
    dom.revealButton.hidden = false;
    dom.doneButton.hidden = true;
    setInstruction('Gratte la surface dorée pour découvrir ta surprise');

    scratch.revealed = false;
    scratch.active = false;
    scratch.drawing = false;
    scratch.distance = 0;
    scratch.lastPoint = null;
  }

  function setInstruction(text) {
    if (dom.giftInstruction.textContent !== text) dom.giftInstruction.textContent = text;
  }

  function showDialog() {
    document.body.classList.add('modal-open');
    if (supportsDialog) {
      try {
        dom.modal.showModal();
        return;
      } catch (error) { /* repli ci-dessous */ }
    }
    dom.modal.classList.add('gift-modal--fallback');
    dom.modal.setAttribute('open', '');
    dom.modalClose.focus();
  }

  function closeModal() {
    if (!isModalOpen() || state.isClosing) return;
    state.isClosing = true;
    scratch.active = false;
    scratch.drawing = false;
    openToken++; // invalide une préparation en cours

    const finish = () => {
      dom.modal.classList.remove('is-closing');
      if (supportsDialog && dom.modal.open) {
        try { dom.modal.close(); } catch (error) { /* ignoré */ }
      }
      dom.modal.removeAttribute('open');
      onModalClosed();
    };

    if (prefersReducedMotion()) {
      finish();
    } else {
      dom.modal.classList.add('is-closing');
      setTimeout(finish, 240);
    }
  }

  /** Nettoyage commun (fermeture animée, touche Échap, etc.) */
  function onModalClosed() {
    if (!state.isClosing && !document.body.classList.contains('modal-open')) return;
    state.isClosing = false;
    document.body.classList.remove('modal-open');
    const closedDay = state.activeDay;
    state.activeDay = null;
    fx.particles.length = 0;

    // Rend le focus à l'élément d'origine (ou à la porte si le bouton a disparu)
    let target = state.returnFocus;
    if (!target || target.hidden) target = closedDay ? doors[closedDay] : null;
    state.returnFocus = null;
    if (target && typeof target.focus === 'function' && document.contains(target)) {
      try { target.focus({ preventScroll: true }); } catch (error) { target.focus(); }
    }

    highlightPendingDoor();
  }

  function highlightPendingDoor() {
    const day = state.pendingHighlight;
    if (!day || !doors[day]) return;
    const door = doors[day];
    if (prefersReducedMotion()) {
      state.pendingHighlight = null;
      return;
    }
    door.classList.remove('door--just-discovered');
    void door.offsetWidth;
    door.classList.add('door--just-discovered');
    setTimeout(() => {
      door.classList.remove('door--just-discovered');
      if (state.pendingHighlight === day) state.pendingHighlight = null;
    }, 1500);
  }

  function bindModalEvents() {
    dom.modalClose.addEventListener('click', closeModal);
    dom.doneButton.addEventListener('click', closeModal);
    dom.revealButton.addEventListener('click', () => completeReveal({ viaButton: true }));

    // Touche Échap (dialog natif)
    dom.modal.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeModal();
    });
    // Si le navigateur ferme la fenêtre lui-même
    dom.modal.addEventListener('close', () => {
      if (document.body.classList.contains('modal-open')) {
        state.isClosing = true;
        onModalClosed();
      }
    });

    // Clic sur le fond assombri
    let pressedOnBackdrop = false;
    dom.modal.addEventListener('pointerdown', (event) => {
      pressedOnBackdrop = event.target === dom.modal;
    });
    dom.modal.addEventListener('click', (event) => {
      if (event.target === dom.modal && pressedOnBackdrop) closeModal();
      pressedOnBackdrop = false;
    });

    // Repli clavier si <dialog> n'est pas supporté : Échap + piège de focus
    document.addEventListener('keydown', (event) => {
      if (!isModalOpen() || supportsDialog) return;
      if (event.key === 'Escape') {
        closeModal();
      } else if (event.key === 'Tab') {
        const focusables = Array.from(
          dom.modal.querySelectorAll('button:not([hidden]), a[href]:not([hidden])')
        ).filter((el) => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    });

    dom.heroAction.addEventListener('click', () => {
      const phaseInfo = getCalendarPhase();
      if (phaseInfo.phase === 'during') openGift(phaseInfo.todayDay, dom.heroAction);
    });
  }

  /* ======================================================================
     Révélation de la surprise
     ====================================================================== */
  function showRevealed(options) {
    const instant = !!(options && options.instant);
    const gift = gifts[state.activeDay - 1];

    scratch.revealed = true;
    scratch.active = false;
    scratch.drawing = false;

    dom.scratchArea.classList.remove('is-preparing');
    dom.scratchArea.classList.add('is-revealed');
    if (instant) dom.scratchArea.classList.add('is-instant');
    dom.scratchContent.removeAttribute('aria-hidden');

    renderDetails(gift, !instant);

    dom.revealButton.hidden = true;
    dom.doneButton.hidden = false;
    setInstruction(instant ? 'Une surprise déjà découverte, à savourer encore' : 'Ta surprise est révélée ✦');
  }

  function renderDetails(gift, animate) {
    let hasDetails = false;

    // Image (facultative) — masquée proprement si elle ne se charge pas
    if (gift.image) {
      dom.giftImage.onerror = () => {
        dom.giftFigure.hidden = true;
        if (dom.giftLong.hidden && dom.giftCta.hidden) dom.giftDetails.hidden = true;
      };
      dom.giftImage.alt = gift.imageAlt || gift.title;
      dom.giftImage.src = gift.image;
      dom.giftFigure.hidden = false;
      hasDetails = true;
    } else {
      dom.giftImage.onerror = null;
      dom.giftImage.removeAttribute('src');
      dom.giftFigure.hidden = true;
    }

    // Message long (facultatif)
    dom.giftLong.textContent = gift.longMessage;
    dom.giftLong.hidden = !gift.longMessage;
    if (gift.longMessage) hasDetails = true;

    // Bouton d'action (facultatif)
    if (gift.ctaUrl) {
      dom.giftCta.href = gift.ctaUrl;
      dom.giftCta.textContent = gift.ctaLabel || 'Découvrir';
      dom.giftCta.hidden = false;
      hasDetails = true;
    } else {
      dom.giftCta.removeAttribute('href');
      dom.giftCta.hidden = true;
    }

    dom.giftDetails.hidden = !hasDetails;
    dom.giftDetails.classList.remove('is-entering');
    if (hasDetails && animate && !prefersReducedMotion()) {
      void dom.giftDetails.offsetWidth;
      dom.giftDetails.classList.add('is-entering');
    }
  }

  function completeReveal(options) {
    if (scratch.revealed || state.activeDay == null) return;
    const viaButton = !!(options && options.viaButton);
    const day = state.activeDay;
    const gift = gifts[day - 1];

    showRevealed({ instant: false });
    markDiscovered(day);
    celebrate();
    announce('Surprise révélée : ' + gift.title + (gift.message ? '. ' + gift.message : ''));

    if (viaButton) dom.giftTitle.focus();
    if (!prefersReducedMotion() && navigator.vibrate) {
      try { navigator.vibrate(18); } catch (error) { /* ignoré */ }
    }
  }

  function markDiscovered(day) {
    if (state.discovered.has(day)) return;
    state.discovered.add(day);
    saveDiscovered();
    state.pendingHighlight = day;
    renderAll();
  }

  /* ======================================================================
     Carte à gratter (Canvas)
     ====================================================================== */
  const scratch = {
    supported: false,
    ctx: null,
    width: 0,
    height: 0,
    brush: 24,
    active: false,
    drawing: false,
    revealed: false,
    lastPoint: null,
    lastCheck: 0,
    lastDust: 0,
    distance: 0
  };

  let fontsReady = Promise.resolve();

  function initScratch() {
    let ctx = null;
    try {
      ctx = dom.scratchCanvas.getContext('2d', { willReadFrequently: true });
    } catch (error) {
      ctx = null;
    }
    scratch.ctx = ctx;
    scratch.supported = !!ctx;
    if (!ctx) return;

    // Précharge les polices utilisées sur la surface dorée
    if (document.fonts && typeof document.fonts.load === 'function') {
      fontsReady = Promise.race([
        Promise.all([
          document.fonts.load('italic 500 28px "Cormorant Garamond"'),
          document.fonts.load('500 11px "Jost"')
        ]).catch(() => {}),
        wait(1600)
      ]);
    }

    const canvas = dom.scratchCanvas;

    if (window.PointerEvent) {
      canvas.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (!beginStroke(event.clientX, event.clientY)) return;
        event.preventDefault();
        try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ignoré */ }
      });
      canvas.addEventListener('pointermove', (event) => {
        if (!scratch.drawing) return;
        event.preventDefault();
        let points = [event];
        if (typeof event.getCoalescedEvents === 'function') {
          const coalesced = event.getCoalescedEvents();
          if (coalesced && coalesced.length) points = coalesced;
        }
        continueStroke(points);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
        canvas.addEventListener(type, endStroke);
      });
    } else {
      // Anciens navigateurs : souris + tactile
      canvas.addEventListener('mousedown', (event) => {
        if (event.button === 0 && beginStroke(event.clientX, event.clientY)) event.preventDefault();
      });
      window.addEventListener('mousemove', (event) => {
        if (scratch.drawing) continueStroke([event]);
      });
      window.addEventListener('mouseup', endStroke);

      canvas.addEventListener('touchstart', (event) => {
        const touch = event.touches[0];
        if (touch && beginStroke(touch.clientX, touch.clientY)) event.preventDefault();
      }, { passive: false });
      canvas.addEventListener('touchmove', (event) => {
        if (!scratch.drawing) return;
        event.preventDefault();
        continueStroke(Array.from(event.touches).slice(0, 1));
      }, { passive: false });
      canvas.addEventListener('touchend', endStroke);
      canvas.addEventListener('touchcancel', endStroke);
    }
  }

  function prepareScratch(token) {
    fontsReady
      .then(() => new Promise((resolve) => {
        // Attend que la modal soit mise en page (avec un repli si rAF est suspendu)
        requestAnimationFrame(() => requestAnimationFrame(resolve));
        setTimeout(resolve, 120);
      }))
      .then(() => {
        if (token !== openToken || scratch.revealed || !isModalOpen()) return;
        sizeScratchCanvas(false);
        scratch.active = true;
        dom.scratchArea.classList.remove('is-preparing');
      })
      .catch(() => {
        if (token === openToken) enableScratchFallback();
      });
  }

  /** Si Canvas n'est pas disponible : couverture statique + bouton « Révéler » */
  function enableScratchFallback() {
    dom.scratchArea.classList.add('scratch--no-canvas');
    dom.scratchArea.classList.remove('is-preparing');
    setInstruction('Ta surprise t’attend juste en dessous…');
  }

  /**
   * Ajuste la taille du canvas à la zone (avec la densité de pixels de l'écran).
   * preserve = true : conserve ce qui a déjà été gratté (redimensionnement).
   */
  function sizeScratchCanvas(preserve) {
    const canvas = dom.scratchCanvas;
    const ctx = scratch.ctx;
    const width = Math.max(1, dom.scratchArea.clientWidth);
    const height = Math.max(1, dom.scratchArea.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (preserve && width === scratch.width && height === scratch.height) return;

    let snapshot = null;
    if (preserve && canvas.width > 0 && canvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      snapshot.getContext('2d').drawImage(canvas, 0, 0);
    }

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scratch.width = width;
    scratch.height = height;
    scratch.brush = clamp(Math.min(width, height) * 0.085, 18, 32);

    if (snapshot) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(snapshot, 0, 0, width, height);
    } else {
      paintGoldSurface(ctx, width, height, state.activeDay);
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /** Étoile à quatre branches (étincelle) */
  function sparklePath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.closePath();
  }

  /** Dessine la surface dorée (effet feuille d'or brossée) */
  function paintGoldSurface(ctx, w, h, day) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // Dégradé de base champagne
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#B48E55');
    base.addColorStop(0.28, '#E2C992');
    base.addColorStop(0.52, '#C7A46A');
    base.addColorStop(0.76, '#EEDDB3');
    base.addColorStop(1, '#A98249');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Reflet doux
    const glow = ctx.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, Math.max(w, h) * 0.9);
    glow.addColorStop(0, 'rgba(255, 247, 226, 0.45)');
    glow.addColorStop(1, 'rgba(255, 247, 226, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Fines stries diagonales (métal brossé)
    ctx.lineWidth = 1;
    for (let x = -h; x < w; x += 5) {
      ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(110, 75, 30, 0.05)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    // Grain
    const grains = Math.round((w * h) / 28);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.12)';
    for (let i = 0; i < grains; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    ctx.fillStyle = 'rgba(90, 60, 20, 0.09)';
    for (let i = 0; i < grains; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);

    // Cadres décoratifs
    ctx.lineWidth = 1;
    roundRectPath(ctx, 10.5, 10.5, w - 21, h - 21, 12);
    ctx.strokeStyle = 'rgba(255, 249, 232, 0.6)';
    ctx.stroke();
    if (typeof ctx.setLineDash === 'function') ctx.setLineDash([1.5, 5]);
    roundRectPath(ctx, 17.5, 17.5, w - 35, h - 35, 8);
    ctx.strokeStyle = 'rgba(110, 75, 30, 0.35)';
    ctx.stroke();
    if (typeof ctx.setLineDash === 'function') ctx.setLineDash([]);

    // Étincelles dans les coins
    ctx.fillStyle = 'rgba(255, 250, 236, 0.85)';
    [[32, 32], [w - 32, 32], [32, h - 32], [w - 32, h - 32]].forEach(([x, y]) => {
      sparklePath(ctx, x, y, 5);
      ctx.fill();
    });

    // Étoile centrale
    const cx = w / 2;
    const cy = h / 2;
    ctx.shadowColor = 'rgba(255, 246, 220, 0.9)';
    ctx.shadowBlur = 14;
    sparklePath(ctx, cx, cy - 36, 11);
    ctx.fillStyle = '#FFF8E6';
    ctx.fill();
    ctx.shadowBlur = 0;

    // Texte gravé
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = clamp(w * 0.075, 22, 32);
    ctx.font = 'italic 500 ' + titleSize + 'px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = 'rgba(255, 250, 236, 0.55)';
    ctx.fillText('Gratte doucement…', cx, cy + 7);
    ctx.fillStyle = 'rgba(88, 56, 20, 0.85)';
    ctx.fillText('Gratte doucement…', cx, cy + 6);

    ctx.font = '500 ' + (w < 340 ? 10 : 11) + 'px "Jost", "Segoe UI", sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillStyle = 'rgba(88, 56, 20, 0.7)';
    if (day) ctx.fillText(('Ta surprise du ' + formatDay(day)).toUpperCase(), cx, cy + 38);

    ctx.restore();
  }

  function toCanvasPoint(clientX, clientY) {
    const rect = dom.scratchCanvas.getBoundingClientRect();
    const scaleX = scratch.width / (rect.width || 1);
    const scaleY = scratch.height / (rect.height || 1);
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  function beginStroke(clientX, clientY) {
    if (!scratch.active || scratch.revealed) return false;
    scratch.drawing = true;
    const point = toCanvasPoint(clientX, clientY);
    scratch.lastPoint = point;
    scratchSegment(point, point);
    dom.scratchArea.classList.add('has-started');
    emitDust(clientX, clientY);
    return true;
  }

  function continueStroke(events) {
    if (!scratch.drawing || !events.length) return;
    events.forEach((event) => {
      const point = toCanvasPoint(event.clientX, event.clientY);
      scratchSegment(scratch.lastPoint || point, point);
      scratch.lastPoint = point;
    });
    const last = events[events.length - 1];
    emitDust(last.clientX, last.clientY);
    checkScratchProgress(false);
  }

  function endStroke() {
    if (!scratch.drawing) return;
    scratch.drawing = false;
    scratch.lastPoint = null;
    checkScratchProgress(true);
  }

  /** Efface la surface le long du trait, avec un bord adouci */
  function scratchSegment(from, to) {
    const ctx = scratch.ctx;
    const r = scratch.brush;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = r * 1.6;
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x + 0.01, to.y);
    ctx.stroke();

    const soft = ctx.createRadialGradient(to.x, to.y, r * 0.6, to.x, to.y, r * 1.2);
    soft.addColorStop(0, 'rgba(0, 0, 0, 0.9)');
    soft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = soft;
    ctx.beginPath();
    ctx.arc(to.x, to.y, r * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    scratch.distance += Math.hypot(to.x - from.x, to.y - from.y) + 1;
  }

  /** Proportion de la surface déjà grattée (0 → 1) */
  function getClearedRatio() {
    try {
      const canvas = dom.scratchCanvas;
      const data = scratch.ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const stride = 4 * 7; // échantillonne 1 pixel sur 7
      let cleared = 0;
      let total = 0;
      for (let i = 3; i < data.length; i += stride) {
        total++;
        if (data[i] < 100) cleared++;
      }
      return total ? cleared / total : 0;
    } catch (error) {
      // Estimation de repli basée sur la distance parcourue
      const area = scratch.width * scratch.height || 1;
      return Math.min(1, (scratch.distance * scratch.brush * 1.6 * 0.7) / area);
    }
  }

  function checkScratchProgress(force) {
    if (scratch.revealed) return;
    const now = performance.now();
    if (!force && now - scratch.lastCheck < PROGRESS_CHECK_MS) return;
    scratch.lastCheck = now;

    const ratio = getClearedRatio();
    if (ratio >= REVEAL_THRESHOLD) {
      completeReveal({ viaButton: false });
    } else if (ratio > 0.42) {
      setInstruction('Encore un tout petit peu…');
    } else if (ratio > 0.18) {
      setInstruction('Continue, elle se dévoile…');
    }
  }

  /* ======================================================================
     Effets : poussière dorée & confettis (canvas plein écran dans la modal)
     ====================================================================== */
  const fx = { ctx: null, particles: [], running: false, last: 0, width: 0, height: 0 };

  const FX_COLORS = ['#C2A06A', '#E6D3A8', '#B8935A', '#F0DDB0', '#8A3244', '#6E1E2F'];
  const DUST_COLORS = ['#E9D6A8', '#C9A96E', '#F7ECD2', '#B8935A'];

  function initFx() {
    try { fx.ctx = dom.fxCanvas.getContext('2d'); } catch (error) { fx.ctx = null; }
  }

  function fxResize() {
    if (!fx.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = window.innerWidth;
    fx.height = window.innerHeight;
    dom.fxCanvas.width = Math.round(fx.width * dpr);
    dom.fxCanvas.height = Math.round(fx.height * dpr);
    fx.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fxStart() {
    if (fx.running || !fx.ctx) return;
    fx.running = true;
    fx.last = performance.now();
    requestAnimationFrame(fxFrame);
  }

  function fxFrame(now) {
    const ctx = fx.ctx;
    const dt = Math.min(48, now - fx.last) / 16.667; // 1 = une image à 60 fps
    fx.last = now;
    ctx.clearRect(0, 0, fx.width, fx.height);

    for (let i = fx.particles.length - 1; i >= 0; i--) {
      const p = fx.particles[i];
      p.age += dt * 16.667;
      if (p.age >= p.life) { fx.particles.splice(i, 1); continue; }

      const drag = Math.pow(p.drag, dt);
      p.vx *= drag;
      p.vy = p.vy * drag + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;

      const progress = p.age / p.life;
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      drawParticle(ctx, p, alpha * p.alpha);
    }

    if (fx.particles.length) {
      requestAnimationFrame(fxFrame);
    } else {
      fx.running = false;
      ctx.clearRect(0, 0, fx.width, fx.height);
    }
  }

  function drawParticle(ctx, p, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    const s = p.size;

    switch (p.shape) {
      case 'ribbon':
        ctx.scale(1, Math.cos(p.rotation * 2.2)); // effet « flottement »
        ctx.fillRect(-s / 2, -s / 5, s, s / 2.5);
        break;
      case 'heart': {
        const k = s / 2;
        ctx.beginPath();
        ctx.moveTo(0, k * 0.7);
        ctx.bezierCurveTo(-k * 1.5, -k * 0.3, -k * 0.55, -k * 1.35, 0, -k * 0.45);
        ctx.bezierCurveTo(k * 0.55, -k * 1.35, k * 1.5, -k * 0.3, 0, k * 0.7);
        ctx.fill();
        break;
      }
      case 'sparkle':
        sparklePath(ctx, 0, 0, s / 1.6);
        ctx.fill();
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
  }

  /** Fines paillettes d'or qui tombent pendant le grattage */
  function emitDust(clientX, clientY) {
    if (!fx.ctx || prefersReducedMotion()) return;
    const now = performance.now();
    if (now - scratch.lastDust < 45) return;
    scratch.lastDust = now;

    const count = 1 + Math.round(Math.random());
    for (let i = 0; i < count; i++) {
      fx.particles.push({
        shape: Math.random() < 0.25 ? 'sparkle' : 'dot',
        x: clientX + random(-6, 6),
        y: clientY + random(-6, 6),
        vx: random(-0.9, 0.9),
        vy: random(-1.2, 0.2),
        gravity: 0.07,
        drag: 0.97,
        size: random(1.5, 3.6),
        rotation: random(0, Math.PI),
        spin: random(-0.05, 0.05),
        color: pick(DUST_COLORS),
        alpha: 0.9,
        age: 0,
        life: random(550, 1000)
      });
    }
    fxStart();
  }

  /** Petite célébration (confettis dorés, quelques cœurs) */
  function celebrate() {
    if (!fx.ctx || prefersReducedMotion()) return;
    fxResize();
    const rect = dom.scratchArea.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height * 0.45;
    const pieces = window.innerWidth < 600 ? 60 : 85;

    for (let i = 0; i < pieces; i++) {
      const angle = -Math.PI / 2 + random(-1, 1) * (Math.PI * 0.55);
      const speed = random(4, 10.5);
      const roll = Math.random();
      fx.particles.push({
        shape: roll < 0.1 ? 'heart' : roll < 0.3 ? 'sparkle' : roll < 0.75 ? 'ribbon' : 'dot',
        x: originX + random(-30, 30),
        y: originY + random(-10, 10),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.16,
        drag: 0.975,
        size: random(5, 10),
        rotation: random(0, Math.PI * 2),
        spin: random(-0.18, 0.18),
        color: pick(FX_COLORS),
        alpha: 1,
        age: 0,
        life: random(1900, 3000)
      });
    }
    fxStart();
  }

  /* ======================================================================
     Décor : étoiles scintillantes de l'en-tête
     ====================================================================== */
  function createTwinkles() {
    if (!dom.sky) return;
    const count = window.innerWidth < 600 ? 12 : 22;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      star.className = 'twinkle';
      star.style.left = random(2, 98).toFixed(1) + '%';
      star.style.top = random(10, 92).toFixed(1) + '%';
      star.style.setProperty('--size', random(4, 10).toFixed(1) + 'px');
      star.style.setProperty('--dur', random(3, 6.5).toFixed(2) + 's');
      star.style.setProperty('--delay', (-random(0, 6)).toFixed(2) + 's');
      star.style.setProperty('--max', random(0.3, 0.75).toFixed(2));
      fragment.appendChild(star);
    }
    dom.sky.appendChild(fragment);
  }

  /* ======================================================================
     Mode développeur
     ====================================================================== */
  function setupDevBar() {
    const simulated = DEV_SIMULATED_DATE ? parseLocalDate(DEV_SIMULATED_DATE) : null;
    if (!DEV_MODE && !simulated) return;

    const parts = [];
    if (DEV_MODE) parts.push('Mode test : toutes les portes sont ouvertes');
    if (simulated) {
      parts.push('Date simulée : ' + simulated.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));
    }
    dom.devBarText.textContent = parts.join(' · ');
    dom.devBar.hidden = false;
    document.body.classList.add('has-dev-bar');

    dom.devReset.addEventListener('click', () => {
      if (!window.confirm('Réinitialiser toutes les surprises découvertes ?')) return;
      storage.remove(STORAGE_KEY);
      state.discovered.clear();
      state.pendingHighlight = null;
      renderAll();
      showToast('Calendrier réinitialisé');
    });
  }

  /* ======================================================================
     Événements globaux
     ====================================================================== */
  function bindGlobalEvents() {
    // Redimensionnement : canvas de grattage + confettis
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!isModalOpen()) return;
        fxResize();
        if (scratch.active && !scratch.revealed) sizeScratchCanvas(true);
      }, 120);
    });

    // Passage à minuit (page restée ouverte) ou retour sur l'onglet
    const refreshIfNewDay = () => {
      if (getDayKey() !== state.dayKey && !isModalOpen()) renderAll();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refreshIfNewDay();
    });
    setInterval(refreshIfNewDay, 30 * 1000);

    // Synchronise si le calendrier est ouvert dans un autre onglet
    window.addEventListener('storage', (event) => {
      if (event.key !== STORAGE_KEY) return;
      state.discovered = loadDiscovered();
      if (!isModalOpen()) renderAll();
    });
  }

  /* ======================================================================
     Démarrage
     ====================================================================== */
  function init() {
    applySettings();
    buildCalendar();
    renderAll();
    createTwinkles();
    initScratch();
    initFx();
    bindModalEvents();
    bindGlobalEvents();
    setupDevBar();
  }

  try {
    init();
  } catch (error) {
    // Aucune erreur n'est montrée à l'utilisateur ; trace discrète pour le débogage.
    if (window.console && console.warn) console.warn('[Calendrier de l’Avent]', error);
  }
})();
