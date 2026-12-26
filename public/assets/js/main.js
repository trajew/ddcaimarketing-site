/* ==========================================================================
   DDC AI Marketing - Lean Vanilla JS
   Handles: mobile menu, UTM/click-ID capture, all 9 lead forms & 3-step audit,
            DPDP & role filtering, scroll-driven enquiry journey, voice agent
            sample player + rate-limited trial, live ₹ calculator, case-study
            bar animation, lazy map, and non-overlapping popup.
   ========================================================================== */

(function () {
  'use strict';

  document.documentElement.classList.remove('no-js');
  document.documentElement.classList.add('js');

  /* Configure your live CRM webhook endpoint here when ready */
  var _pn = ['91', '99668', '66337'];
  function getOfficialPhoneRaw() { return _pn.join(''); }
  function getOfficialPhoneDisplay() { return '+' + _pn[0] + ' ' + _pn[1] + ' ' + _pn[2]; }

  var LIVE_CFG = window.DDC_LIVE_CONFIG || {};
  var CONFIG = {
    crmEndpoint: LIVE_CFG.crmEndpoint || 'https://script.google.com/macros/s/AKfycbzC62ijcKoYtv7e79FjmshKNEscFtDSQb7csRCIkAETEevMRZsskOgnYwrjR3Dk7iZz/exec',
    gtmId: LIVE_CFG.gtmId || '',
    ga4Id: LIVE_CFG.ga4Id || '',
    googleAdsId: LIVE_CFG.googleAdsId || '',
    clarityId: LIVE_CFG.clarityId || '',
    metaPixelId: LIVE_CFG.metaPixelId || '',
    linkedinId: LIVE_CFG.linkedinId || '',
    popupDelayMs: 60000,
    popupCooldownMs: 60000,
    voiceTrialCooldownMs: 2 * 60 * 1000
  };
  window.DDC_CONFIG = {
    crmEndpoint: CONFIG.crmEndpoint,
    gtmId: CONFIG.gtmId,
    ga4Id: CONFIG.ga4Id,
    googleAdsId: CONFIG.googleAdsId,
    clarityId: CONFIG.clarityId,
    metaPixelId: CONFIG.metaPixelId,
    linkedinId: CONFIG.linkedinId
  };

  /* ---------- 0. Separate Conversion Event Tracking (Form, Call, WA, Demo) ---------- */
  window.dataLayer = window.dataLayer || [];
  function trackEvent(name, detail) {
    var payload = Object.assign({ event: name, page_path: window.location.pathname }, detail || {}, ATTRIBUTION);
    window.dataLayer.push(payload);
    if (typeof window.gtag === 'function') {
      try { window.gtag('event', name, detail || {}); } catch (e) {}
    }
    if (typeof window.fbq === 'function' && name !== 'ddc_parent_excluded') {
      try { window.fbq('trackCustom', name, detail || {}); } catch (e) {}
    }
  }

  /* ---------- 0b. Deferred GTM, GA4, Google Ads, Clarity & Meta Loader (after main content) ---------- */
  function loadDeferredTracking() {
    if (CONFIG.gtmId) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      var gt = document.createElement('script');
      gt.async = true;
      gt.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CONFIG.gtmId);
      document.head.appendChild(gt);
    }
    if (CONFIG.ga4Id || CONFIG.googleAdsId) {
      var primaryId = CONFIG.ga4Id || CONFIG.googleAdsId;
      var gs = document.createElement('script');
      gs.async = true;
      gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(primaryId);
      document.head.appendChild(gs);
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      if (CONFIG.ga4Id) window.gtag('config', CONFIG.ga4Id);
      if (CONFIG.googleAdsId) window.gtag('config', CONFIG.googleAdsId);
    }
    if (CONFIG.clarityId) {
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window,document,'clarity','script',CONFIG.clarityId);
    }
    if (CONFIG.metaPixelId) {
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
      document,'script','https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CONFIG.metaPixelId);
      window.fbq('track', 'PageView');
    }
    if (CONFIG.linkedinId) {
      window._linkedin_partner_id = CONFIG.linkedinId;
      window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || [];
      window._linkedin_data_partner_ids.push(window._linkedin_partner_id);
      var li = document.createElement('script');
      li.async = true;
      li.src = 'https://snap.licdn.com/li.lms-analytics/insight.min.js';
      document.head.appendChild(li);
    }
  }
  window.addEventListener('load', function () {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(loadDeferredTracking, { timeout: 2500 });
    } else {
      setTimeout(loadDeferredTracking, 1200);
    }
  });

  /* ---------- 0c. Track Call & WhatsApp Clicks Separately ---------- */
  document.addEventListener('click', function (e) {
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) {
      trackEvent('ddc_call_click', { target: href });
    } else if (href.indexOf('wa.me/') !== -1) {
      trackEvent('ddc_whatsapp_click', { target: href.split('?')[0] });
    }
  });

  /* ---------- 0d. Quiet Next-Page Prefetch on Hover/Touch (<= 0.5s target) ---------- */
  var prefetched = {};
  function prefetchUrl(href) {
    if (!href || prefetched[href] || href.indexOf('http') === 0 || href.indexOf('#') === 0 || href.indexOf('tel:') === 0 || href.indexOf('mailto:') === 0) return;
    prefetched[href] = true;
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = href;
    document.head.appendChild(l);
  }
  document.addEventListener('mouseover', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchUrl(a.getAttribute('href'));
  }, { passive: true });
  document.addEventListener('touchstart', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (a) prefetchUrl(a.getAttribute('href'));
  }, { passive: true });

  /* ---------- 1. Persist UTM & Ad Click IDs ---------- */
  function captureAttribution() {
    var params = new URLSearchParams(window.location.search);
    var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
    var stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem('ddc_attr') || '{}');
    } catch (e) { stored = {}; }

    var changed = false;
    keys.forEach(function (k) {
      var val = params.get(k);
      if (val) {
        stored[k] = val;
        changed = true;
      }
    });
    if (changed) {
      try { sessionStorage.setItem('ddc_attr', JSON.stringify(stored)); } catch (e) {}
    }
    return stored;
  }
  var ATTRIBUTION = captureAttribution();

  /* ---------- 2. Mobile Menu Toggle + Site-Wide Scroll Progress ---------- */
  var menuBtn = document.querySelector('[data-menu-toggle]');
  var drawer = document.querySelector('[data-nav-drawer]');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      var open = drawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    drawer.querySelectorAll('a, button').forEach(function (el) {
      el.addEventListener('click', function () {
        drawer.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        drawer.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  var siteHeader = document.querySelector('.site-header');
  if (siteHeader) {
    var prog = document.createElement('div');
    prog.className = 'site-scroll-progress';
    prog.setAttribute('aria-hidden', 'true');
    siteHeader.appendChild(prog);
    var shTick = false;
    function updateSiteHeader() {
      shTick = false;
      var y = window.scrollY || window.pageYOffset || 0;
      var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      prog.style.width = Math.min(100, Math.max(0, (y / docH) * 100)).toFixed(1) + '%';
      siteHeader.classList.toggle('is-scrolled', y > 20);
    }
    window.addEventListener('scroll', function () {
      if (!shTick) { shTick = true; requestAnimationFrame(updateSiteHeader); }
    }, { passive: true });
    updateSiteHeader();
  }

  /* ---------- 3. Soft Reveal + Case Study Bars (once) ---------- */
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealEls = document.querySelectorAll('.reveal');
  var chartEls = document.querySelectorAll('.bar-chart');

  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    chartEls.forEach(function (el) { el.classList.add('is-animated'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          if (entry.target.classList.contains('bar-chart')) {
            entry.target.classList.add('is-animated');
          } else {
            entry.target.classList.add('is-visible');
          }
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { io.observe(el); });
    chartEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 4. Scroll-Driven Enquiry Journey + Visual Stage Art ---------- */
  var journeySteps = Array.prototype.slice.call(document.querySelectorAll('[data-journey-step]'));
  var journeyArts = Array.prototype.slice.call(document.querySelectorAll('[data-journey-art]'));
  var journeyDots = Array.prototype.slice.call(document.querySelectorAll('[data-journey-dot]'));
  var jTitle = document.querySelector('[data-journey-title]');
  var jDesc = document.querySelector('[data-journey-desc]');
  var jLabel = document.querySelector('[data-journey-label]');
  var jMetric = document.querySelector('[data-journey-metric]');
  var jTime = document.querySelector('[data-journey-time]');
  var jFill = document.querySelector('[data-journey-fill]');

  function setJourneyActive(index) {
    if (!journeySteps.length) return;
    var step = journeySteps[index];
    if (!step) return;
    journeySteps.forEach(function (s, i) {
      s.classList.toggle('is-active', i === index);
      s.setAttribute('aria-current', i === index ? 'step' : 'false');
    });
    journeyArts.forEach(function (a, i) {
      a.classList.toggle('is-active', i === index);
    });
    journeyDots.forEach(function (d, i) {
      d.classList.toggle('is-active', i === index);
      d.classList.toggle('is-done', i < index);
    });
    if (jLabel) jLabel.textContent = 'Step ' + (index + 1) + ' of ' + journeySteps.length;
    if (jTitle) jTitle.textContent = step.getAttribute('data-title') || '';
    if (jDesc) jDesc.textContent = step.getAttribute('data-desc') || '';
    if (jMetric) jMetric.textContent = step.getAttribute('data-metric') || '';
    if (jTime) jTime.textContent = step.getAttribute('data-time') || '';
    if (jFill) jFill.style.width = (((index + 1) / journeySteps.length) * 100) + '%';
  }

  if (journeySteps.length) {
    journeySteps.forEach(function (step, idx) {
      step.addEventListener('click', function () { setJourneyActive(idx); });
    });
    journeyDots.forEach(function (dot, idx) {
      dot.addEventListener('click', function () { setJourneyActive(idx); });
    });
    if ('IntersectionObserver' in window) {
      var jObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var idx = journeySteps.indexOf(entry.target);
            if (idx >= 0) setJourneyActive(idx);
          }
        });
      }, { rootMargin: '-36% 0px -46% 0px', threshold: 0 });
      journeySteps.forEach(function (s) { jObserver.observe(s); });
    }
    setJourneyActive(0);
  }

  /* ---------- 4b. Interactive CRM Pipeline Filter Pills ---------- */
  document.querySelectorAll('[data-crm-widget]').forEach(function (widget) {
    var pills = Array.prototype.slice.call(widget.querySelectorAll('[data-crm-filter]'));
    var rows = Array.prototype.slice.call(widget.querySelectorAll('[data-crm-status]'));
    var countEl = widget.querySelector('[data-crm-count]');
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var target = pill.getAttribute('data-crm-filter');
        pills.forEach(function (p) { p.classList.toggle('is-active', p === pill); });
        var visible = 0;
        rows.forEach(function (row) {
          var show = target === 'all' || row.getAttribute('data-crm-status') === target;
          row.classList.toggle('is-hidden', !show);
          if (show) visible += 1;
        });
        if (countEl) countEl.textContent = visible + (visible === 1 ? ' active lead' : ' active leads');
      });
    });
  });

  /* ---------- 5. Voice Agent Sample Player (preview mode) ---------- */
  var playBtn = document.querySelector('[data-voice-play]');
  var waveform = document.querySelector('[data-waveform]');
  var transcriptEl = document.querySelector('[data-voice-transcript]');
  var voiceTimer = null;
  var voicePlaying = false;
  var sampleLines = [
    'AI Agent: "Namaste! Thank you for reaching out about admissions. I am an automated assistant calling on behalf of the school admissions team. May I ask which grade you are enquiring for?"',
    'Caller: "Grade 6, looking for CBSE options near Jubilee Hills."',
    'AI Agent: "Great. We have limited seats for Grade 6 this term. Would you prefer a campus tour this Saturday at 10:30 AM or 11:30 AM? I will also send the directions on WhatsApp right away."',
    'Caller: "Saturday 10:30 AM works."',
    'AI Agent: "Confirmed for Saturday 10:30 AM. Our admissions counsellor will greet you at reception. Have a great day!"'
  ];

  function stopVoicePreview() {
    voicePlaying = false;
    if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; }
    if (waveform) waveform.classList.remove('is-playing');
    if (playBtn) {
      playBtn.setAttribute('aria-label', 'Play sample call transcript preview');
      playBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  if (playBtn) {
    playBtn.addEventListener('click', function () {
      if (voicePlaying) {
        stopVoicePreview();
        return;
      }
      var audioEl = document.querySelector('[data-voice-audio]');
      voicePlaying = true;
      if (waveform) waveform.classList.add('is-playing');
      playBtn.setAttribute('aria-label', 'Pause sample call preview');
      playBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

      if (audioEl && audioEl.getAttribute('src')) {
        audioEl.play().catch(function () {});
        audioEl.onended = stopVoicePreview;
      }

      var lineIdx = 0;
      if (transcriptEl) transcriptEl.textContent = sampleLines[0];
      voiceTimer = setInterval(function () {
        lineIdx += 1;
        if (lineIdx >= sampleLines.length) {
          stopVoicePreview();
          return;
        }
        if (transcriptEl) transcriptEl.textContent = sampleLines[lineIdx];
      }, 3400);
    });
  }

  /* ---------- 6. Interactive Admissions Revenue Calculator (₹) ---------- */
  function formatINR(num) {
    try {
      return '₹' + Math.round(num).toLocaleString('en-IN');
    } catch (e) {
      return '₹' + Math.round(num);
    }
  }

  document.querySelectorAll('[data-calculator]').forEach(function (calc) {
    var seatsIn = calc.querySelector('[data-calc-seats]');
    var feeIn = calc.querySelector('[data-calc-fee]');
    var yearsIn = calc.querySelector('[data-calc-years]');
    var seatsOut = calc.querySelector('[data-out-seats]');
    var feeOut = calc.querySelector('[data-out-fee]');
    var yearsOut = calc.querySelector('[data-out-years]');
    var annualOut = calc.querySelector('[data-out-annual]');
    var totalOut = calc.querySelector('[data-out-total]');
    var enqOut = calc.querySelector('[data-out-enquiries]');
    var summaryHidden = document.querySelector('input[name="calc_summary"]');

    function update() {
      var seats = parseInt(seatsIn ? seatsIn.value : 30, 10) || 0;
      var fee = parseInt(feeIn ? feeIn.value : 85000, 10) || 0;
      var years = parseInt(yearsIn ? yearsIn.value : 3, 10) || 1;
      var annual = seats * fee;
      var lifetime = annual * years;
      var estEnquiries = Math.round(seats * 8); // illustrative planning benchmark

      if (seatsOut) seatsOut.textContent = seats + ' seats';
      if (feeOut) feeOut.textContent = formatINR(fee) + ' / yr';
      if (yearsOut) yearsOut.textContent = years + (years === 1 ? ' yr' : ' yrs');
      if (annualOut) annualOut.textContent = formatINR(annual);
      if (totalOut) totalOut.textContent = formatINR(lifetime);
      if (enqOut) enqOut.textContent = '~' + estEnquiries.toLocaleString('en-IN') + ' enquiries';

      // Dynamic SVG revenue chart update
      var visits = Math.round(seats * 2.5);
      var fEnq = calc.querySelector('[data-funnel-enq]');
      var fVis = calc.querySelector('[data-funnel-vis]');
      var fAdm = calc.querySelector('[data-funnel-adm]');
      if (fEnq) fEnq.textContent = '~' + estEnquiries.toLocaleString('en-IN');
      if (fVis) fVis.textContent = '~' + visits.toLocaleString('en-IN');
      if (fAdm) fAdm.textContent = seats.toLocaleString('en-IN');

      var bar1 = calc.querySelector('[data-svg-bar-1]');
      var bar2 = calc.querySelector('[data-svg-bar-2]');
      var bar3 = calc.querySelector('[data-svg-bar-3]');
      var lbl1 = calc.querySelector('[data-svg-lbl-1]');
      var lbl2 = calc.querySelector('[data-svg-lbl-2]');
      var lbl3 = calc.querySelector('[data-svg-lbl-3]');
      var midYears = Math.max(1, Math.round(years / 2));
      var midVal = annual * midYears;
      var maxH = 104;
      var fmtShort = function (n) {
        if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
        if (n >= 100000) return '₹' + (n / 100000).toFixed(1) + ' L';
        return formatINR(n);
      };
      if (bar1 && bar2 && bar3) {
        var h1 = Math.max(12, Math.round((annual / lifetime) * maxH));
        var h2 = Math.max(20, Math.round((midVal / lifetime) * maxH));
        var h3 = maxH;
        bar1.setAttribute('y', String(126 - h1)); bar1.setAttribute('height', String(h1));
        bar2.setAttribute('y', String(126 - h2)); bar2.setAttribute('height', String(h2));
        bar3.setAttribute('y', String(126 - h3)); bar3.setAttribute('height', String(h3));
        if (lbl1) { lbl1.textContent = fmtShort(annual); lbl1.setAttribute('y', String(120 - h1)); }
        if (lbl2) { lbl2.textContent = fmtShort(midVal); lbl2.setAttribute('y', String(120 - h2)); }
        if (lbl3) { lbl3.textContent = fmtShort(lifetime); lbl3.setAttribute('y', String(120 - h3)); }
        var midAxis = calc.querySelector('[data-svg-mid-axis]');
        var endAxis = calc.querySelector('[data-svg-end-axis]');
        if (midAxis) midAxis.textContent = midYears + (midYears === 1 ? ' Year' : ' Years');
        if (endAxis) endAxis.textContent = years + (years === 1 ? ' Year' : ' Years');
      }

      if (summaryHidden) {
        summaryHidden.value = seats + ' empty seats, ' + formatINR(fee) + '/yr fee, ' + years + ' yrs stay = ' + formatINR(annual) + '/yr (' + formatINR(lifetime) + ' multi-year)';
      }
    }

    [seatsIn, feeIn, yearsIn].forEach(function (el) {
      if (el) el.addEventListener('input', update);
    });
    update();
  });

  /* ---------- 7. 3-Step Full Audit Form ---------- */
  document.querySelectorAll('[data-multistep]').forEach(function (form) {
    var steps = Array.prototype.slice.call(form.querySelectorAll('[data-step]'));
    var pills = Array.prototype.slice.call(form.querySelectorAll('[data-step-pill]'));
    var current = 0;

    function showStep(idx) {
      current = idx;
      steps.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
      pills.forEach(function (p, i) {
        p.classList.toggle('is-active', i === idx);
        p.classList.toggle('is-done', i < idx);
      });
    }

    form.querySelectorAll('[data-next-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var stepEl = steps[current];
        var required = stepEl.querySelectorAll('[required]');
        for (var i = 0; i < required.length; i++) {
          if (!required[i].checkValidity()) {
            required[i].reportValidity();
            return;
          }
        }
        if (current < steps.length - 1) showStep(current + 1);
      });
    });

    form.querySelectorAll('[data-prev-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (current > 0) showStep(current - 1);
      });
    });

    showStep(0);
  });

  /* ---------- 8. Universal Lead Form Handler (All 9 capture points) ---------- */
  function validateIndianPhone(raw) {
    var digits = (raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    if (digits.length === 11 && digits.indexOf('0') === 0) digits = digits.slice(1);
    return /^[6-9]\d{9}$/.test(digits) ? digits : null;
  }

  function buildThankYouUrl(payload) {
    var base = document.body.getAttribute('data-root') || '';
    var params = new URLSearchParams();
    params.set('form', payload.form_name);
    params.set('role', payload.role);
    if (payload.name) params.set('name', payload.name.split(' ')[0]);
    return base + 'thank-you/?' + params.toString();
  }

  document.querySelectorAll('form[data-lead-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msgEl = form.querySelector('.form-msg');
      if (msgEl) msgEl.textContent = '';

      // Honeypot bot check
      var hp = form.querySelector('input[name="website_url"]');
      if (hp && hp.value.trim() !== '') return;

      var formName = form.getAttribute('data-lead-form') || 'website_form';

      // Rate-limit voice agent trial ("Call me now") to prevent spam bombing
      if (formName === 'voice_agent_trial') {
        try {
          var lastCall = parseInt(localStorage.getItem('ddc_last_voice_trial') || '0', 10);
          if (Date.now() - lastCall < CONFIG.voiceTrialCooldownMs) {
            if (msgEl) msgEl.textContent = 'A trial call request was just sent. Please wait 2 minutes before trying again.';
            return;
          }
        } catch (err) {}
      }

      var isGlobalForm = formName === 'global_inquiry_form' || formName === 'global_popup_form' || formName === 'pain_audit_form' || formName === 'footer_callback_form';
      var phoneInput = form.querySelector('input[name="mobile"]');
      var rawPhone = phoneInput ? phoneInput.value : '';
      var cleanPhone = null;
      if (isGlobalForm) {
        var intlDigits = rawPhone.replace(/\D/g, '');
        cleanPhone = (intlDigits.length >= 7 && intlDigits.length <= 15) ? intlDigits : null;
        if (!cleanPhone) {
          if (msgEl) msgEl.textContent = 'Please enter a valid phone or WhatsApp number (include country code if outside India).';
          if (phoneInput) phoneInput.focus();
          return;
        }
      } else {
        cleanPhone = validateIndianPhone(rawPhone);
        if (!cleanPhone) {
          if (msgEl) msgEl.textContent = 'Please enter a valid 10-digit Indian mobile number.';
          if (phoneInput) phoneInput.focus();
          return;
        }
      }

      var consent = form.querySelector('input[name="consent"]');
      if (consent && !consent.checked) {
        if (msgEl) msgEl.textContent = 'Please tick the consent box so we can contact you regarding your request.';
        consent.focus();
        return;
      }

      var fd = new FormData(form);
      var role = fd.get('role') || 'other';
      var isParent = role === 'parent';

      var payload = {
        form_name: formName,
        page_url: window.location.href,
        page_path: window.location.pathname,
        name: String(fd.get('name') || '').trim(),
        school: String(fd.get('school') || '').trim(),
        role: role,
        mobile: '+91' + cleanPhone,
        email: String(fd.get('email') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        board: String(fd.get('board') || '').trim(),
        seats: String(fd.get('seats') || '').trim(),
        current_marketing: String(fd.get('current_marketing') || '').trim(),
        preferred_time: String(fd.get('preferred_time') || '').trim(),
        message: String(fd.get('message') || '').trim(),
        calc_summary: String(fd.get('calc_summary') || '').trim(),
        consent_given: true,
        is_qualified_candidate: !isParent, // excludes parents from sales list & ad data
        utm_source: ATTRIBUTION.utm_source || '',
        utm_medium: ATTRIBUTION.utm_medium || '',
        utm_campaign: ATTRIBUTION.utm_campaign || '',
        utm_term: ATTRIBUTION.utm_term || '',
        utm_content: ATTRIBUTION.utm_content || '',
        gclid: ATTRIBUTION.gclid || '',
        fbclid: ATTRIBUTION.fbclid || '',
        submitted_at: new Date().toISOString()
      };

      // Save locally for QA/demo inspection & handoff
      try {
        var queue = JSON.parse(localStorage.getItem('ddc_leads') || '[]');
        queue.push(payload);
        localStorage.setItem('ddc_leads', JSON.stringify(queue.slice(-25)));
        if (formName === 'voice_agent_trial') {
          localStorage.setItem('ddc_last_voice_trial', String(Date.now()));
        }
        // Mark phone unlocked & stop repeating popup once submitted
        localStorage.setItem('ddc_form_unlocked', '1');
        localStorage.setItem('ddc_popup_seen', String(Date.now()));
      } catch (err) {}

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Unlocking…';
      }

      var onDone = function () {
        if (isGlobalForm) {
          unlockOfficialPhoneEverywhere();
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Unlocked ✓';
          }
          var tel = 'tel:+' + getOfficialPhoneRaw();
          var wa = 'https://wa.me/' + getOfficialPhoneRaw() + '?text=Hi%20DDC%2C%20I%20just%20submitted%20my%20details%20for%20a%20growth%20audit.';
          var display = getOfficialPhoneDisplay();
          var box = document.createElement('div');
          box.className = 'ddc-unlocked-box';
          box.innerHTML = '<strong>Thank you' + (payload.name ? ', ' + payload.name.split(' ')[0] : '') + '! Our official desk is now unlocked:</strong>'
            + '<div class="ddc-unlocked-actions">'
            + '<a class="d-btn d-btn--primary" href="' + tel + '">Call ' + display + '</a>'
            + '<a class="d-btn d-btn--outline" href="' + wa + '" target="_blank" rel="noopener">WhatsApp Us</a>'
            + '</div>';
          var oldBox = form.parentNode.querySelector('.ddc-unlocked-box');
          if (oldBox) oldBox.remove();
          form.style.display = 'none';
          form.parentNode.appendChild(box);
          trackEvent('ddc_qualified_form_submit', { form_name: formName, lead_role: role });
        } else {
          window.location.href = buildThankYouUrl(payload);
        }
      };

      if (CONFIG.crmEndpoint) {
        var isGoogleSheet = CONFIG.crmEndpoint.indexOf('script.google.com') !== -1;
        fetch(CONFIG.crmEndpoint, {
          method: 'POST',
          mode: isGoogleSheet ? 'no-cors' : 'cors',
          headers: { 'Content-Type': isGoogleSheet ? 'text/plain;charset=utf-8' : 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true
        }).then(onDone).catch(onDone);
      } else {
        setTimeout(onDone, 180);
      }
    });
  });

  /* ---------- 9. Phone Unlock Helper + Repeating 60s Lead Popup Modal ---------- */
  var popupRepeatTimer = null;

  function unlockOfficialPhoneEverywhere() {
    var display = getOfficialPhoneDisplay();
    var tel = 'tel:+' + getOfficialPhoneRaw();
    var wa = 'https://wa.me/' + getOfficialPhoneRaw() + '?text=Hi%20DDC%2C%20I%20would%20like%20to%20discuss%20growth%20marketing.';
    document.querySelectorAll('[data-phone-slot]').forEach(function (el) {
      el.innerHTML = '<a href="' + tel + '" style="font-weight:700; color:#004AAD;">' + display + '</a>';
    });
    document.querySelectorAll('[data-wa-slot]').forEach(function (el) {
      el.innerHTML = '<a href="' + wa + '" target="_blank" rel="noopener" style="font-weight:700; color:#004AAD;">WhatsApp ' + display + ' →</a>';
    });
    document.querySelectorAll('[data-mobile-call]').forEach(function (el) {
      el.removeAttribute('data-open-lead-modal');
      el.setAttribute('href', tel);
      el.textContent = 'Call ' + display;
    });
    document.querySelectorAll('[data-mobile-wa]').forEach(function (el) {
      el.removeAttribute('data-open-lead-modal');
      el.setAttribute('href', wa);
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
      el.textContent = 'WhatsApp';
    });
    if (popupRepeatTimer) {
      clearTimeout(popupRepeatTimer);
      popupRepeatTimer = null;
    }
  }

  try {
    if (localStorage.getItem('ddc_form_unlocked') === '1') {
      unlockOfficialPhoneEverywhere();
    }
  } catch (e) {}

  var globalModal = document.querySelector('[data-global-popup]');
  if (globalModal) {
    function isUnlocked() {
      try { return localStorage.getItem('ddc_form_unlocked') === '1'; } catch (e) { return false; }
    }

    function openGlobalModal() {
      globalModal.classList.add('is-open');
      globalModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      var firstInp = globalModal.querySelector('input[name="name"]');
      if (firstInp && globalModal.querySelector('form').style.display !== 'none') {
        setTimeout(function () { try { firstInp.focus(); } catch (e) {} }, 120);
      }
    }

    function scheduleNextPopup() {
      if (popupRepeatTimer) clearTimeout(popupRepeatTimer);
      if (isUnlocked()) return;
      popupRepeatTimer = setTimeout(function () {
        if (!isUnlocked() && !globalModal.classList.contains('is-open')) {
          openGlobalModal();
        }
      }, 60000); // Re-appear every 60 seconds until form is filled
    }

    function closeGlobalModal() {
      globalModal.classList.remove('is-open');
      globalModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      scheduleNextPopup();
    }

    var gmClose = globalModal.querySelector('[data-popup-close]');
    if (gmClose) gmClose.addEventListener('click', closeGlobalModal);
    globalModal.addEventListener('click', function (e) {
      if (e.target === globalModal) closeGlobalModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && globalModal.classList.contains('is-open')) closeGlobalModal();
    });

    document.addEventListener('click', function (e) {
      var trg = e.target.closest ? e.target.closest('[data-open-lead-modal]') : null;
      if (trg) {
        e.preventDefault();
        openGlobalModal();
      }
    });

    // Start 60-second timer immediately if not yet submitted
    if (!isUnlocked()) {
      scheduleNextPopup();
    }
  }

  /* Legacy single-shot popup support on subpages (schools, services, etc.) */
  var popup = document.querySelector('[data-lead-popup]');
  var disablePopup = document.body.getAttribute('data-disable-popup') === 'true';
  if (popup && !disablePopup) {
    var seenAt = 0;
    try { seenAt = parseInt(localStorage.getItem('ddc_popup_seen') || '0', 10); } catch (e) {}
    var canShow = (Date.now() - seenAt) > (7 * 24 * 60 * 60 * 1000);

    function openPopup() {
      if (!canShow || popup.classList.contains('is-open')) return;
      canShow = false;
      popup.classList.add('is-open');
      try { localStorage.setItem('ddc_popup_seen', String(Date.now())); } catch (e) {}
    }

    function closePopup() {
      popup.classList.remove('is-open');
    }

    var closeBtn = popup.querySelector('[data-popup-close]');
    if (closeBtn) closeBtn.addEventListener('click', closePopup);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePopup();
    });

    if (canShow) {
      setTimeout(openPopup, 45000);
      document.addEventListener('mouseout', function (e) {
        if (e.clientY <= 4 && !e.relatedTarget && window.innerWidth >= 1024) {
          openPopup();
        }
      });
    }
  }

  /* ---------- 10. Lazy Map & Founder Video Loaders (load only when tapped) ---------- */
  document.querySelectorAll('[data-load-map]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var wrap = btn.closest('.map-lazy');
      if (!wrap) return;
      var src = btn.getAttribute('data-map-src');
      if (!src) return;
      wrap.innerHTML = '<iframe src="' + src + '" title="DDC AI Marketing Office Location, Hyderabad" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>';
    });
  });

  document.querySelectorAll('[data-founder-video]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var url = btn.getAttribute('data-video-url');
      var status = btn.closest('.founder-video-card');
      var note = status ? status.querySelector('[data-founder-video-note]') : null;
      if (url) {
        window.open(url, '_blank', 'noopener');
      } else if (note) {
        note.textContent = 'Ready for your 60-second YouTube or MP4 intro link - paste data-video-url to enable playback.';
      }
    });
  });

  /* ---------- 11. Thank-you Page Context ---------- */
  var tyTitle = document.querySelector('[data-ty-title]');
  var tyCopy = document.querySelector('[data-ty-copy]');
  var tyTag = document.querySelector('[data-ty-tag]');
  if (tyTitle && tyCopy) {
    var qs = new URLSearchParams(window.location.search);
    var role = qs.get('role') || '';
    var firstName = qs.get('name') || '';
    var formName = qs.get('form') || '';
    if (role === 'parent') {
      if (tyTag) tyTag.textContent = 'Parent enquiry noted';
      tyTitle.textContent = 'We work with schools, not direct student admissions';
      tyCopy.textContent = 'DDC AI Marketing helps school owners and principals run marketing and admissions systems. Because you selected Parent, we have kept your details out of our agency sales list and ad tracking. Please contact the school directly for fee details or admission dates.';
    } else {
      var greet = firstName ? 'Thank you, ' + firstName + '.' : 'Thank you - your request is received.';
      tyTitle.textContent = greet;
      if (formName === 'voice_agent_trial') {
        tyCopy.textContent = 'Your demo call request is queued (available during Indian business hours). In the meantime, you can also message us on WhatsApp or call ' + getOfficialPhoneDisplay() + ' directly.';
      } else if (formName === 'crm_demo') {
        tyCopy.textContent = 'We have received your Admissions CRM demo request and will confirm your preferred slot on WhatsApp shortly.';
      } else if (formName === 'calculator_report') {
        tyCopy.textContent = 'Your empty-seats revenue estimate is saved. Our team will send a short summary and practical next steps on WhatsApp.';
      } else {
        tyCopy.textContent = 'Our team will message you on WhatsApp shortly and confirm your free admissions audit call. No obligation, no pressure.';
      }
      // Conversion hook (tracks form vs demo separately; excludes parents!)
      var evtName = (formName === 'crm_demo' || formName === 'voice_agent_trial') ? 'ddc_demo_booking' : 'ddc_qualified_form_submit';
      trackEvent(evtName, {
        form_name: formName || 'audit_form',
        lead_role: role || 'school'
      });
    }
  }
  /* ---------- 12. Full-Bleed Letter-to-Letter Rainbow ASCII Morph (Dark Blue Theme) ---------- */
  var asciiCanvas = document.querySelector('[data-ddc-ascii]');
  if (asciiCanvas && asciiCanvas.getContext) {
    (function () {
      var ctx = asciiCanvas.getContext('2d');
      var bandEl = asciiCanvas.closest('.ddc-ascii-band');
      var labelEl = document.querySelector('[data-ascii-label]');
      var countEl = document.querySelector('[data-ascii-count]');
      var hintEl = document.querySelector('[data-ascii-hint]');
      var aboveEl = document.querySelector('[data-ascii-above]');
      var belowEl = document.querySelector('[data-ascii-below]');
      var PHRASES = [
        'DDC',
        'PERFORMANCE',
        'GOOGLE ADS',
        'META ADS',
        'AI VOICE',
        'STRATEGY',
        'BRANDING',
        'MAINLINE ADS',
        'SOCIAL MEDIA',
        'MOTION VIDEO',
        'INFLUENCER',
        'WEB & APPS',
        'SEO & LOCAL',
        'AEO & AI',
        'ORM & TRUST',
        'TVC SCRIPTS',
        'WHATSAPP API',
        'CRM TRACKING',
        'AI WORKFLOW',
        'LEAD GEN'
      ];
      var PHRASE_COPY = {
        'DDC':          { above: 'WE ARE',       below: 'YOUR GROWTH PARTNER' },
        'PERFORMANCE':  { above: 'WE DO',        below: 'FOR YOUR BUSINESS' },
        'GOOGLE ADS':   { above: 'WE RUN',       below: 'THAT ACTUALLY CONVERT' },
        'META ADS':     { above: 'WE SCALE',     below: 'FROM SCROLL TO SALE' },
        'AI VOICE':     { above: 'WE DEPLOY',    below: 'THAT CALLS IN SECONDS' },
        'STRATEGY':     { above: 'WE PLAN',      below: 'BEFORE YOU SPEND' },
        'BRANDING':     { above: 'WE BUILD',     below: 'PEOPLE INSTANTLY TRUST' },
        'MAINLINE ADS': { above: 'WE AMPLIFY',   below: 'ACROSS YOUR CITY' },
        'SOCIAL MEDIA': { above: 'WE TURN',      below: 'INTO DAILY ENQUIRIES' },
        'MOTION VIDEO': { above: 'WE CRAFT',     below: 'THAT STOPS THE SCROLL' },
        'INFLUENCER':   { above: 'WE CONNECT',   below: 'REAL LOCAL VOICES' },
        'WEB & APPS':   { above: 'WE ENGINEER',  below: 'BUILT FOR SPEED & SALES' },
        'SEO & LOCAL':  { above: 'WE RANK',      below: 'WHERE BUYERS SEARCH' },
        'AEO & AI':     { above: 'WE OPTIMIZE',  below: 'FOR CHATGPT & AI SEARCH' },
        'ORM & TRUST':  { above: 'WE PROTECT',   below: 'EVERY GOOGLE REVIEW' },
        'TVC SCRIPTS':  { above: 'WE WRITE',     below: 'STORIES THAT SELL' },
        'WHATSAPP API': { above: 'WE AUTOMATE',  below: 'WITHOUT MISSED CHATS' },
        'CRM TRACKING': { above: 'WE TRACK',     below: 'EVERY RUPEE & DOLLAR' },
        'AI WORKFLOW':  { above: 'WE CONNECT',   below: 'ZERO MANUAL WORK' },
        'LEAD GEN':     { above: 'WE DELIVER',   below: 'READY-TO-BUY PIPELINE' }
      };
      var HOVER_COPY = { above: 'WE ARE', below: 'BUILT FOR REAL GROWTH' };
      var HOVER_PHRASE = 'DDC';
      var swapFlip = 0; // Flips fill <-> stroke on EVERY single text change!
      var swapTimer = null;
      var glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-*/=:.';
      var off = document.createElement('canvas');
      var octx = off.getContext('2d');
      var particles = [];
      var phraseIdx = 0;
      var resumeIdx = 0;
      var activeText = PHRASES[0];
      var cw = 0, ch = 0, fontSize = 11;
      var isVisible = false;
      var isHovering = false;
      var isDdcMode = false;
      var rafId = null;
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var lastSwitch = 0;
      var lastScramble = 0;
      var HOLD_MS = 2400;
      var DDC_HOLD_MS = 3800; // Stay slightly longer on DDC so highlight shines
      var explodePhase = null; // { start, duration, targetText }
      var pointer = { x: -9999, y: -9999, active: false };
      var textBounds = { left: 0, right: 0, top: 0, bottom: 0 };
      var pcbTraces = [];
      var pcbComponents = [];
      var pcbInitW = 0, pcbInitH = 0;

      // Build crisp 45-degree chamfered PCB circuit traces radiating from central chip hub (dark mode!)
      function initPcbNetwork() {
        pcbTraces = [];
        pcbComponents = [];
        pcbInitW = cw;
        pcbInitH = ch;
        var cx = cw / 2;
        var cy = ch / 2;
        var chipHalf = Math.round(Math.min(cw, ch) * 0.085);
        var perSide = cw < 640 ? 6 : 10;

        function buildTrace(side, idx, total) {
          var frac = (idx + 0.5) / total - 0.5; // -0.5 .. 0.5
          var spread = frac * 2;
          var pts = [];
          var x, y;
          var jog = Math.abs(spread) * 0.8 + 0.15;
          var dirSign = spread >= 0 ? 1 : -1;

          if (side === 0) { // Top
            x = cx + spread * chipHalf * 0.88;
            y = cy - chipHalf;
            pts.push({ x: x, y: y });
            var len1 = ch * (0.08 + Math.random() * 0.06);
            y -= len1; pts.push({ x: x, y: y });
            var diag = ch * (0.07 + jog * 0.10);
            x += dirSign * diag * 1.15; y -= diag * 0.7; pts.push({ x: x, y: y });
            x += dirSign * cw * (0.05 + Math.random() * 0.14); y -= diag * 0.3; pts.push({ x: x, y: y });
            pts.push({ x: x + dirSign * cw * 0.12, y: -20 });
          } else if (side === 1) { // Bottom
            x = cx + spread * chipHalf * 0.88;
            y = cy + chipHalf;
            pts.push({ x: x, y: y });
            var lenB = ch * (0.08 + Math.random() * 0.06);
            y += lenB; pts.push({ x: x, y: y });
            var diagB = ch * (0.07 + jog * 0.10);
            x += dirSign * diagB * 1.15; y += diagB * 0.7; pts.push({ x: x, y: y });
            x += dirSign * cw * (0.05 + Math.random() * 0.14); y += diagB * 0.3; pts.push({ x: x, y: y });
            pts.push({ x: x + dirSign * cw * 0.12, y: ch + 20 });
          } else if (side === 2) { // Left
            x = cx - chipHalf;
            y = cy + spread * chipHalf * 0.88;
            pts.push({ x: x, y: y });
            var lenL = cw * (0.07 + Math.random() * 0.05);
            x -= lenL; pts.push({ x: x, y: y });
            var diagL = Math.min(cw, ch) * (0.08 + jog * 0.14);
            x -= diagL; y += dirSign * diagL * 0.75; pts.push({ x: x, y: y });
            x -= cw * (0.08 + Math.random() * 0.12); pts.push({ x: x, y: y });
            x -= cw * 0.10; y += dirSign * ch * (0.08 + Math.random() * 0.10); pts.push({ x: x, y: y });
            pts.push({ x: -20, y: y });
          } else { // Right
            x = cx + chipHalf;
            y = cy + spread * chipHalf * 0.88;
            pts.push({ x: x, y: y });
            var lenR = cw * (0.07 + Math.random() * 0.05);
            x += lenR; pts.push({ x: x, y: y });
            var diagR = Math.min(cw, ch) * (0.08 + jog * 0.14);
            x += diagR; y += dirSign * diagR * 0.75; pts.push({ x: x, y: y });
            x += cw * (0.08 + Math.random() * 0.12); pts.push({ x: x, y: y });
            x += cw * 0.10; y += dirSign * ch * (0.08 + Math.random() * 0.10); pts.push({ x: x, y: y });
            pts.push({ x: cw + 20, y: y });
          }

          // Precompute cumulative segment lengths for constant-speed pulse travel
          var segs = [];
          var totalLen = 0;
          for (var s = 0; s < pts.length - 1; s++) {
            var dx = pts[s + 1].x - pts[s].x;
            var dy = pts[s + 1].y - pts[s].y;
            var dl = Math.sqrt(dx * dx + dy * dy);
            segs.push({ x1: pts[s].x, y1: pts[s].y, x2: pts[s + 1].x, y2: pts[s + 1].y, len: dl, start: totalLen });
            totalLen += dl;
          }

          var isPink = (idx % 5 === 2 && side >= 2) || (idx === perSide - 2 && side === 3);
          pcbTraces.push({
            pts: pts,
            segs: segs,
            totalLen: totalLen,
            speed: 0.14 + Math.random() * 0.16,
            offset: Math.random() * 3000,
            tailLen: 60 + Math.random() * 95,
            isMagenta: isPink,
            width: (idx % 3 === 0) ? 2.0 : 1.25
          });

          // Tiny SMD pads/resistors along outer segments like the reference board
          if (idx % 2 === 0 && pts.length >= 4) {
            var pMid = pts[2];
            pcbComponents.push({
              x: pMid.x + (Math.random() - 0.5) * 24,
              y: pMid.y + (Math.random() - 0.5) * 18,
              w: side >= 2 ? 12 : 6,
              h: side >= 2 ? 5 : 10,
              lit: Math.random() > 0.45
            });
          }
        }

        for (var sd = 0; sd < 4; sd++) {
          for (var i = 0; i < perSide; i++) {
            buildTrace(sd, i, perSide);
          }
        }
      }

      function pointAlongTrace(tr, dist) {
        if (dist <= 0) return { x: tr.pts[0].x, y: tr.pts[0].y };
        if (dist >= tr.totalLen) return { x: tr.pts[tr.pts.length - 1].x, y: tr.pts[tr.pts.length - 1].y };
        for (var i = 0; i < tr.segs.length; i++) {
          var sg = tr.segs[i];
          if (dist <= sg.start + sg.len) {
            var f = sg.len > 0 ? (dist - sg.start) / sg.len : 0;
            return { x: sg.x1 + (sg.x2 - sg.x1) * f, y: sg.y1 + (sg.y2 - sg.y1) * f };
          }
        }
        return { x: tr.pts[0].x, y: tr.pts[0].y };
      }

      // Centered ASCII lockup with room above & below for big bold fill/stroke headlines
      function getLockupLayout(text) {
        var hasCaps = !!(aboveEl && belowEl);
        var maxW = cw * 0.90;
        var maxH = hasCaps ? ch * (cw < 768 ? 0.25 : (text === 'DDC' ? 0.36 : 0.30)) : ch * 0.66;
        octx.font = '900 ' + Math.round(maxH) + 'px "Space Grotesk", system-ui, -apple-system, Arial, sans-serif';
        var testSize = maxH;
        var w = octx.measureText(text).width;
        if (w > maxW) testSize = testSize * (maxW / w);
        var yCenter = hasCaps ? (cw < 768 ? ch * 0.42 : ch * 0.49) : ch * 0.50;
        return {
          stacked: false,
          lines: [
            { str: text, size: Math.round(testSize), y: yCenter + testSize * 0.03, spacing: 0, weight: '900' }
          ]
        };
      }

      // Draw Dark Microchip PCB Board + Travelling Electric Signal Pulses (with center shield for front text!)
      function drawAmbientEdgeField(now) {
        if (pcbTraces.length === 0 || Math.abs(pcbInitW - cw) > 40 || Math.abs(pcbInitH - ch) > 40) {
          initPcbNetwork();
        }

        var cx = cw / 2;
        var cy = ch / 2;
        var chipHalf = Math.round(Math.min(cw, ch) * 0.085);

        // Deep dark-mode PCB board base
        var bg = ctx.createRadialGradient(cx, cy, chipHalf * 0.4, cx, cy, Math.max(cw, ch) * 0.72);
        bg.addColorStop(0, '#07142B');
        bg.addColorStop(0.45, '#040B1A');
        bg.addColorStop(1, '#02050D');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);

        // Draw faint static PCB copper/cobalt traces
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (var i = 0; i < pcbTraces.length; i++) {
          var tr = pcbTraces[i];
          ctx.beginPath();
          ctx.moveTo(tr.pts[0].x, tr.pts[0].y);
          for (var k = 1; k < tr.pts.length; k++) {
            ctx.lineTo(tr.pts[k].x, tr.pts[k].y);
          }
          ctx.lineWidth = tr.width;
          ctx.strokeStyle = tr.isMagenta
            ? 'rgba(217, 70, 239, 0.16)'
            : 'rgba(29, 108, 242, 0.24)';
          ctx.stroke();

          // Via hole dot at bends
          var bend = tr.pts[1];
          if (bend) {
            ctx.fillStyle = tr.isMagenta ? 'rgba(244, 114, 182, 0.28)' : 'rgba(56, 189, 248, 0.25)';
            ctx.beginPath();
            ctx.arc(bend.x, bend.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Subtle metallic SMD micro-components scattered along outer circuit board
        for (var c = 0; c < pcbComponents.length; c++) {
          var comp = pcbComponents[c];
          ctx.fillStyle = comp.lit ? 'rgba(148, 163, 184, 0.26)' : 'rgba(30, 58, 138, 0.28)';
          ctx.fillRect(comp.x - comp.w / 2, comp.y - comp.h / 2, comp.w, comp.h);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.lineWidth = 0.7;
          ctx.strokeRect(comp.x - comp.w / 2, comp.y - comp.h / 2, comp.w, comp.h);
        }

        // Central Silicon Microchip silhouette (subtle dark-mode metallic bevel!)
        ctx.save();
        ctx.fillStyle = 'rgba(15, 29, 54, 0.52)';
        ctx.strokeStyle = isDdcMode ? 'rgba(56, 189, 248, 0.55)' : 'rgba(56, 189, 248, 0.26)';
        ctx.lineWidth = 1.6;
        ctx.fillRect(cx - chipHalf, cy - chipHalf, chipHalf * 2, chipHalf * 2);
        ctx.strokeRect(cx - chipHalf, cy - chipHalf, chipHalf * 2, chipHalf * 2);
        var innerH = chipHalf * 0.72;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.fillRect(cx - innerH, cy - innerH, innerH * 2, innerH * 2);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)';
        ctx.strokeRect(cx - innerH, cy - innerH, innerH * 2, innerH * 2);
        ctx.restore();

        // Travelling Electric Signals (bright cyan/blue + occasional magenta data packets!)
        if (!reduce) {
          var speedMult = isDdcMode ? 1.55 : (explodePhase ? 2.1 : 1.0);
          var alphaMult = isDdcMode ? 1.25 : 1.0;

          for (var p = 0; p < pcbTraces.length; p++) {
            var t = pcbTraces[p];
            var period = t.totalLen + t.tailLen + 260;
            var headDist = ((now * t.speed * speedMult + t.offset) % period);
            var tailDist = Math.max(0, headDist - t.tailLen);
            if (headDist <= 4 || tailDist >= t.totalLen) continue;

            var pHead = pointAlongTrace(t, Math.min(t.totalLen, headDist));
            var pTail = pointAlongTrace(t, tailDist);

            var grad = ctx.createLinearGradient(pTail.x, pTail.y, pHead.x, pHead.y);
            if (t.isMagenta) {
              grad.addColorStop(0, 'rgba(232, 121, 249, 0)');
              grad.addColorStop(0.65, 'rgba(244, 114, 182, ' + Math.min(0.85, 0.55 * alphaMult).toFixed(2) + ')');
              grad.addColorStop(1, 'rgba(255, 228, 246, ' + Math.min(1, 0.95 * alphaMult).toFixed(2) + ')');
            } else {
              grad.addColorStop(0, 'rgba(29, 108, 242, 0)');
              grad.addColorStop(0.6, 'rgba(56, 189, 248, ' + Math.min(0.9, 0.65 * alphaMult).toFixed(2) + ')');
              grad.addColorStop(1, 'rgba(224, 242, 254, ' + Math.min(1, 0.95 * alphaMult).toFixed(2) + ')');
            }

            ctx.beginPath();
            ctx.moveTo(pTail.x, pTail.y);
            // Include intermediate vertices between tail and head so signal hugs 45° corners cleanly!
            for (var si = 0; si < t.segs.length; si++) {
              var sg = t.segs[si];
              if (sg.start > tailDist && sg.start < headDist) {
                ctx.lineTo(sg.x1, sg.y1);
              }
            }
            ctx.lineTo(pHead.x, pHead.y);
            ctx.lineWidth = t.width + 1.1;
            ctx.strokeStyle = grad;
            ctx.stroke();

            // Glowing tip node
            ctx.beginPath();
            ctx.arc(pHead.x, pHead.y, t.width + 1.1, 0, Math.PI * 2);
            ctx.fillStyle = t.isMagenta ? 'rgba(253, 242, 248, 0.95)' : 'rgba(224, 242, 254, 0.95)';
            ctx.fill();
          }
        }

        // Smooth dark readability shield strictly behind the front ASCII text so letters stay 100% undisturbed!
        var shieldRx = Math.max(cw * 0.28, (textBounds.right - textBounds.left) * 0.62);
        var shieldRy = Math.max(ch * 0.22, (textBounds.bottom - textBounds.top) * 0.66);
        var scx = (textBounds.left + textBounds.right) / 2 || cx;
        var scy = (textBounds.top + textBounds.bottom) / 2 || cy;
        ctx.save();
        ctx.translate(scx, scy);
        ctx.scale(shieldRx, shieldRy);
        var veil = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1.0);
        veil.addColorStop(0, 'rgba(4, 9, 20, 0.72)');
        veil.addColorStop(0.65, 'rgba(4, 9, 20, 0.56)');
        veil.addColorStop(1, 'rgba(4, 9, 20, 0)');
        ctx.fillStyle = veil;
        ctx.beginPath();
        ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }

      function shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
        return arr;
      }

      // Sample each individual letter separately (supports stacked WE ARE small + DDC BIG!)
      function sampleLetters(text) {
        off.width = cw;
        off.height = ch;
        octx.clearRect(0, 0, cw, ch);
        octx.textBaseline = 'middle';
        octx.textAlign = 'left';

        var stepX = cw < 560 ? 8 : cw < 960 ? 10 : 12;
        var stepY = cw < 560 ? 9 : cw < 960 ? 11 : 13;
        fontSize = Math.max(7, stepY - 1);

        var layout = getLockupLayout(text);
        var buckets = [];
        var letterIdx = 0;

        for (var li = 0; li < layout.lines.length; li++) {
          var ln = layout.lines[li];
          var str = ln.str;
          var sp = ln.spacing || 0;
          var lStepX = (layout.stacked && li === 0) ? Math.max(6, stepX - 3) : stepX;
          var lStepY = (layout.stacked && li === 0) ? Math.max(7, stepY - 3) : stepY;

          octx.font = ln.weight + ' ' + ln.size + 'px "Space Grotesk", system-ui, -apple-system, Arial, sans-serif';
          // Measure total width including optional letter spacing
          var widths = [];
          var fullW = 0;
          for (var mc = 0; mc < str.length; mc++) {
            var mw = octx.measureText(str.charAt(mc)).width;
            widths.push(mw);
            fullW += mw + (mc < str.length - 1 ? sp : 0);
          }

          var curX = (cw - fullW) / 2;
          for (var c = 0; c < str.length; c++) {
            var chChar = str.charAt(c);
            var charW = widths[c];
            var drawX = curX;
            curX += charW + sp;
            if (chChar === ' ') continue;

            octx.clearRect(0, 0, cw, ch);
            octx.fillStyle = '#FFFFFF';
            octx.fillText(chChar, drawX, ln.y);

            var minX = Math.max(0, Math.floor(drawX - lStepX));
            var maxX = Math.min(cw - 1, Math.ceil(drawX + charW + lStepX));
            var boxW = Math.max(1, maxX - minX);
            var img = octx.getImageData(minX, 0, boxW, ch).data;

            var pts = [];
            var sumX = 0, sumY = 0;
            for (var y = Math.floor(lStepY / 2); y < ch; y += lStepY) {
              for (var lx = Math.floor(lStepX / 2); lx < boxW; lx += lStepX) {
                if (img[(y * boxW + lx) * 4 + 3] > 110) {
                  var px = minX + lx;
                  pts.push({ x: px, y: y, letterIdx: letterIdx, small: (layout.stacked && li === 0) });
                  sumX += px;
                  sumY += y;
                }
              }
            }

            if (pts.length > 0) {
              var cx = sumX / pts.length;
              var cy = sumY / pts.length;
              for (var p = 0; p < pts.length; p++) {
                pts[p].angle = Math.atan2(pts[p].y - cy, pts[p].x - cx);
                pts[p].lcx = cx;
                pts[p].lcy = cy;
              }
              shuffle(pts);
              buckets.push(pts);
              letterIdx++;
            }
          }
        }

        // Update exact text bounding box for hover detection & edge-only ambient masking
        var bx0 = cw, bx1 = 0, by0 = ch, by1 = 0;
        for (var bk = 0; bk < buckets.length; bk++) {
          var blist = buckets[bk];
          for (var bi = 0; bi < blist.length; bi++) {
            var bp = blist[bi];
            if (bp.x < bx0) bx0 = bp.x;
            if (bp.x > bx1) bx1 = bp.x;
            if (bp.y < by0) by0 = bp.y;
            if (bp.y > by1) by1 = bp.y;
          }
        }
        if (bx1 > bx0 && by1 > by0) {
          textBounds = { left: bx0, right: bx1, top: by0, bottom: by1 };
          positionHeroCaps();
        }

        return { buckets: buckets, totalLetters: buckets.length };
      }

      // Dynamically hug above & below headlines tightly to the exact top/bottom of the center ASCII word
      function positionHeroCaps() {
        if (!aboveEl || !belowEl) return;
        var gap = cw < 768 ? 16 : 22;
        var minTop = cw < 768 ? 82 : 90;
        var aboveH = aboveEl.offsetHeight || (cw < 768 ? 36 : 74);
        var belowH = belowEl.offsetHeight || (cw < 768 ? 28 : 58);
        var maxBelowTop = ch - (cw < 768 ? 268 : 138) - belowH;

        var aboveTop = Math.max(minTop, Math.round(textBounds.top - aboveH - gap));
        var belowTop = Math.min(maxBelowTop, Math.round(textBounds.bottom + gap));

        aboveEl.style.top = aboveTop + 'px';
        aboveEl.style.bottom = 'auto';
        belowEl.style.top = belowTop + 'px';
        belowEl.style.bottom = 'auto';
      }

      function checkDdcMode(text) {
        return text === 'DDC';
      }

      function applyCaptionFlip(copy, flipEven, animate) {
        if (!aboveEl || !belowEl || !copy) return;
        var update = function () {
          aboveEl.textContent = copy.above;
          belowEl.textContent = copy.below;
          aboveEl.classList.toggle('is-fill', flipEven);
          aboveEl.classList.toggle('is-stroke', !flipEven);
          belowEl.classList.toggle('is-fill', !flipEven);
          belowEl.classList.toggle('is-stroke', flipEven);
          aboveEl.classList.remove('is-swapping-above');
          belowEl.classList.remove('is-swapping-below');
          positionHeroCaps();
        };
        if (swapTimer) { clearTimeout(swapTimer); swapTimer = null; }
        if (animate && !reduce) {
          aboveEl.classList.add('is-swapping-above');
          belowEl.classList.add('is-swapping-below');
          swapTimer = setTimeout(update, 180);
        } else {
          update();
        }
      }

      var lastCapKey = '';
      function updateMeta(animate) {
        isDdcMode = checkDdcMode(activeText);
        if (bandEl) {
          bandEl.classList.toggle('is-ddc-active', isDdcMode);
        }
        var capKey = isHovering ? '__HOVER__' : (phraseIdx + ':' + activeText);
        if (capKey !== lastCapKey) {
          var firstLoad = lastCapKey === '';
          lastCapKey = capKey;
          // Deterministic parity: even slides = Above Fill / Below Stroke; odd slides = Above Stroke / Below Fill!
          var aboveIsFill = isHovering ? true : (phraseIdx % 2 === 0);
          var copy = isHovering ? HOVER_COPY : (PHRASE_COPY[activeText] || { above: 'WE DO', below: 'FOR YOUR BUSINESS' });
          applyCaptionFlip(copy, aboveIsFill, animate && !firstLoad);
        }
        if (labelEl) labelEl.textContent = isHovering ? 'WE ARE DDC' : activeText;
        if (countEl) {
          if (isHovering) {
            countEl.textContent = 'DDC MODE';
          } else {
            var n = phraseIdx + 1;
            countEl.textContent = (n < 10 ? '0' + n : n) + ' / ' + PHRASES.length;
          }
        }
        if (hintEl) {
          hintEl.textContent = isHovering ? 'Move out to resume' : 'Hover or click';
        }
      }

      function assignLetterMorph(sampled, instant, now, fromExplosion) {
        var buckets = sampled.buckets;
        var numNew = Math.max(1, buckets.length);
        var flatTargets = [];
        for (var b = 0; b < buckets.length; b++) {
          for (var k = 0; k < buckets[b].length; k++) {
            flatTargets.push(buckets[b][k]);
          }
        }
        var need = flatTargets.length;

        // Grow pool if the new word has more glyphs than current pool
        if (particles.length < need) {
          for (var m = particles.length; m < need; m++) {
            var tgt0 = flatTargets[m];
            var originIdx = Math.floor(Math.random() * Math.max(1, particles.length));
            var seedP = particles.length > 0 ? particles[originIdx] : null;
            particles.push({
              x: instant ? tgt0.x : (seedP ? seedP.x : tgt0.lcx + (Math.random() - 0.5) * 80),
              y: instant ? tgt0.y : (seedP ? seedP.y : tgt0.lcy + (Math.random() - 0.5) * 80),
              sx: 0, sy: 0,
              cx: 0, cy: 0,
              tx: tgt0.x, ty: tgt0.y,
              vx: 0, vy: 0,
              tStart: now,
              tDur: 780,
              letterIdx: tgt0.letterIdx,
              char: glyphs.charAt(Math.floor(Math.random() * glyphs.length)),
              rate: 0.025 + Math.random() * 0.045,
              alpha: instant ? 1 : 0,
              sAlpha: instant ? 1 : 0,
              tAlpha: 1,
              sparkSeed: Math.random() * 100
            });
          }
        }

        // Group currently active visible particles separately from dormant faded-out ones
        var oldGroups = {};
        var oldKeys = [];
        var dormantPool = [];
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          if (p.alpha > 0.08) {
            var key = (p.letterIdx !== undefined) ? p.letterIdx : 0;
            if (!oldGroups[key]) {
              oldGroups[key] = [];
              oldKeys.push(key);
            }
            oldGroups[key].push(i);
          } else {
            dormantPool.push(i);
          }
        }
        oldKeys.sort(function (a, b) { return a - b; });
        var numOld = Math.max(1, oldKeys.length);

        // Build per-letter active pools (shuffled inside each letter so no line-to-line sweep)
        for (var g = 0; g < oldKeys.length; g++) {
          shuffle(oldGroups[oldKeys[g]]);
        }
        shuffle(dormantPool);

        // Distribute active particles proportionally across every NEW letter first
        var assigned = new Array(particles.length);
        var activeFlat = [];
        for (var og = 0; og < oldKeys.length; og++) {
          var list = oldGroups[oldKeys[og]];
          for (var li = 0; li < list.length; li++) {
            activeFlat.push(list[li]);
          }
        }
        var totalActive = activeFlat.length;

        // Interleave active & dormant so visible letters split cleanly across ALL target letters
        var letterPools = [];
        for (var lb = 0; lb < numNew; lb++) letterPools.push([]);
        for (var ai = 0; ai < totalActive; ai++) {
          var destL = Math.min(numNew - 1, Math.floor((ai / Math.max(1, totalActive)) * numNew));
          letterPools[destL].push(activeFlat[ai]);
        }

        // Pair each target letter's points with its own assigned active pool, topping up with dormant
        var dormantCursor = 0;
        for (var tb = 0; tb < numNew; tb++) {
          var tgtBucket = buckets[tb];
          var srcPool = letterPools[tb];
          for (var tk = 0; tk < tgtBucket.length; tk++) {
            var pIdx;
            if (tk < srcPool.length) {
              pIdx = srcPool[tk];
            } else if (dormantCursor < dormantPool.length) {
              pIdx = dormantPool[dormantCursor++];
              // Spawn dormant glyph right near an active source letter so it blossoms from the word
              if (totalActive > 0 && !instant) {
                var seedIdx = activeFlat[Math.floor((tb / Math.max(1, numNew)) * (totalActive - 1))];
                particles[pIdx].x = particles[seedIdx].x + (Math.random() - 0.5) * 18;
                particles[pIdx].y = particles[seedIdx].y + (Math.random() - 0.5) * 18;
              }
            } else {
              // Fallback: pull any unassigned particle
              for (var fb = 0; fb < particles.length; fb++) {
                if (!assigned[fb]) { pIdx = fb; break; }
              }
            }
            if (pIdx === undefined) continue;
            var pt = particles[pIdx];
            var t = tgtBucket[tk];
            assigned[pIdx] = true;

            pt.sx = pt.x;
            pt.sy = pt.y;
            pt.tx = t.x;
            pt.ty = t.y;
            pt.letterIdx = t.letterIdx;
            pt.sAlpha = pt.alpha;
            pt.tAlpha = 1;

            // Create an organic curved Bezier arc per letter (distinct swirls, NO flat line sweep)
            var dx = pt.tx - pt.sx;
            var dy = pt.ty - pt.sy;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var perpX = dist > 1 ? -dy / dist : 0;
            var perpY = dist > 1 ? dx / dist : -1;
            var arcDir = (t.letterIdx % 2 === 0 ? 1 : -1);
            var arcMag = Math.min(130, Math.max(24, dist * 0.28)) * (0.55 + Math.random() * 0.75) * arcDir;
            if (fromExplosion) {
              arcMag = arcMag * 0.45 + (Math.random() - 0.5) * 90;
            }
            pt.cx = (pt.sx + pt.tx) / 2 + perpX * arcMag;
            pt.cy = (pt.sy + pt.ty) / 2 + perpY * arcMag;

            // Per-letter staggered delay so you literally watch letter 1, letter 2, letter 3 transform!
            var staggerStep = Math.min(60, 360 / Math.max(1, numNew));
            var delay = fromExplosion
              ? (Math.random() * 140)
              : (t.letterIdx * staggerStep + Math.random() * 75);
            pt.tStart = now + delay;
            pt.tDur = (fromExplosion ? 680 : 720) + Math.random() * 240;

            if (instant) {
              pt.x = pt.tx;
              pt.y = pt.ty;
              pt.alpha = 1;
              pt.tStart = now - 2000;
            }
          }
        }

        // Fade out any surplus particles cleanly inside their paired letter region
        for (var r = 0; r < particles.length; r++) {
          if (assigned[r]) continue;
          var ex = particles[r];
          var mappedIdx = Math.floor(((ex.letterIdx || 0) / Math.max(1, numOld)) * numNew) % numNew;
          var destBucket = buckets[mappedIdx] || buckets[0];
          var anchor = destBucket[Math.floor(Math.random() * destBucket.length)] || { x: cw / 2, y: ch / 2 };
          ex.sx = ex.x;
          ex.sy = ex.y;
          ex.tx = anchor.x + (Math.random() - 0.5) * 32;
          ex.ty = anchor.y + (Math.random() - 0.5) * 32;
          ex.cx = (ex.sx + ex.tx) / 2 + (Math.random() - 0.5) * 90;
          ex.cy = (ex.sy + ex.ty) / 2 + (Math.random() - 0.5) * 90;
          ex.sAlpha = ex.alpha;
          ex.tAlpha = 0;
          ex.tStart = now + Math.random() * 120;
          ex.tDur = 520 + Math.random() * 200;
          if (instant) {
            ex.alpha = 0;
            ex.tStart = now - 2000;
          }
        }
      }

      function triggerExplosionTo(targetText, now, originX, originY) {
        activeText = targetText;
        updateMeta(true);
        explodePhase = {
          start: now,
          duration: 380,
          targetText: targetText
        };
        var ox = (originX !== undefined) ? originX : cw / 2;
        var oy = (originY !== undefined) ? originY : ch / 2;

        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          var dx = p.x - ox;
          var dy = p.y - oy;
          var dist = Math.sqrt(dx * dx + dy * dy) || 1;
          var angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
          var speed = 7 + Math.random() * 18 + Math.max(0, 140 - dist) * 0.06;
          p.vx = Math.cos(angle) * speed;
          p.vy = Math.sin(angle) * speed;
        }
      }

      function transitionTo(text, now, fromExplosion) {
        activeText = text;
        updateMeta(true);
        assignLetterMorph(sampleLetters(text), false, now, !!fromExplosion);
        lastSwitch = now;
      }

      function nextPhrase(now) {
        phraseIdx = (phraseIdx + 1) % PHRASES.length;
        resumeIdx = phraseIdx;
        explodePhase = null;
        transitionTo(PHRASES[phraseIdx], now, false);
      }

      function resize(instant) {
        var rect = asciiCanvas.getBoundingClientRect();
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        cw = Math.max(300, Math.floor(rect.width));
        ch = Math.max(200, Math.floor(rect.height));
        asciiCanvas.width = cw * dpr;
        asciiCanvas.height = ch * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        updateMeta();
        assignLetterMorph(sampleLetters(activeText), instant, performance.now(), false);
      }

      function render(now) {
        ctx.clearRect(0, 0, cw, ch);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Finish explosion burst & magnetically morph into WE ARE DDC
        if (!reduce && explodePhase && (now - explodePhase.start) >= explodePhase.duration) {
          var target = explodePhase.targetText;
          explodePhase = null;
          transitionTo(target, now, true);
        }

        // Auto-cycle only when NOT hovering
        var currentHold = isDdcMode ? DDC_HOLD_MS : HOLD_MS;
        if (!reduce && !isHovering && !explodePhase && (now - lastSwitch) > currentHold) {
          nextPhrase(now);
        }

        var scrambleInterval = isDdcMode ? 60 : 100;
        var scramble = !reduce && (now - lastScramble) > scrambleInterval;
        if (scramble) lastScramble = now;

        // Global animation clocks
        var hueOffset = reduce ? 0 : (now * (isDdcMode ? 0.085 : 0.032)) % 360;

        // Special DDC blinking beacon + diagonal shimmer sweep (ONLY when DDC or WE ARE DDC)
        var ddcBeacon = 1;
        var ddcFlash = 0;
        var shimmerX = -9999;
        if (isDdcMode && !reduce) {
          // Crisp rhythmic pulse + occasional bright blink flash
          var cycle = (now % 1400) / 1400;
          ddcBeacon = 0.72 + 0.28 * Math.sin(now * 0.0085);
          // Double-blink highlight peak
          if (cycle > 0.78 && cycle < 0.86) ddcFlash = 1;
          else if (cycle > 0.90 && cycle < 0.96) ddcFlash = 0.85;
          shimmerX = ((now * 0.65) % (cw + 380)) - 190;
        }

        // Draw subtle perimeter-only ambient glow & constellation (OUTSIDE text only!)
        drawAmbientEdgeField(now);

        // Fast single-pass pulsing halo behind DDC / stacked WE ARE (small) + DDC (BIG!)
        if (isDdcMode && !reduce && !explodePhase && (now - lastSwitch) > 360) {
          var haloFade = Math.min(1, ((now - lastSwitch) - 360) / 480);
          var haloLayout = getLockupLayout(activeText);
          ctx.save();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          var glowAlpha = haloFade * (ddcFlash > 0.4 ? 0.30 : (0.08 + 0.09 * (0.5 + 0.5 * Math.sin(now * 0.0085))));
          var grad = ctx.createLinearGradient(0, 0, cw, 0);
          grad.addColorStop(0, 'hsla(' + hueOffset.toFixed(0) + ', 100%, 62%, ' + glowAlpha.toFixed(3) + ')');
          grad.addColorStop(0.5, 'hsla(' + ((hueOffset + 120) % 360).toFixed(0) + ', 100%, 65%, ' + (glowAlpha * 1.15).toFixed(3) + ')');
          grad.addColorStop(1, 'hsla(' + ((hueOffset + 240) % 360).toFixed(0) + ', 100%, 62%, ' + glowAlpha.toFixed(3) + ')');
          ctx.fillStyle = grad;
          ctx.shadowColor = ddcFlash > 0.4 ? 'rgba(255, 255, 255, 0.8)' : 'hsla(' + ((hueOffset + 140) % 360).toFixed(0) + ', 100%, 65%, 0.6)';
          ctx.shadowBlur = ddcFlash > 0.4 ? 38 : 22;

          for (var hl = 0; hl < haloLayout.lines.length; hl++) {
            var hLine = haloLayout.lines[hl];
            ctx.font = hLine.weight + ' ' + hLine.size + 'px "Space Grotesk", system-ui, -apple-system, Arial, sans-serif';
            var hsp = hLine.spacing || 0;
            var hTotal = 0;
            var hWidths = [];
            for (var hc = 0; hc < hLine.str.length; hc++) {
              var hcw = ctx.measureText(hLine.str.charAt(hc)).width;
              hWidths.push(hcw);
              hTotal += hcw + (hc < hLine.str.length - 1 ? hsp : 0);
            }
            var hCurX = (cw - hTotal) / 2;
            for (var hx = 0; hx < hLine.str.length; hx++) {
              ctx.fillText(hLine.str.charAt(hx), hCurX, hLine.y);
              hCurX += hWidths[hx] + hsp;
            }
          }
          ctx.restore();
        }

        ctx.shadowBlur = 0;
        ctx.font = '700 ' + fontSize + 'px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];

          if (!reduce) {
            if (explodePhase) {
              // Random explosive scatter physics
              p.x += p.vx;
              p.y += p.vy;
              p.vx *= 0.945;
              p.vy *= 0.945;
              if (scramble && Math.random() < 0.25) {
                p.char = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
              }
            } else {
              // Smooth curved letter-to-letter Bezier transition
              var elapsed = now - p.tStart;
              if (elapsed <= 0) {
                // Waiting for staggered letter takeoff
              } else if (elapsed < p.tDur) {
                var u = elapsed / p.tDur;
                var e = easeInOutCubic(u);
                var inv = 1 - e;
                p.x = inv * inv * p.sx + 2 * inv * e * p.cx + e * e * p.tx;
                p.y = inv * inv * p.sy + 2 * inv * e * p.cy + e * e * p.ty;
                p.alpha = p.sAlpha + (p.tAlpha - p.sAlpha) * e;
                if (scramble && Math.random() < 0.22) {
                  p.char = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
                }
              } else {
                // Settled on letter - subtle hover magnetism near cursor if hovering WE ARE DDC
                var targetX = p.tx;
                var targetY = p.ty;
                if (isHovering && pointer.active) {
                  var pdx = p.tx - pointer.x;
                  var pdy = p.ty - pointer.y;
                  var pdist = Math.sqrt(pdx * pdx + pdy * pdy);
                  if (pdist < 90 && pdist > 0.1) {
                    var push = (1 - pdist / 90) * 14;
                    targetX += (pdx / pdist) * push;
                    targetY += (pdy / pdist) * push;
                  }
                }
                p.x += (targetX - p.x) * 0.18;
                p.y += (targetY - p.y) * 0.18;
                p.alpha += (p.tAlpha - p.alpha) * 0.16;

                if (scramble && p.alpha > 0.12 && Math.random() < (isDdcMode ? p.rate * 2.1 : p.rate)) {
                  p.char = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
                }
              }
            }
          }

          if (p.alpha < 0.03) continue;

          var hue = (hueOffset + (p.x / cw) * 280) % 360;
          var sat = isDdcMode ? 98 : 92;
          var light = isDdcMode ? 70 : 68;
          var alpha = p.alpha;

          if (isDdcMode && !reduce) {
            // Diagonal white-hot shimmer sweep passing through DDC glyphs
            var dShim = Math.abs((p.x + p.y * 0.35) - shimmerX);
            var isSpark = Math.sin(now * 0.018 + p.sparkSeed) > 0.92;
            if (dShim < 55) {
              light = 94;
              sat = 100;
            } else if (ddcFlash > 0.4 && (i % 3 === 0)) {
              light = 96;
            } else if (isSpark) {
              light = 95;
            }
            alpha = Math.min(1, p.alpha * (ddcFlash > 0.4 ? 1 : ddcBeacon));
          } else if (explodePhase && !reduce) {
            light = 86;
          }

          ctx.fillStyle = 'hsla(' + hue.toFixed(0) + ', ' + sat + '%, ' + light + '%, ' + alpha.toFixed(2) + ')';
          ctx.fillText(p.char, p.x, p.y);
        }

        ctx.shadowBlur = 0;

        if (!reduce && isVisible) {
          rafId = requestAnimationFrame(render);
        }
      }

      function start() {
        if (rafId || reduce) return;
        lastSwitch = performance.now();
        rafId = requestAnimationFrame(render);
      }
      function stop() {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      }

      // Hover strictly near the actual ASCII letters (NOT empty background margins!)
      function isInsideTextZone(x, y) {
        var pad = isHovering ? 54 : 26;
        return x >= (textBounds.left - pad) &&
               x <= (textBounds.right + pad) &&
               y >= (textBounds.top - pad) &&
               y <= (textBounds.bottom + pad);
      }

      function handleMove(e) {
        if (reduce) return;
        var rect = asciiCanvas.getBoundingClientRect();
        var ox = e.clientX - rect.left;
        var oy = e.clientY - rect.top;
        pointer.x = ox;
        pointer.y = oy;

        var near = isInsideTextZone(ox, oy);
        pointer.active = near;
        asciiCanvas.style.cursor = near ? 'pointer' : 'default';

        if (near && !isHovering) {
          resumeIdx = phraseIdx;
          isHovering = true;
          triggerExplosionTo(HOVER_PHRASE, performance.now(), ox, oy);
        } else if (!near && isHovering) {
          isHovering = false;
          explodePhase = null;
          phraseIdx = (resumeIdx + 1) % PHRASES.length;
          resumeIdx = phraseIdx;
          transitionTo(PHRASES[phraseIdx], performance.now(), false);
        }
      }

      function handleLeave() {
        pointer.active = false;
        asciiCanvas.style.cursor = 'default';
        if (reduce || !isHovering) return;
        isHovering = false;
        explodePhase = null;
        phraseIdx = (resumeIdx + 1) % PHRASES.length;
        resumeIdx = phraseIdx;
        transitionTo(PHRASES[phraseIdx], performance.now(), false);
      }

      asciiCanvas.addEventListener('mousemove', handleMove);
      asciiCanvas.addEventListener('mouseleave', handleLeave);

      asciiCanvas.addEventListener('click', function (e) {
        if (reduce) return;
        var rect = asciiCanvas.getBoundingClientRect();
        var ox = e.clientX - rect.left;
        var oy = e.clientY - rect.top;
        if (!isInsideTextZone(ox, oy)) return;
        if (isHovering) {
          triggerExplosionTo(HOVER_PHRASE, performance.now(), ox, oy);
        } else {
          nextPhrase(performance.now());
        }
      });

      var resizeTimer = null;
      window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          resize(true);
          render(performance.now());
        }, 140);
      });

      resize(true);
      lastSwitch = performance.now();
      render(lastSwitch);

      if ('IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (entries) {
          isVisible = entries[0].isIntersecting;
          if (isVisible) start(); else stop();
        }, { threshold: 0.05 });
        obs.observe(asciiCanvas);
      } else {
        isVisible = true;
        start();
      }
    })();
  }
})();
