(() => {
  const SERVICE_COORDS = [49.7885941, 30.1284105];
  const GOOGLE_MAPS_URL = 'https://maps.app.goo.gl/nAKPdUAEESYvemKy8';

  const SCHEDULE = {
    0: null, // Неділя
    1: { open: '09:00', close: '17:00', label: '09:00–17:00' },
    2: { open: '09:00', close: '17:00', label: '09:00–17:00' },
    3: { open: '09:00', close: '17:00', label: '09:00–17:00' },
    4: { open: '09:00', close: '17:00', label: '09:00–17:00' },
    5: { open: '09:00', close: '17:00', label: '09:00–17:00' },
    6: { open: '10:00', close: '14:00', label: '10:00–14:00' },
  };

  function toMinutes(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  function getKyivNowParts() {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Kyiv',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const parts = formatter.formatToParts(now);
    const map = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }

    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const dayIndex = weekdayMap[map.weekday] ?? now.getDay();
    const hour = Number(map.hour === '24' ? '0' : map.hour);
    const minute = Number(map.minute);

    return { dayIndex, minutesNow: hour * 60 + minute };
  }

  function getNextOpenText(dayIndex, minutesNow) {
    const today = SCHEDULE[dayIndex];
    if (today && minutesNow < toMinutes(today.open)) {
      return `Відчинимось сьогодні о ${today.open}`;
    }

    for (let offset = 1; offset <= 7; offset += 1) {
      const nextDay = (dayIndex + offset) % 7;
      const slot = SCHEDULE[nextDay];
      if (slot) {
        if (offset === 1) return `Відчинимось завтра о ${slot.open}`;
        if (nextDay === 1) return `Відчинимось у Пн о ${slot.open}`;
        return `Відчинимось о ${slot.open}`;
      }
    }
    return 'Зачинено';
  }

  function updateWorkingStatus() {
    const { dayIndex, minutesNow } = getKyivNowParts();
    const todaySlot = SCHEDULE[dayIndex];

    const isOpen =
      Boolean(todaySlot) &&
      minutesNow >= toMinutes(todaySlot.open) &&
      minutesNow < toMinutes(todaySlot.close);

    const statusText = isOpen
      ? `Зараз відчинено · до ${todaySlot.close}`
      : `Зараз зачинено · ${getNextOpenText(dayIndex, minutesNow)}`;

    const shortBadgeText = isOpen
      ? `Відчинено до ${todaySlot.close}`
      : 'Зараз зачинено';

    const headerPill = document.getElementById('headerStatusPill');
    const headerText = document.getElementById('headerStatusText');
    const heroBadge = document.getElementById('heroLiveBadge');
    const cardBadge = document.getElementById('cardStatusBadge');

    if (headerPill && headerText) {
      headerPill.classList.toggle('is-open', isOpen);
      headerPill.classList.toggle('is-closed', !isOpen);
      headerText.textContent = statusText;
    }

    if (heroBadge) {
      heroBadge.classList.toggle('is-open', isOpen);
      heroBadge.classList.toggle('is-closed', !isOpen);
      heroBadge.textContent = shortBadgeText;
    }

    if (cardBadge) {
      cardBadge.classList.toggle('is-open', isOpen);
      cardBadge.classList.toggle('is-closed', !isOpen);
      cardBadge.textContent = shortBadgeText;
    }

    const rows = document.querySelectorAll('#scheduleList li[data-day]');
    rows.forEach((row) => {
      row.classList.toggle('is-today', Number(row.dataset.day) === dayIndex);
    });
  }

  // Mobile Menu Drawer
  function initMobileMenu() {
    const toggle = document.getElementById('menuToggle');
    const drawer = document.getElementById('mobileDrawer');
    if (!toggle || !drawer) return;

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      drawer.hidden = !open;
    };

    toggle.addEventListener('click', () => {
      const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isExpanded);
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });
  }

  // Services Filter Tabs + Hero Quick Jump
  function initServiceTabs() {
    const tabs = document.querySelectorAll('.tab-btn[data-category]');
    const cards = document.querySelectorAll('#servicesGrid .service-card');
    const heroTiles = document.querySelectorAll('[data-filter-jump]');

    function applyFilter(category) {
      tabs.forEach((btn) => {
        const active = btn.dataset.category === category;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });

      cards.forEach((card) => {
        const matches = category === 'all' || card.dataset.category === category;
        card.hidden = !matches;
      });
    }

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.category));
    });

    heroTiles.forEach((tile) => {
      tile.addEventListener('click', () => {
        const targetCat = tile.dataset.filterJump;
        applyFilter(targetCat);
        const servicesEl = document.getElementById('services');
        if (servicesEl) {
          servicesEl.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
  }

  // Copy buttons + Toast
  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2400);
  }

  function initCopyButtons() {
    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const value = btn.getAttribute('data-copy');
        if (!value) return;
        try {
          await navigator.clipboard.writeText(value);
          showToast(`Скопійовано: ${value}`);
        } catch {
          showToast(value);
        }
      });
    });
  }

  // Interactive Map (Leaflet + Google Maps Switcher)
  function initMap() {
    const leafletContainer = document.getElementById('leafletMap');
    const googleFrame = document.getElementById('googleMapFrame');
    const fallbackBox = document.getElementById('mapFallback');
    const recenterBtn = document.getElementById('recenterMapBtn');
    const modeButtons = document.querySelectorAll('.map-tab[data-map-mode]');

    let mapInstance = null;
    let markerInstance = null;
    let currentMode = 'leaflet';

    if (typeof window.L !== 'undefined' && leafletContainer) {
      mapInstance = window.L.map(leafletContainer, {
        center: SERVICE_COORDS,
        zoom: 17,
        scrollWheelZoom: false,
      });

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(mapInstance);

      const customIcon = window.L.divIcon({
        className: 'custom-pin-wrap',
        html: '<div class="custom-pin"><span>П</span></div>',
        iconSize: [42, 42],
        iconAnchor: [21, 42],
        popupAnchor: [0, -38],
      });

      markerInstance = window.L.marker(SERVICE_COORDS, { icon: customIcon }).addTo(mapInstance);
      markerInstance
        .bindPopup(
          `<div class="map-popup">
            <strong>Сервісний центр «Перезапуск»</strong>
            <p>вул. Павліченко, 63, м. Біла Церква</p>
            <a href="${GOOGLE_MAPS_URL}" target="_blank" rel="noopener noreferrer">Прокласти маршрут ↗</a>
          </div>`
        )
        .openPopup();
    } else if (fallbackBox) {
      if (leafletContainer) leafletContainer.hidden = true;
      fallbackBox.hidden = false;
    }

    function setMapMode(mode) {
      currentMode = mode;
      modeButtons.forEach((btn) => {
        const isActive = btn.dataset.mapMode === mode;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', String(isActive));
      });

      if (mode === 'google') {
        if (leafletContainer) leafletContainer.hidden = true;
        if (fallbackBox) fallbackBox.hidden = true;
        if (googleFrame) {
          if (!googleFrame.src && googleFrame.dataset.src) {
            googleFrame.src = googleFrame.dataset.src;
          }
          googleFrame.hidden = false;
        }
        if (recenterBtn) recenterBtn.hidden = true;
      } else {
        if (googleFrame) googleFrame.hidden = true;
        if (mapInstance && leafletContainer) {
          leafletContainer.hidden = false;
          if (fallbackBox) fallbackBox.hidden = true;
          setTimeout(() => mapInstance.invalidateSize(), 60);
        } else if (fallbackBox) {
          fallbackBox.hidden = false;
        }
        if (recenterBtn) recenterBtn.hidden = false;
      }
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => setMapMode(btn.dataset.mapMode));
    });

    if (recenterBtn) {
      recenterBtn.addEventListener('click', () => {
        if (currentMode === 'leaflet' && mapInstance && markerInstance) {
          mapInstance.setView(SERVICE_COORDS, 17, { animate: true });
          markerInstance.openPopup();
        }
      });
    }
  }

  // Footer year
  function setCurrentYear() {
    const el = document.getElementById('currentYear');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateWorkingStatus();
    initMobileMenu();
    initServiceTabs();
    initCopyButtons();
    initMap();
    setCurrentYear();
    setInterval(updateWorkingStatus, 60000);
  });
})();
