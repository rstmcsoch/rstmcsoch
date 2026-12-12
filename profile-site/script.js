(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Theme (lamp) ─────────────────────────────────────── */
  const lamp = document.getElementById("lampToggle");
  const sweep = document.getElementById("lightSweep");
  const meta = document.querySelector('meta[name="theme-color"]');
  const THEME_KEY = "rstmc-theme";

  const saved = (() => {
    try { return localStorage.getItem(THEME_KEY); } catch { return null; }
  })();

  function applyTheme(theme) {
    root.dataset.theme = theme;
    if (meta) meta.setAttribute("content", theme === "dark" ? "#07060e" : "#fff7ec");
    if (lamp) {
      const next = theme === "dark" ? "light" : "dark";
      lamp.setAttribute("aria-label", `Pull the lamp thread to switch to ${next} mode`);
      lamp.title = `Pull the thread — switch to ${next} mode`;
    }
  }

  applyTheme(saved === "light" || saved === "dark" ? saved : "dark");

  function switchTheme() {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* storage unavailable */ }
    if (sweep) {
      sweep.classList.remove("go");
      void sweep.offsetWidth; // restart animation
      sweep.classList.add("go");
    }
  }

  /* Real pull interaction — drag the thread down past the threshold
     to switch theme. A plain click on the lamp does NOT switch. */
  const thread = document.getElementById("lampThread");
  if (lamp && thread && !reduced) {
    const line = thread.querySelector(".lamp-thread-line");
    const bead = thread.querySelector(".lamp-bead");
    const BASE_H = 52, MAX_PULL = 80, THRESHOLD = 36;
    let dragging = false, startY = 0, pull = 0;

    const setPull = (dy) => {
      pull = Math.max(0, Math.min(MAX_PULL, dy));
      line.style.height = BASE_H + pull + "px";
      bead.style.transform = `translateX(-50%) translateY(${pull}px)`;
    };

    thread.addEventListener("pointerdown", (e) => {
      dragging = true;
      startY = e.clientY;
      thread.classList.add("dragging");
      try { thread.setPointerCapture(e.pointerId); } catch { /* noop */ }
      e.preventDefault();
    });
    thread.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      setPull(e.clientY - startY);
    });
    const release = () => {
      if (!dragging) return;
      const wasPull = pull;
      dragging = false;
      thread.classList.remove("dragging");
      thread.classList.add("spring");
      setPull(0);
      setTimeout(() => thread.classList.remove("spring"), 520);
      if (wasPull >= THRESHOLD) switchTheme();
    };
    thread.addEventListener("pointerup", release);
    thread.addEventListener("pointercancel", release);

    lamp.addEventListener("click", (e) => {
      if (e.detail === 0) {
        // keyboard activation (Enter/Space): play the pull animation
        lamp.classList.add("pulling");
        setTimeout(switchTheme, 260);
        setTimeout(() => lamp.classList.remove("pulling"), 800);
      } else if (!thread.contains(e.target)) {
        // clicked the lamp body: wiggle the thread as a hint
        thread.classList.add("wiggle");
        setTimeout(() => thread.classList.remove("wiggle"), 550);
      }
    });
  } else if (lamp) {
    // Reduced motion / no thread element: plain click toggles
    lamp.addEventListener("click", switchTheme);
  }

  /* ── Preloader / opening animation ────────────────────── */
  const preloader = document.getElementById("preloader");
  const fill = document.getElementById("preloaderFill");
  const preText = document.getElementById("preloaderText");

  const steps = [
    [0, "warming up the lamp…"],
    [34, "pouring the gradient…"],
    [68, "hanging the photos…"],
    [100, "lights on. welcome."]
  ];

  function finishIntro() {
    if (preloader) preloader.classList.add("done");
    body.classList.add("ready");
    initReveals();
    initParallax();
  }

  if (preloader && !reduced) {
    const DURATION = 1150;
    const start = performance.now();
    let lastStep = -1;
    (function tick(now) {
      const p = Math.min(1, (now - start) / DURATION);
      const pct = Math.round(p * 100);
      if (fill) fill.style.width = pct + "%";
      steps.forEach(([at, label]) => {
        if (pct >= at && lastStep < at) {
          lastStep = at;
          if (preText) preText.textContent = label;
        }
      });
      if (p < 1) requestAnimationFrame(tick);
      else setTimeout(finishIntro, 220);
    })(start);
  } else {
    finishIntro();
  }

  /* ── Scroll reveals (staggered) ───────────────────────── */
  function initReveals() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("in"));
      return;
    }
    items.forEach((el) => {
      const siblings = [...el.parentElement.children].filter((c) =>
        c.classList.contains("reveal")
      );
      el.style.setProperty("--d", siblings.indexOf(el) * 0.09 + "s");
    });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ── Parallax engine ──────────────────────────────────── */
  function initParallax() {
    if (reduced) return;
    const pxEls = [...document.querySelectorAll("[data-parallax]")];
    const depthEls = [...document.querySelectorAll("[data-depth]")];
    if (!pxEls.length && !depthEls.length) return;

    function cacheBases() {
      pxEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        el._baseCenter = r.top + r.height / 2 + window.scrollY;
      });
    }
    cacheBases();
    window.addEventListener("resize", cacheBases);
    window.addEventListener("load", cacheBases);

    let tx = 0, ty = 0, mx = 0, my = 0;
    window.addEventListener(
      "mousemove",
      (e) => {
        tx = e.clientX / window.innerWidth - 0.5;
        ty = e.clientY / window.innerHeight - 0.5;
      },
      { passive: true }
    );

    let ticking = false;
    function frame() {
      // smooth mouse parallax (hero chips / avatar)
      mx += (tx - mx) * 0.06;
      my += (ty - my) * 0.06;
      depthEls.forEach((el) => {
        const d = parseFloat(el.dataset.depth) || 0;
        el.style.transform = `translate3d(${(mx * d).toFixed(1)}px, ${(my * d).toFixed(1)}px, 0)`;
      });

      // scroll parallax
      const vh = window.innerHeight;
      const sy = window.scrollY;
      pxEls.forEach((el) => {
        const center = el._baseCenter - sy;
        const off = (center - vh / 2) * (parseFloat(el.dataset.parallax) || 0);
        el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
      });

      ticking = false;
    }
    function requestFrame() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(frame);
      }
    }
    window.addEventListener("scroll", requestFrame, { passive: true });
    window.addEventListener("mousemove", requestFrame, { passive: true });
    requestFrame();
  }

  /* ── Header compaction on scroll ───────────────────────
     Any scroll past a small threshold compacts the floating pill
     to 85%; returning to the very top expands it back to 100%. */
  const nav = document.getElementById("nav");
  if (nav) {
    const COMPACT_AT = 24;   // px of scroll before compacting
    const EXPAND_AT = 8;     // px from top before expanding again
    let compacted = false;

    const syncNav = () => {
      const y = window.scrollY || document.documentElement.scrollTop;
      if (!compacted && y > COMPACT_AT) {
        compacted = true;
        nav.classList.add("is-compact");
      } else if (compacted && y < EXPAND_AT) {
        compacted = false;
        nav.classList.remove("is-compact");
      }
    };

    let navTicking = false;
    const onScroll = () => {
      if (navTicking) return;
      navTicking = true;
      requestAnimationFrame(() => {
        syncNav();
        navTicking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    syncNav();
  }

  /* ── Footer year ──────────────────────────────────────── */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
