/* ====================================================
   FULL SCOUT — Scroll-Driven Animation Engine
   ==================================================== */

gsap.registerPlugin(ScrollTrigger);

// ── Constants ─────────────────────────────────────────
const FRAME_COUNT   = 121;
const FRAME_SPEED   = 2.0;   // product animation completes by ~55% scroll
const IMAGE_SCALE   = 0.87;  // padded cover — prevents clipping into header
const FRAMES_PATH   = 'frames/frame_';
const BG_SAMPLE_INTERVAL = 15; // resample bg color every N frames

// ── State ──────────────────────────────────────────────
const frames        = new Array(FRAME_COUNT);
let currentFrame    = 0;
let bgColor         = '#1A0500';
let allLoaded       = false;
let canvasW         = 0;
let canvasH         = 0;

// ── DOM refs ────────────────────────────────────────────
const loader        = document.getElementById('loader');
const loaderBar     = document.getElementById('loader-bar');
const loaderPct     = document.getElementById('loader-percent');
const heroSection   = document.getElementById('hero');
const canvasWrap    = document.getElementById('canvas-wrap');
const canvas        = document.getElementById('canvas');
const ctx           = canvas.getContext('2d');
const darkOverlay   = document.getElementById('dark-overlay');
const scrollCont    = document.getElementById('scroll-container');
const marqueeWrap   = document.getElementById('marquee');

// ── Helpers ─────────────────────────────────────────────
function padded(n) {
  return String(n).padStart(4, '0');
}

function sampleBgColor(img) {
  const offscreen = document.createElement('canvas');
  const W = Math.min(img.naturalWidth, 64);
  const H = Math.min(img.naturalHeight, 64);
  offscreen.width  = W;
  offscreen.height = H;
  const oc = offscreen.getContext('2d');
  oc.drawImage(img, 0, 0, W, H);
  const pixels = oc.getImageData(0, 0, W, H).data;
  // Sample corners
  const samples = [
    [0, 0], [W-1, 0], [0, H-1], [W-1, H-1],
    [Math.floor(W/2), 0], [0, Math.floor(H/2)]
  ];
  let r=0, g=0, b=0;
  samples.forEach(([x,y]) => {
    const i = (y * W + x) * 4;
    r += pixels[i]; g += pixels[i+1]; b += pixels[i+2];
  });
  r = Math.round(r / samples.length);
  g = Math.round(g / samples.length);
  b = Math.round(b / samples.length);
  return `rgb(${r},${g},${b})`;
}

// ── Canvas resize ─────────────────────────────────────
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvasW = canvasWrap.offsetWidth;
  canvasH = canvasWrap.offsetHeight;
  canvas.width  = canvasW * dpr;
  canvas.height = canvasH * dpr;
  canvas.style.width  = canvasW + 'px';
  canvas.style.height = canvasH + 'px';
  ctx.scale(dpr, dpr);
  drawFrame(currentFrame);
}

window.addEventListener('resize', resizeCanvas);

// ── Draw a frame ──────────────────────────────────────
function drawFrame(index) {
  const img = frames[index];
  if (!img || !img.complete) return;

  const cw = canvasW;   // cached — no forced reflow
  const ch = canvasH;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  // Padded cover: scale to fill but pull back slightly
  const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
  const dw    = iw * scale;
  const dh    = ih * scale;
  const dx    = (cw - dw) / 2;
  const dy    = (ch - dh) / 2;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, dw, dh);
}

// ── Preloader ─────────────────────────────────────────
function loadFrames() {
  return new Promise((resolve) => {
    let loaded = 0;

    function onLoad(i) {
      loaded++;
      const pct = Math.round((loaded / FRAME_COUNT) * 100);
      loaderBar.style.width = pct + '%';
      loaderPct.textContent = pct + '%';

      // Sample bg from first frame
      if (i === 0) {
        bgColor = sampleBgColor(frames[0]);
        drawFrame(0);
      }
      // Periodic bg resampling
      if (i % BG_SAMPLE_INTERVAL === 0 && frames[i]) {
        bgColor = sampleBgColor(frames[i]);
      }

      if (loaded === FRAME_COUNT) {
        allLoaded = true;
        resolve();
      }
    }

    // Phase 1: first 10 frames immediately
    for (let i = 0; i < Math.min(10, FRAME_COUNT); i++) {
      const img  = new Image();
      img.onload = () => onLoad(i);
      img.src    = FRAMES_PATH + padded(i + 1) + '.webp';
      frames[i]  = img;
    }

    // Phase 2: remaining frames
    setTimeout(() => {
      for (let i = 10; i < FRAME_COUNT; i++) {
        const img  = new Image();
        const idx  = i;
        img.onload = () => onLoad(idx);
        img.src    = FRAMES_PATH + padded(idx + 1) + '.webp';
        frames[idx] = img;
      }
    }, 50);
  });
}

// ── Lenis smooth scroll ────────────────────────────────
function initLenis() {
  const lenis = new Lenis({
    duration:    1.6,
    easing:      (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ── Hero circle-wipe transition ────────────────────────
function initHeroTransition() {
  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    true,
    onUpdate: (self) => {
      const p = self.progress;

      // Hero fades out quickly
      heroSection.style.opacity = Math.max(0, 1 - p * 20);
      heroSection.style.pointerEvents = p > 0.05 ? 'none' : 'all';

      // Canvas circle-wipes in
      const wipeProgress = Math.min(1, Math.max(0, (p - 0.005) / 0.07));
      const radius = wipeProgress * 80;
      canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;

      // Marquee fade
      const mEnter = 0.05, mLeave = 0.88;
      if (p < mEnter) {
        marqueeWrap.style.opacity = 0;
      } else if (p >= mEnter && p < mEnter + 0.04) {
        marqueeWrap.style.opacity = (p - mEnter) / 0.04;
      } else if (p >= mLeave) {
        marqueeWrap.style.opacity = Math.max(0, 1 - (p - mLeave) / 0.05);
      } else {
        marqueeWrap.style.opacity = 1;
      }
    }
  });
}

// ── Frame scrub ────────────────────────────────────────
function initFrameScrub() {
  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    true,
    onUpdate: (self) => {
      const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
      const index = Math.min(Math.floor(accelerated * FRAME_COUNT), FRAME_COUNT - 1);
      if (index !== currentFrame) {
        currentFrame = index;
        // Periodic bg resample
        if (currentFrame % BG_SAMPLE_INTERVAL === 0 && frames[currentFrame]) {
          bgColor = sampleBgColor(frames[currentFrame]);
        }
        drawFrame(currentFrame);
      }
    }
  });
}

// ── Dark overlay (stats section) ──────────────────────
function initDarkOverlay() {
  const ENTER = 0.40, LEAVE = 0.64, FADE = 0.04;
  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    true,
    onUpdate: (self) => {
      const p = self.progress;
      // Guard: no overlay before stats section
      if (p < ENTER - FADE) {
        darkOverlay.style.opacity = 0;
        return;
      }
      let opacity = 0;
      if (p >= ENTER - FADE && p < ENTER) {
        opacity = (p - (ENTER - FADE)) / FADE;
      } else if (p >= ENTER && p <= LEAVE) {
        opacity = 0.9;
      } else if (p > LEAVE && p <= LEAVE + FADE) {
        opacity = 0.9 * (1 - (p - LEAVE) / FADE);
      }
      darkOverlay.style.opacity = opacity;
    }
  });
}

// ── Marquee scroll drive ───────────────────────────────
function initMarquee() {
  gsap.to(marqueeWrap.querySelector('.marquee-text'), {
    xPercent: -30,
    ease:     'none',
    scrollTrigger: {
      trigger: scrollCont,
      start:   'top top',
      end:     'bottom bottom',
      scrub:   true,
    }
  });
}

// ── Mobile: scroll-progress section show/hide ─────────
function initMobileSections() {
  const sections    = Array.from(document.querySelectorAll('.scroll-section'));
  let activeSection = null;
  let countersDone  = false;

  function showSection(newActive) {
    sections.forEach((s) => {
      s.style.opacity = '0';
      s.style.transform = 'translateY(20px)';
    });
    if (newActive) {
      newActive.style.opacity = '1';
      newActive.style.transform = 'translateY(0)';

      // Trigger counters when stats section first becomes active
      if (!countersDone && newActive.classList.contains('section-stats')) {
        countersDone = true;
        document.querySelectorAll('.stat-number').forEach((el) => {
          const target   = parseFloat(el.dataset.value);
          const decimals = parseInt(el.dataset.decimals || '0');
          gsap.to(el, {
            textContent: target,
            duration:    2,
            ease:        'power1.out',
            snap:        { textContent: decimals === 0 ? 1 : 0.01 },
            onUpdate() {
              const v = parseFloat(el.textContent);
              el.textContent = decimals === 0 ? Math.round(v) : v.toFixed(decimals);
            }
          });
        });
      }
    }
    activeSection = newActive;
  }

  // Use ScrollTrigger (fed by Lenis) so scroll progress is always in sync
  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    true,
    onUpdate: (self) => {
      const p = self.progress;

      let newActive = null;
      for (const s of sections) {
        const enter = parseFloat(s.dataset.enter) / 100;
        const leave = parseFloat(s.dataset.leave) / 100;
        if (p >= enter && p <= leave) newActive = s;
      }

      // Past all sections — keep persist section visible
      if (!newActive) {
        const last = sections[sections.length - 1];
        if (last && last.dataset.persist === 'true') {
          const enter = parseFloat(last.dataset.enter) / 100;
          if (p >= enter) newActive = last;
        }
      }

      if (newActive !== activeSection) showSection(newActive);
    }
  });
}

// ── Section animations ────────────────────────────────
function setupSectionAnimation(section) {
  const isMobile = window.innerWidth <= 768;

  if (isMobile) {
    // Mobile sections are position:fixed — initMobileSections handles visibility
    section.style.opacity = '0';
    section.style.transform = 'translateY(20px)';
    return;
  }

  // ── Desktop: scrub-driven animation ──
  const type    = section.dataset.animation || 'fade-up';
  const persist = section.dataset.persist === 'true';
  const enter   = parseFloat(section.dataset.enter) / 100;
  const leave   = parseFloat(section.dataset.leave) / 100;

  const children = section.querySelectorAll(
    '.section-label, .section-heading, .section-body, .section-note, .cta-button, .stat'
  );

  const tl = gsap.timeline({ paused: true });

  switch (type) {
    case 'fade-up':
      tl.from(children, { y: 50, opacity: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out' });
      break;
    case 'slide-left':
      tl.from(children, { x: -70, opacity: 0, stagger: 0.13, duration: 0.9, ease: 'power3.out' });
      break;
    case 'slide-right':
      tl.from(children, { x: 70, opacity: 0, stagger: 0.13, duration: 0.9, ease: 'power3.out' });
      break;
    case 'scale-up':
      tl.from(children, { scale: 0.85, opacity: 0, stagger: 0.12, duration: 1.0, ease: 'power2.out' });
      break;
    case 'rotate-in':
      tl.from(children, { y: 40, rotation: 3, opacity: 0, stagger: 0.1, duration: 0.9, ease: 'power3.out' });
      break;
    case 'stagger-up':
      tl.from(children, { y: 60, opacity: 0, stagger: 0.15, duration: 0.8, ease: 'power3.out' });
      break;
    default:
      tl.from(children, { y: 50, opacity: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out' });
  }

  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    0.4,
    onUpdate: (self) => {
      const p = self.progress;
      const span      = leave - enter;
      const revealEnd = enter + span * 0.35;
      const exitStart = leave - span * 0.25;

      let tlProg;
      if (p <= enter) {
        tlProg = 0;
      } else if (p <= revealEnd) {
        tlProg = (p - enter) / (revealEnd - enter);
      } else if (p <= exitStart || persist) {
        tlProg = 1;
      } else if (p <= leave) {
        tlProg = 1 - (p - exitStart) / (leave - exitStart);
      } else {
        tlProg = persist ? 1 : 0;
      }
      tl.progress(tlProg);
    }
  });
}

// ── Counter animations ────────────────────────────────
function initCounters() {
  document.querySelectorAll('.stat-number').forEach((el) => {
    const target   = parseFloat(el.dataset.value);
    const decimals = parseInt(el.dataset.decimals || '0');
    gsap.fromTo(
      el,
      { textContent: 0 },
      {
        textContent:   target,
        duration:      2,
        ease:          'power1.out',
        snap:          { textContent: decimals === 0 ? 1 : 0.01 },
        scrollTrigger: {
          trigger:      el.closest('.scroll-section'),
          containerAnimation: null,
          start:        'top 80%',
          toggleActions:'play none none reverse',
          // Since sections aren't in the viewport flow, use scroll-based trigger
          scroller:     window,
        },
        onUpdate() {
          if (decimals === 0) {
            el.textContent = Math.round(parseFloat(el.textContent));
          } else {
            el.textContent = parseFloat(el.textContent).toFixed(decimals);
          }
        }
      }
    );
  });
}

// ── Counter trigger via scroll progress ───────────────
function initCountersAlt() {
  const statsSection = document.querySelector('.section-stats');
  if (!statsSection) return;

  const isMobile = window.innerWidth <= 768;

  function animateCounters() {
    document.querySelectorAll('.stat-number').forEach((el) => {
      const target   = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || '0');
      gsap.to(el, {
        textContent: target,
        duration:    2,
        ease:        'power1.out',
        snap:        { textContent: decimals === 0 ? 1 : 0.01 },
        onUpdate() {
          const v = parseFloat(el.textContent);
          el.textContent = decimals === 0 ? Math.round(v) : v.toFixed(decimals);
        }
      });
    });
  }

  // Mobile counters are handled inside initMobileSections
  if (isMobile) return;

  // Desktop: trigger via scroll container progress
  const enter = parseFloat(statsSection.dataset.enter) / 100;
  let triggered = false;
  ScrollTrigger.create({
    trigger:  scrollCont,
    start:    'top top',
    end:      'bottom bottom',
    scrub:    false,
    onUpdate: (self) => {
      if (self.progress >= enter && !triggered) {
        triggered = true;
        animateCounters();
      }
    }
  });
}

// ── Hero word stagger ─────────────────────────────────
function initHeroWords() {
  const words = document.querySelectorAll('.hero-heading .word');
  gsap.fromTo(words,
    { y: 60, opacity: 0 },
    { y: 0, opacity: 1, duration: 1.2, stagger: 0.15, ease: 'power4.out', delay: 0.3 }
  );
  gsap.fromTo('.hero-label, .hero-tagline, .scroll-indicator',
    { y: 30, opacity: 0 },
    { y: 0, opacity: 1, duration: 1, stagger: 0.12, ease: 'power3.out', delay: 0.7 }
  );
}

// ── INIT ───────────────────────────────────────────────
async function init() {
  // Start loading frames
  resizeCanvas();

  await loadFrames();

  // Hide loader
  gsap.to(loader, {
    opacity: 0,
    duration: 0.6,
    ease: 'power2.out',
    onComplete: () => {
      loader.style.display = 'none';
    }
  });

  // Init hero entrance
  initHeroWords();

  // Init Lenis smooth scroll
  initLenis();

  // Init scroll-driven systems
  initHeroTransition();
  initFrameScrub();
  initDarkOverlay();
  initMarquee();

  // Init sections
  document.querySelectorAll('.scroll-section').forEach(setupSectionAnimation);

  // Mobile: scroll-progress driven section show/hide + counter trigger
  if (window.innerWidth <= 768) {
    initMobileSections();
  }

  // Counters (desktop only; mobile handled in initMobileSections)
  initCountersAlt();

  // Initial frame draw
  drawFrame(0);
}

// Start
init();
