(function (window) {
  "use strict";

  let activeDialog = null;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
  }

  function forceCloseActiveDialog() {
    if (!activeDialog) return;
    const prev = activeDialog;
    activeDialog = null;

    document.removeEventListener("keydown", prev.onKeyDown, true);
    document.body.style.overflow = prev.prevOverflow || "";
    if (prev.root) prev.root.innerHTML = "";
    if (typeof prev.onClose === "function") {
      try {
        prev.onClose();
      } catch (e) { }
    }
    if (prev.returnFocusEl && typeof prev.returnFocusEl.focus === "function" && document.contains(prev.returnFocusEl)) {
      window.requestAnimationFrame(function () {
        prev.returnFocusEl.focus();
      });
    }
  }

  function attemptCloseDialog() {
    if (!activeDialog) return;
    const dirty = activeDialog.dirty || (typeof activeDialog.isDirty === "function" && activeDialog.isDirty());
    if (dirty && activeDialog.discardBanner && activeDialog.discardBanner.classList.contains("hidden")) {
      activeDialog.discardBanner.classList.remove("hidden");
      const keepBtn = activeDialog.discardBanner.querySelector("[data-keep-editing]");
      if (keepBtn) keepBtn.focus();
      return;
    }
    forceCloseActiveDialog();
  }

  function openDialog(opts) {
    const options = opts || {};
    // Enforce single-dialog invariant: never stack a dialog on top of another dialog
    if (activeDialog) {
      forceCloseActiveDialog();
    }

    const root = document.getElementById("vayu-dialog-root");
    if (!root) return null;

    const returnFocusEl = options.returnFocusTo || document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const maxWidthCls =
      options.size === "lg"
        ? "sm:max-w-2xl"
        : options.size === "sm"
          ? "sm:max-w-md"
          : "sm:max-w-lg";

    const titleId = "vayu-dialog-title-" + Date.now();
    const safeTitle = escapeHtml(options.title || "");
    const safeSubtitle = options.subtitle ? escapeHtml(options.subtitle) : "";

    root.innerHTML = `
      <div id="vayu-dialog-backdrop" class="vayu-dialog-backdrop-anim fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4" role="presentation">
        <div
          id="vayu-dialog-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="${titleId}"
          class="vayu-dialog-panel-anim w-full ${maxWidthCls} bg-surface-container-lowest border border-outline-variant/60 rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] sm:max-h-[86vh] flex flex-col overflow-hidden"
        >
          <div class="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
            <span class="w-10 h-1 rounded-full bg-outline-variant/60"></span>
          </div>
          <div class="flex items-start justify-between gap-3 px-5 pt-4 sm:pt-5 pb-3.5 border-b border-surface-container shrink-0">
            <div class="min-w-0">
              <h2 id="${titleId}" class="font-headline-sm text-headline-sm font-bold text-on-surface leading-snug">${safeTitle}</h2>
              ${safeSubtitle ? `<p id="vayu-dialog-subtitle" class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">${safeSubtitle}</p>` : `<p id="vayu-dialog-subtitle" class="hidden font-body-sm text-body-sm text-on-surface-variant mt-0.5"></p>`}
            </div>
            <button
              id="vayu-dialog-close-btn"
              type="button"
              aria-label="Close dialog"
              class="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div id="vayu-dialog-discard-banner" class="hidden px-5 py-3 bg-surface-container-low border-b border-outline-variant/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span class="font-label-md text-label-md font-semibold text-on-surface">Discard unsaved changes?</span>
            <div class="flex items-center gap-2">
              <button type="button" data-keep-editing class="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container">Keep Editing</button>
              <button type="button" data-confirm-discard class="px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold hover:opacity-90">Discard</button>
            </div>
          </div>

          <div id="vayu-dialog-body" class="p-5 overflow-y-auto flex-1 flex flex-col gap-space-md">
            ${options.bodyHtml || ""}
          </div>

          ${options.footerHtml
        ? `<div id="vayu-dialog-footer" class="px-5 py-3.5 border-t border-surface-container bg-surface-container-low/50 flex flex-wrap items-center justify-end gap-2 shrink-0">${options.footerHtml}</div>`
        : ""
      }
        </div>
      </div>
    `;

    const backdrop = document.getElementById("vayu-dialog-backdrop");
    const panel = document.getElementById("vayu-dialog-panel");
    const closeBtn = document.getElementById("vayu-dialog-close-btn");
    const discardBanner = document.getElementById("vayu-dialog-discard-banner");
    const bodyEl = document.getElementById("vayu-dialog-body");

    function onKeyDown(e) {
      if (!activeDialog) return;
      if (e.key === "Escape") {
        e.preventDefault();
        attemptCloseDialog();
        return;
      }
      if (e.key === "Tab") {
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    activeDialog = {
      root,
      panel,
      bodyEl,
      discardBanner,
      returnFocusEl,
      prevOverflow,
      dirty: false,
      isDirty: options.isDirty || null,
      onClose: options.onClose || null,
      onKeyDown
    };

    if (options.trackDirty) {
      bodyEl.addEventListener("input", function () {
        if (activeDialog) activeDialog.dirty = true;
      });
      bodyEl.addEventListener("change", function () {
        if (activeDialog) activeDialog.dirty = true;
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", attemptCloseDialog);
    }
    if (backdrop) {
      backdrop.addEventListener("click", function (e) {
        if (e.target === backdrop) {
          attemptCloseDialog();
        }
      });
    }
    if (discardBanner) {
      const keepBtn = discardBanner.querySelector("[data-keep-editing]");
      const discBtn = discardBanner.querySelector("[data-confirm-discard]");
      if (keepBtn) {
        keepBtn.addEventListener("click", function () {
          discardBanner.classList.add("hidden");
          const firstField = bodyEl.querySelector("input, select, textarea, button");
          if (firstField) firstField.focus();
        });
      }
      if (discBtn) {
        discBtn.addEventListener("click", forceCloseActiveDialog);
      }
    }

    document.addEventListener("keydown", onKeyDown, true);

    const api = {
      panel,
      bodyEl,
      close: forceCloseActiveDialog,
      markClean: function () {
        if (activeDialog) activeDialog.dirty = false;
      },
      setTitle: function (newTitle, newSubtitle) {
        const h2 = document.getElementById(titleId);
        const subEl = document.getElementById("vayu-dialog-subtitle");
        if (h2 && newTitle != null) h2.textContent = newTitle;
        if (subEl && newSubtitle !== undefined) {
          subEl.textContent = newSubtitle || "";
          subEl.classList.toggle("hidden", !newSubtitle);
        }
      },
      setBody: function (html) {
        if (bodyEl) bodyEl.innerHTML = html || "";
      }
    };

    if (typeof options.onMount === "function") {
      options.onMount(api);
    }

    window.requestAnimationFrame(function () {
      const focusables = getFocusableElements(panel);
      const preferred = bodyEl.querySelector("input, select, textarea") || focusables[0];
      if (preferred && typeof preferred.focus === "function") {
        preferred.focus();
      }
    });

    return api;
  }

  /**
   * Reusable minimalist summary card used consistently across main screens.
   * Shows at most tag/metric + concise title + 1-line summary + explicit trigger label.
   */
  function safeImageUrl(url) {
    if (typeof url !== "string") return "";
    const trimmed = url.trim();
    if (!trimmed) return "";
    if (/^https:\/\//i.test(trimmed)) return trimmed;
    if (/^assets\/[a-zA-Z0-9._\/-]+$/i.test(trimmed)) return trimmed;
    return "";
  }

  function safeHashHref(href) {
    if (typeof href !== "string") return "";
    const trimmed = href.trim();
    if (/^#[a-zA-Z0-9_\/-]*$/.test(trimmed)) return trimmed;
    if (/^\/[a-zA-Z0-9_\/.-]*$/.test(trimmed)) return trimmed;
    return "";
  }

  function renderSummaryCard(opts) {
    const o = opts || {};
    const tagHtml = o.tag
      ? `<span class="font-label-sm text-[11px] font-semibold uppercase tracking-wider text-secondary">${escapeHtml(o.tag)}</span>`
      : "";
    const statusDot = o.dotClass
      ? `<span class="w-2 h-2 rounded-full ${o.dotClass} shrink-0" aria-hidden="true"></span>`
      : "";
    const badgeHtml = o.badge
      ? `<span class="px-2.5 py-0.5 rounded-full font-label-sm text-[11px] font-semibold ${o.badgeClass || "bg-surface-container text-on-surface-variant"} shrink-0">${escapeHtml(o.badge)}</span>`
      : "";

    const actionInner = o.actionLabel
      ? `<span class="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary group-hover:underline mt-auto pt-2">
           <span>${escapeHtml(o.actionLabel)}</span>
           <span class="vayu-arrow-cue material-symbols-outlined text-[15px]" aria-hidden="true">arrow_outward</span>
         </span>`
      : "";

    const baseCls =
      "vayu-sweep-card group bg-surface-container-lowest/92 backdrop-blur-md border border-outline-variant/45 rounded-xl p-space-lg flex flex-col gap-space-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary " +
      (o.extraClass || "");

    const inner = `
      <div class="flex items-center justify-between gap-2 min-w-0">
        <div class="flex items-center gap-2 min-w-0">${statusDot}${tagHtml}</div>
        ${badgeHtml}
      </div>
      ${o.metricHtml ? `<div class="pt-0.5">${o.metricHtml}</div>` : ""}
      <h2 class="vayu-invert-title font-headline-sm text-headline-sm font-bold text-on-surface leading-snug transition-colors">${escapeHtml(o.title || "")}</h2>
      ${o.summary ? `<p class="vayu-invert-sub font-body-sm text-body-sm text-on-surface-variant leading-relaxed line-clamp-2 transition-colors">${escapeHtml(o.summary)}</p>` : ""}
      ${actionInner}
    `;

    const safeHref = safeHashHref(o.href);
    if (safeHref) {
      return `<a href="${safeHref}" class="${baseCls}" ${o.attrs || ""}>${inner}</a>`;
    }
    if (o.isButton !== false) {
      return `<button type="button" class="${baseCls} w-full cursor-pointer" ${o.attrs || ""}>${inner}</button>`;
    }
    return `<section class="${baseCls}" ${o.attrs || ""}>${inner}</section>`;
  }

  /**
   * Reusable sub-screen header with Breadcrumbs + working Back button.
   */
  function renderSubScreenHeader(opts) {
    const o = opts || {};
    const crumbs = Array.isArray(o.breadcrumbs) ? o.breadcrumbs : [];
    const crumbsHtml = crumbs
      .map(function (c, idx) {
        const isLast = idx === crumbs.length - 1;
        if (isLast || !c.href) {
          return `<span class="${isLast ? "text-on-surface font-semibold" : "text-on-surface-variant"}">${c.label}</span>`;
        }
        return `<a href="${c.href}" class="text-on-surface-variant hover:text-secondary transition-colors">${c.label}</a>`;
      })
      .join('<span class="text-outline-variant mx-1.5" aria-hidden="true">/</span>');

    const baseWatermark = (crumbs.length && crumbs[crumbs.length - 1].label) || String(o.title || "VAYUWISE").split("·")[0].trim();
    const rawWatermark = String(baseWatermark).toUpperCase();

    return `
      <header class="relative overflow-hidden flex flex-col gap-space-sm pb-space-md border-b border-surface-container-high">
        <span class="vayu-editorial-ghost hidden sm:block absolute top-1 right-0 font-display-hero text-[3.2rem] md:text-[4.25rem] font-extrabold leading-none whitespace-nowrap" aria-hidden="true">${escapeHtml(rawWatermark)}</span>
        <div class="relative z-10 flex flex-wrap items-center justify-between gap-space-sm">
          <div class="flex items-center gap-space-sm flex-wrap">
            <button
              type="button"
              data-sub-back="${o.parentHash || "#dashboard"}"
              class="vayu-sub-back-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant/60 font-label-sm text-label-sm font-semibold text-on-surface hover:bg-surface-container-low hover:-translate-x-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
              <span>Back</span>
            </button>
            <nav aria-label="Breadcrumb" class="font-label-sm text-label-sm flex items-center flex-wrap">
              ${crumbsHtml}
            </nav>
          </div>
          ${o.rightHtml || ""}
        </div>
        <div class="relative z-10 flex flex-col gap-1 pt-1">
          <div class="flex items-baseline gap-2">
            <span class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-extrabold text-secondary select-none" aria-hidden="true">/</span>
            <h1 class="font-headline-lg-mobile md:font-headline-lg text-headline-lg-mobile md:text-headline-lg font-bold text-on-surface tracking-tight">${o.title || ""}</h1>
          </div>
          ${o.subtitle ? `<p class="font-body-md text-body-md text-on-surface-variant">${o.subtitle}</p>` : ""}
        </div>
      </header>
    `;
  }

  function renderBackIconButton(fallbackHash, label) {
    const ariaLbl = escapeHtml(label || "Back");
    return `<button type="button" data-back-fallback="${escapeHtml(fallbackHash || "#dashboard")}" aria-label="${ariaLbl}" title="${ariaLbl}" class="vayu-section-back-btn w-9 h-9 rounded-full bg-surface-container-lowest/92 border border-outline-variant/55 hover:bg-surface-container-low hover:border-secondary/60 text-on-surface hover:text-secondary hover:-translate-x-0.5 flex items-center justify-center transition-all shrink-0 mt-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span></button>`;
  }

  function bindSubScreenBackButtons(rootContainer, fallbackHash) {
    if (!rootContainer) return;
    rootContainer.querySelectorAll(".vayu-sub-back-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.getAttribute("data-sub-back") || fallbackHash || "#dashboard";
        if (window.VayuApp && window.VayuApp.goBack) {
          window.VayuApp.goBack(target);
        } else if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.hash = target;
        }
      });
    });
  }

  window.VAYU_UI = {
    escapeHtml,
    safeImageUrl,
    safeHashHref,
    openDialog,
    closeDialog: forceCloseActiveDialog,
    attemptCloseDialog,
    hasOpenDialog: function () { return Boolean(activeDialog); },
    renderSummaryCard,
    renderBackIconButton,
    renderSubScreenHeader,
    bindSubScreenBackButtons
  };
})(window);
