(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Theme (pull-thread) ──────────────────────────────── */
  const sweep = document.getElementById("lightSweep");
  const meta = document.querySelector('meta[name="theme-color"]');
  const THEME_KEY = "rstmc-theme";

  const saved = (() => {
    try { return localStorage.getItem(THEME_KEY); } catch { return null; }
  })();

  function applyTheme(theme) {
    root.dataset.theme = theme;
    if (meta) meta.setAttribute("content", theme === "dark" ? "#07060e" : "#fff7ec");
    // keep the thread's own label in sync with what the next pull will do
    const threadBtn = document.getElementById("lampThread");
    if (threadBtn) {
      const next = theme === "dark" ? "light" : "dark";
      threadBtn.setAttribute("aria-label", `Drag the thread down to switch to ${next} mode`);
      threadBtn.title = `Pull the thread — switch to ${next} mode`;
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
     to switch theme. Clicking never switches. The hit area is the
     whole .thread-pull box (92x118), far bigger than the visible cord. */
  const thread = document.getElementById("lampThread");
  if (thread && !reduced) {
    const line = thread.querySelector(".thread-line");
    const bead = thread.querySelector(".thread-bead");
    const MAX_PULL = 88, THRESHOLD = 28;
    let dragging = false, startY = 0, pull = 0;

    /* The resting cord height is owned by CSS — 62px on desktop, 56px
       under the mobile breakpoint. It used to be hardcoded to 62 here,
       so on a phone the first pointerdown wrote 62px over a 56px cord
       and the thread visibly hopped 6px the instant you grabbed it.
       Measured once per drag, which is one layout read and costs nothing. */
    let baseH = 62;
    const readBaseH = () =>
      parseFloat(getComputedStyle(line).height) || 62;

    const setPull = (dy) => {
      pull = Math.max(0, Math.min(MAX_PULL, dy));
      line.style.height = baseH + pull + "px";
      bead.style.translate = `-50% ${pull}px`;
    };

    /* Snap the cord back to rest with no animation whatsoever.
       Setting the inline style to its resting value is a single style
       write with no transition in effect, so it lands in one frame.
       Nothing here may add a transition class first — doing that in the
       same recalc is exactly what produced the visible trail where the
       cord crawled back into place over ~450ms. */
    const snapBack = () => {
      pull = 0;
      line.style.height = "";
      bead.style.translate = "";
    };

    thread.addEventListener("pointerdown", (e) => {
      baseH = readBaseH();          // 62 desktop / 56 mobile, from CSS
      dragging = true;
      startY = e.clientY;
      pull = 0;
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
      snapBack();
      if (wasPull >= THRESHOLD) switchTheme();
    };
    thread.addEventListener("pointerup", release);
    thread.addEventListener("pointercancel", release);
    thread.addEventListener("pointerleave", release);

    // keyboard / assistive activation still works
    thread.addEventListener("click", (e) => {
      if (e.detail === 0) switchTheme();
    });
    thread.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        switchTheme();
      }
    });
  }

  /* ── Preloader / opening animation ────────────────────── */
  const preloader = document.getElementById("preloader");
  const fill = document.getElementById("preloaderFill");
  const preText = document.getElementById("preloaderText");

  const steps = [
    [0, "warming the glow…"],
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
    const DURATION = 820;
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
      else setTimeout(finishIntro, 90);
    })(start);
  } else {
    finishIntro();
  }

  /* ── Scroll reveals (staggered) ───────────────────────── */
  function initReveals() {
    if (reduced) return;                       // motion off: everything visible

    const items = [...document.querySelectorAll(".reveal")];
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) return;   // content already visible

    // Only elements that start BELOW the viewport are candidates. Anything
    // already on screen stays visible from the first paint — that is what
    // stops the page from appearing to "load in" as you scroll down.
    const vh = window.innerHeight;
    const pending = items.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top > vh * 0.92;
    });

    pending.forEach((el) => {
      const siblings = [...el.parentElement.children].filter((c) =>
        c.classList.contains("reveal")
      );
      el.style.setProperty("--d", siblings.indexOf(el) * 0.035 + "s");
      el.classList.add("js-reveal");
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          io.unobserve(entry.target);          // one-way: never re-observed
        });
      },
      { threshold: 0, rootMargin: "0px 0px 70px 0px" }
    );

    pending.forEach((el) => io.observe(el));

    // Safety net: if the observer never fires (e.g. the element is somehow
    // already in view after a layout shift), reveal it after a moment.
    setTimeout(() => {
      pending.forEach((el) => {
        if (!el.classList.contains("in")) el.classList.add("in");
      });
    }, 2500);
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
        const nx = (mx * d).toFixed(1), ny = (my * d).toFixed(1);
        // skip the write when nothing moved — avoids needless style invalidation
        if (el._lx === nx && el._ly === ny) return;
        el._lx = nx; el._ly = ny;
        el.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
      });

      // scroll parallax — only for elements near the viewport
      const vh = window.innerHeight;
      const sy = window.scrollY;
      pxEls.forEach((el) => {
        const center = el._baseCenter - sy;
        if (center < -vh || center > vh * 2) return;   // offscreen: skip
        const val = (center - vh / 2) * (parseFloat(el.dataset.parallax) || 0);
        const off = val.toFixed(1);
        if (el._ly2 === off) return;
        el._ly2 = off;
        el.style.transform = `translate3d(0, ${off}px, 0)`;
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
     Modern browsers get a scroll-driven CSS animation (no JS on the
     main thread at all). Only older engines fall back to this loop. */
  const nav = document.getElementById("nav");
  const supportsScrollTimeline =
    typeof CSS !== "undefined" &&
    CSS.supports &&
    CSS.supports("animation-timeline", "scroll()");

  if (nav && !supportsScrollTimeline) {
    nav.classList.add("anim-fallback");
    const COMPACT_AT = 24, EXPAND_AT = 8;
    let compacted = false;

    const syncNav = () => {
      const y = window.scrollY;
      if (!compacted && y > COMPACT_AT) {
        compacted = true;
        nav.classList.add("is-compact");
      } else if (compacted && y < EXPAND_AT) {
        compacted = false;
        nav.classList.remove("is-compact");
      }
    };

    let queued = false;
    window.addEventListener(
      "scroll",
      () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { syncNav(); queued = false; });
      },
      { passive: true }
    );
    syncNav();
  }

  /* ── Soft copy guard ──────────────────────────────────────
     Stops the easy routes a casual visitor would use: drag-select,
     ctrl+A, ctrl+C, ctrl+X, and dragging an image off the page.
     Deliberately NOT hardened — no contextmenu blocking, no
     document-wide key swallowing, no devtools tricks. Anyone who
     can open devtools, disable CSS, or use a browser extension
     gets through immediately, which is the intended ceiling.
     Nothing here touches clicks, hovers, focus, or scrolling.
     Fields stay fully usable if any are ever added. */
  (function guardCopy() {
    const editable = (el) =>
      el && (el.isContentEditable ||
        /^(input|textarea)$/i.test(el.tagName));

    ["copy", "cut"].forEach((type) =>
      document.addEventListener(
        type,
        (e) => {
          if (!editable(e.target)) e.preventDefault();
        },
        true
      )
    );

    document.addEventListener("dragstart", (e) => {
      if (e.target && e.target.tagName === "IMG") e.preventDefault();
    });

    document.addEventListener(
      "keydown",
      (e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (!mod || e.altKey) return;
        const key = e.key.toLowerCase();
        if (editable(e.target)) return;
        if (key === "a") {
          // let the browser paint a selection first, then drop it
          requestAnimationFrame(() => window.getSelection()?.removeAllRanges());
        } else if (key === "c" || key === "x") {
          e.preventDefault();
        }
      },
      true
    );
  })();

  /* ── Footer year ──────────────────────────────────────── */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
