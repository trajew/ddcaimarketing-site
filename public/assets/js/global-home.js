/* ==========================================================================
   DDC Global Homepage Interactions
   - Fully automated navbar (scroll progress, smart dark-over-hero adaptation,
     compact glass mode, scroll-spy + animated sliding underline indicator)
   - Cursor-tracked glass reflection spotlight on capability cards
   - Hero interactive market switcher (IN / UK / US / AU / UAE)
   - 3-Engine interactive pipeline tabs
   - Smooth scroll reveal observer
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Automated Navigation Bar ---------- */
  var header = document.querySelector('.d-header');
  var progressBar = document.querySelector('.d-scroll-progress');
  var heroBand = document.querySelector('.ddc-ascii-hero');
  var navList = document.querySelector('.d-nav');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.d-nav a[href^="#"]'));
  var indicator = document.querySelector('.d-nav-indicator');
  var menuBtn = document.querySelector('[data-menu-toggle]');
  var drawer = document.querySelector('[data-nav-drawer]');

  function moveIndicator(link) {
    if (!indicator || !navList || !link || window.innerWidth < 1024) {
      if (indicator) indicator.style.opacity = '0';
      return;
    }
    var listRect = navList.getBoundingClientRect();
    var rect = link.getBoundingClientRect();
    indicator.style.opacity = '1';
    indicator.style.width = rect.width + 'px';
    indicator.style.transform = 'translateX(' + (rect.left - listRect.left) + 'px)';
  }

  var sections = [];
  navLinks.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var sec = id ? document.getElementById(id) : null;
    if (sec) sections.push({ id: id, el: sec, link: a });
  });

  var lastActiveLink = null;
  var ticking = false;
  function updateNavOnScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    if (progressBar) {
      var pct = Math.min(100, Math.max(0, (y / docH) * 100));
      progressBar.style.width = pct.toFixed(1) + '%';
    }

    if (header) {
      header.classList.toggle('is-scrolled', y > 24);
      if (heroBand) {
        var heroBottom = heroBand.offsetTop + heroBand.offsetHeight - 80;
        header.classList.toggle('is-over-dark', y < heroBottom);
      }
    }

    // Scroll-spy active section link
    var current = null;
    var probe = y + 140;
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i];
      if (s.el.offsetTop <= probe) current = s.link;
    }
    if (current !== lastActiveLink) {
      navLinks.forEach(function (a) { a.classList.toggle('is-active', a === current); });
      lastActiveLink = current;
      moveIndicator(current);
    }
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateNavOnScroll);
    }
  }, { passive: true });
  window.addEventListener('resize', function () {
    if (drawer && window.innerWidth >= 1024 && drawer.classList.contains('is-open')) {
      drawer.classList.remove('is-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
    updateNavOnScroll();
    if (lastActiveLink) moveIndicator(lastActiveLink);
  });

  navLinks.forEach(function (a) {
    a.addEventListener('mouseenter', function () { moveIndicator(a); });
  });
  if (navList) {
    navList.addEventListener('mouseleave', function () { moveIndicator(lastActiveLink); });
  }

  // Auto-close mobile drawer on link tap or Esc
  if (drawer) {
    drawer.querySelectorAll('a, button').forEach(function (el) {
      el.addEventListener('click', function () {
        drawer.classList.remove('is-open');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        drawer.classList.remove('is-open');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  updateNavOnScroll();

  /* ---------- 2. Cursor-Tracked Glass Reflection Spotlight on Capability Cards ---------- */
  document.querySelectorAll('.d-bento-card, .d-cap-mini').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  });

  /* ---------- 3. Interactive Market Switcher ---------- */
  var MARKETS = {
    IN: {
      title: 'India Growth Desk',
      desc: 'Full-funnel paid search, Meta video, AI voice calling, WhatsApp API and CRM built for schools, clinics, real estate and B2B across 10 major cities.',
      tz: 'IST (UTC +5:30)',
      reg: 'DPDP Act & Rules'
    },
    UK: {
      title: 'United Kingdom Desk',
      desc: 'Lead generation and appointment pipelines for independent schools, private clinics, SaaS and B2B service firms across London, Manchester and Birmingham.',
      tz: 'GMT / BST',
      reg: 'UK GDPR & PECR'
    },
    US: {
      title: 'United States Desk',
      desc: 'High-intent Google Search, paid social funnels, speed-to-lead automation and CRM attribution for multi-location service brands and B2B teams.',
      tz: 'EST / PST',
      reg: 'State Privacy Ready'
    },
    AU: {
      title: 'Australia Desk',
      desc: 'ROI-tracked acquisition and consultation booking systems for education providers, clinics, property groups and local services in Sydney, Melbourne & Brisbane.',
      tz: 'AEST / AEDT',
      reg: 'Privacy Act / Spam Act'
    },
    AE: {
      title: 'UAE & Gulf Desk',
      desc: 'Bilingual-ready conversion funnels, WhatsApp concierge booking and RERA-conscious property and education campaigns across Dubai and Abu Dhabi.',
      tz: 'GST (UTC +4)',
      reg: 'UAE PDPL'
    }
  };

  var mTabs = document.querySelectorAll('[data-market-tab]');
  var mTitle = document.querySelector('[data-m-title]');
  var mDesc = document.querySelector('[data-m-desc]');
  var mTz = document.querySelector('[data-m-tz]');
  var mReg = document.querySelector('[data-m-reg]');
  var mView = document.querySelector('[data-m-view]');

  mTabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = btn.getAttribute('data-market-tab');
      var info = MARKETS[code];
      if (!info) return;
      mTabs.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      if (mView) mView.style.opacity = '0.35';
      setTimeout(function () {
        if (mTitle) mTitle.textContent = info.title;
        if (mDesc) mDesc.textContent = info.desc;
        if (mTz) mTz.textContent = info.tz;
        if (mReg) mReg.textContent = info.reg;
        if (mView) mView.style.opacity = '1';
      }, 120);
    });
  });

  /* ---------- 4. 3-Engine Switcher ---------- */
  var eTabs = document.querySelectorAll('[data-engine-tab]');
  var ePanels = document.querySelectorAll('[data-engine-panel]');
  eTabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-engine-tab');
      eTabs.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      ePanels.forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-engine-panel') === key);
      });
    });
  });

  /* ---------- 5. Staggered Scroll Reveal ---------- */
  var animEls = document.querySelectorAll('.d-anim');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    animEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });
    animEls.forEach(function (el) { io.observe(el); });
  }
})();
