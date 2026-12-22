/* ==========================================================================
   AJC OI! Core Interactive & Accessibility Engine
   WCAG 2.1 AA Compliant: Navigation, Global Search, A11y Toolbar,
   Accordions, Filter Bars, Tabs, Modals, and Form Validation.
   ========================================================================== */

(function () {
  "use strict";

  const A11Y_STORAGE_KEY = "ajc_oi_a11y_prefs";

  /* ------------------------------------------------------------------------
     Utility: Vietnamese Diacritic-Insensitive Normalization
     ------------------------------------------------------------------------ */
  function normalizeText(str) {
    return (str || "")
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  /* ------------------------------------------------------------------------
     Utility: Focus Trap for Modals & Drawers
     ------------------------------------------------------------------------ */
  function getFocusable(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }

  function trapFocus(container, event) {
    if (event.key !== "Tab") return;
    const focusables = getFocusable(container);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ------------------------------------------------------------------------
     1. Active Navigation Highlighting
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    const path = window.location.pathname.split("/").pop() || "index.html";
    const navLinks = document.querySelectorAll(".site-header a[href], .mobile-drawer a[href]");

    navLinks.forEach((link) => {
      const href = link.getAttribute("href");
      if (href === path || (path === "" && href === "index.html")) {
        link.setAttribute("aria-current", "page");
        const parentItem = link.closest(".nav-item");
        if (parentItem) {
          const trigger = parentItem.querySelector(".nav-trigger");
          if (trigger) trigger.classList.add("is-active-group");
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Desktop Navigation Dropdowns
     ------------------------------------------------------------------------ */
  function initDropdowns() {
    const triggers = document.querySelectorAll(".nav-trigger[aria-controls]");
    if (!triggers.length) return;

    function closeAll(exceptTrigger) {
      triggers.forEach((btn) => {
        if (btn === exceptTrigger) return;
        btn.setAttribute("aria-expanded", "false");
        const menu = document.getElementById(btn.getAttribute("aria-controls"));
        if (menu) menu.hidden = true;
      });
    }

    triggers.forEach((btn) => {
      const menuId = btn.getAttribute("aria-controls");
      const menu = document.getElementById(menuId);
      if (!menu) return;

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = btn.getAttribute("aria-expanded") === "true";
        closeAll(btn);
        btn.setAttribute("aria-expanded", String(!isOpen));
        menu.hidden = isOpen;
      });

      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          closeAll(btn);
          btn.setAttribute("aria-expanded", "true");
          menu.hidden = false;
          const firstLink = menu.querySelector("a");
          if (firstLink) firstLink.focus();
        } else if (e.key === "Escape") {
          btn.setAttribute("aria-expanded", "false");
          menu.hidden = true;
          btn.focus();
        }
      });

      menu.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          btn.setAttribute("aria-expanded", "false");
          menu.hidden = true;
          btn.focus();
        }
      });
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".nav-item")) {
        closeAll(null);
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Mobile Menu Drawer (Focus Trap + Escape)
     ------------------------------------------------------------------------ */
  function initMobileDrawer() {
    const openBtn = document.querySelector("[data-mobile-menu-open]");
    const drawer = document.getElementById("mobile-drawer");
    const backdrop = document.getElementById("mobile-drawer-backdrop");
    if (!openBtn || !drawer || !backdrop) return;

    const closeBtn = drawer.querySelector("[data-mobile-menu-close]");

    function openDrawer() {
      drawer.hidden = false;
      backdrop.hidden = false;
      openBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
      const focusables = getFocusable(drawer);
      if (focusables.length) focusables[0].focus();
    }

    function closeDrawer() {
      drawer.hidden = true;
      backdrop.hidden = true;
      openBtn.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
      openBtn.focus();
    }

    openBtn.addEventListener("click", openDrawer);
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);

    drawer.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer();
      } else {
        trapFocus(drawer, e);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Global Live Search Modal (Auto-injected across all 14 pages)
     ------------------------------------------------------------------------ */
  function initGlobalSearch() {
    let modal = document.getElementById("global-search-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "global-search-modal";
      modal.className = "modal-backdrop";
      modal.hidden = true;
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "global-search-title");
      modal.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-header">
            <h2 id="global-search-title">Tìm kiếm nhanh trên AJC ƠI!</h2>
            <button type="button" class="modal-close" data-search-close aria-label="Đóng cửa sổ tìm kiếm">&times;</button>
          </div>
          <div class="modal-body">
            <label for="global-search-input" class="form-label">Nhập từ khóa (ví dụ: thẻ sinh viên, tín chỉ, CLB, quán ngon, học phí)</label>
            <input id="global-search-input" type="search" class="form-control" style="width:100%; margin-top:0.4rem;" placeholder="Bạn đang cần tìm gì tại trường Báo?" autocomplete="off">
            <p id="global-search-status" class="filter-status mt-1" aria-live="polite">Gõ từ khóa để tìm trong toàn bộ 14 trang và cẩm nang AJC ƠI!.</p>
            <ul id="global-search-results" class="search-results-list"></ul>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const input = modal.querySelector("#global-search-input");
    const status = modal.querySelector("#global-search-status");
    const list = modal.querySelector("#global-search-results");
    const closeBtn = modal.querySelector("[data-search-close]");
    let lastFocused = null;

    function renderResults(query) {
      const data = Array.isArray(window.SITE_SEARCH_INDEX) ? window.SITE_SEARCH_INDEX : [];
      const q = normalizeText(query);

      const matches = q
        ? data.filter((item) => {
            const haystack = normalizeText(
              `${item.title} ${item.category} ${item.summary} ${item.keywords || ""}`
            );
            return haystack.includes(q);
          })
        : data.slice(0, 6);

      if (!q) {
        status.textContent = "Gợi ý phổ biến trên AJC ƠI! (nhập từ khóa để lọc chính xác hơn):";
      } else if (matches.length === 0) {
        status.textContent = `Không tìm thấy kết quả phù hợp cho "${query}". Thử từ khóa khác hoặc gửi câu hỏi tại Liên hệ & góp ý.`;
      } else {
        status.textContent = `Tìm thấy ${matches.length} kết quả cho "${query}".`;
      }

      list.innerHTML = matches
        .slice(0, 12)
        .map(
          (item) => `
          <li>
            <a class="search-result-link" href="${item.url}">
              <span class="pill pill-soft" style="align-self:flex-start;">${item.category}</span>
              <span class="search-result-title">${item.title}</span>
              <span class="search-result-meta">${item.summary}</span>
            </a>
          </li>
        `
        )
        .join("");
    }

    function openSearch(initialQuery) {
      lastFocused = document.activeElement;
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      input.value = initialQuery || "";
      renderResults(input.value);
      input.focus();
    }

    function closeSearch() {
      modal.hidden = true;
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    document.querySelectorAll("[data-open-search]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.getAttribute("data-search-query") || "";
        openSearch(preset);
      });
    });

    // Hero inline search form hooks into global search modal
    document.querySelectorAll("[data-hero-search]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const field = form.querySelector("input");
        openSearch(field ? field.value : "");
      });
    });

    input.addEventListener("input", () => renderResults(input.value));
    closeBtn.addEventListener("click", closeSearch);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeSearch();
    });

    modal.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeSearch();
      } else {
        trapFocus(modal, e);
      }
    });

    // Shortcut '/' opens search when not typing in a field
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        modal.hidden &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) &&
        !document.activeElement.isContentEditable
      ) {
        e.preventDefault();
        openSearch("");
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Accessibility Toolbar (Font Size, High Contrast, Reduce Motion)
     ------------------------------------------------------------------------ */
  function loadA11yPrefs() {
    try {
      return JSON.parse(localStorage.getItem(A11Y_STORAGE_KEY)) || {};
    } catch (_) {
      return {};
    }
  }

  function applyA11yPrefs(prefs) {
    const root = document.documentElement;
    if (prefs.fontSize && prefs.fontSize !== "normal") {
      root.setAttribute("data-font-size", prefs.fontSize);
    } else {
      root.removeAttribute("data-font-size");
    }

    if (prefs.contrast === "high") {
      root.setAttribute("data-contrast", "high");
    } else {
      root.removeAttribute("data-contrast");
    }

    if (prefs.motion === "reduce") {
      root.setAttribute("data-motion", "reduce");
    } else {
      root.removeAttribute("data-motion");
    }
  }

  function initA11yToolbar() {
    const prefs = loadA11yPrefs();
    applyA11yPrefs(prefs);

    if (document.getElementById("a11y-widget")) return;

    const widget = document.createElement("aside");
    widget.id = "a11y-widget";
    widget.className = "a11y-widget";
    widget.setAttribute("aria-label", "Công cụ hỗ trợ tiếp cận");
    widget.innerHTML = `
      <div id="a11y-panel" class="a11y-panel" hidden>
        <p class="a11y-panel-title">Tùy chỉnh hiển thị (WCAG AA)</p>
        <div>
          <span class="form-label" style="display:block; margin-bottom:0.35rem;">Cỡ chữ</span>
          <div class="a11y-btn-row">
            <button type="button" class="a11y-opt-btn" data-a11y-font="normal" aria-pressed="true">100%</button>
            <button type="button" class="a11y-opt-btn" data-a11y-font="large" aria-pressed="false">112%</button>
            <button type="button" class="a11y-opt-btn" data-a11y-font="xlarge" aria-pressed="false">125%</button>
          </div>
        </div>
        <button type="button" class="a11y-opt-btn" data-a11y-contrast aria-pressed="false">Tương phản cao: Tắt</button>
        <button type="button" class="a11y-opt-btn" data-a11y-motion aria-pressed="false">Giảm chuyển động: Tắt</button>
        <button type="button" class="a11y-opt-btn" data-a11y-reset>Khôi phục mặc định</button>
      </div>
      <button type="button" class="a11y-toggle" aria-expanded="false" aria-controls="a11y-panel">
        <span aria-hidden="true">Aa</span> Hỗ trợ đọc
      </button>
    `;
    document.body.appendChild(widget);

    const toggleBtn = widget.querySelector(".a11y-toggle");
    const panel = widget.querySelector("#a11y-panel");
    const fontBtns = widget.querySelectorAll("[data-a11y-font]");
    const contrastBtn = widget.querySelector("[data-a11y-contrast]");
    const motionBtn = widget.querySelector("[data-a11y-motion]");
    const resetBtn = widget.querySelector("[data-a11y-reset]");

    function syncUI(state) {
      const currentFont = state.fontSize || "normal";
      fontBtns.forEach((b) => {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-a11y-font") === currentFont));
      });
      const isHigh = state.contrast === "high";
      contrastBtn.setAttribute("aria-pressed", String(isHigh));
      contrastBtn.textContent = `Tương phản cao: ${isHigh ? "Bật" : "Tắt"}`;

      const isReduce = state.motion === "reduce";
      motionBtn.setAttribute("aria-pressed", String(isReduce));
      motionBtn.textContent = `Giảm chuyển động: ${isReduce ? "Bật" : "Tắt"}`;
    }

    function saveAndApply(state) {
      try {
        localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(state));
      } catch (_) {}
      applyA11yPrefs(state);
      syncUI(state);
    }

    syncUI(prefs);

    toggleBtn.addEventListener("click", () => {
      const open = toggleBtn.getAttribute("aria-expanded") === "true";
      toggleBtn.setAttribute("aria-expanded", String(!open));
      panel.hidden = open;
    });

    fontBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = Object.assign({}, loadA11yPrefs(), {
          fontSize: btn.getAttribute("data-a11y-font")
        });
        saveAndApply(next);
      });
    });

    contrastBtn.addEventListener("click", () => {
      const cur = loadA11yPrefs();
      const next = Object.assign({}, cur, {
        contrast: cur.contrast === "high" ? "normal" : "high"
      });
      saveAndApply(next);
    });

    motionBtn.addEventListener("click", () => {
      const cur = loadA11yPrefs();
      const next = Object.assign({}, cur, {
        motion: cur.motion === "reduce" ? "normal" : "reduce"
      });
      saveAndApply(next);
    });

    resetBtn.addEventListener("click", () => {
      saveAndApply({ fontSize: "normal", contrast: "normal", motion: "normal" });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) {
        panel.hidden = true;
        toggleBtn.setAttribute("aria-expanded", "false");
        toggleBtn.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Reusable Accessible Accordions ([data-accordion])
     ------------------------------------------------------------------------ */
  function initAccordions() {
    document.querySelectorAll("[data-accordion]").forEach((group) => {
      const singleMode = group.getAttribute("data-accordion") === "single";
      const triggers = group.querySelectorAll(".accordion-trigger");

      triggers.forEach((trigger) => {
        const panelId = trigger.getAttribute("aria-controls");
        const panel = panelId ? document.getElementById(panelId) : null;
        if (!panel) return;

        trigger.addEventListener("click", () => {
          const isOpen = trigger.getAttribute("aria-expanded") === "true";
          if (singleMode && !isOpen) {
            triggers.forEach((other) => {
              other.setAttribute("aria-expanded", "false");
              const otherPanel = document.getElementById(other.getAttribute("aria-controls"));
              if (otherPanel) otherPanel.hidden = true;
            });
          }
          trigger.setAttribute("aria-expanded", String(!isOpen));
          panel.hidden = isOpen;
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. Reusable Accessible Filter Bars ([data-filter-group])
     ------------------------------------------------------------------------ */
  function initFilters() {
    document.querySelectorAll("[data-filter-group]").forEach((group) => {
      const name = group.getAttribute("data-filter-group");
      const target = document.querySelector(`[data-filter-target="${name}"]`);
      if (!target) return;

      const buttons = group.querySelectorAll("[data-filter]");
      const items = target.querySelectorAll("[data-filter-item]");
      const statusEl = document.querySelector(`[data-filter-status="${name}"]`);
      const searchInput = document.querySelector(`[data-filter-search="${name}"]`);

      let activeCategory = "all";
      let searchTerm = "";

      function applyFilter() {
        let visibleCount = 0;
        const normQuery = normalizeText(searchTerm);

        items.forEach((item) => {
          const cats = (item.getAttribute("data-category") || "")
            .toLowerCase()
            .split(/[\s,]+/)
            .filter(Boolean);
          const matchCat = activeCategory === "all" || cats.includes(activeCategory);
          const matchText = !normQuery || normalizeText(item.textContent).includes(normQuery);

          const show = matchCat && matchText;
          item.hidden = !show;
          if (show) visibleCount += 1;
        });

        if (statusEl) {
          statusEl.textContent =
            visibleCount === 0
              ? "Không tìm thấy mục nào phù hợp với bộ lọc hiện tại."
              : `Đang hiển thị ${visibleCount} trên tổng số ${items.length} mục.`;
        }
      }

      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCategory = btn.getAttribute("data-filter") || "all";
          buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
          applyFilter();
        });
      });

      if (searchInput) {
        searchInput.addEventListener("input", () => {
          searchTerm = searchInput.value;
          applyFilter();
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Reusable Accessible Tabs ([data-tabs] / [role="tablist"])
     ------------------------------------------------------------------------ */
  function initTabs() {
    document.querySelectorAll('[role="tablist"]').forEach((tabList) => {
      const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
      if (!tabs.length) return;

      function activateTab(selectedTab) {
        tabs.forEach((tab) => {
          const isSelected = tab === selectedTab;
          tab.setAttribute("aria-selected", String(isSelected));
          tab.setAttribute("tabindex", isSelected ? "0" : "-1");
          const panel = document.getElementById(tab.getAttribute("aria-controls"));
          if (panel) panel.hidden = !isSelected;
        });
      }

      tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => activateTab(tab));
        tab.addEventListener("keydown", (e) => {
          let nextIdx = null;
          if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
          else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") nextIdx = 0;
          else if (e.key === "End") nextIdx = tabs.length - 1;

          if (nextIdx !== null) {
            e.preventDefault();
            activateTab(tabs[nextIdx]);
            tabs[nextIdx].focus();
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. Reusable Accessible Modals ([data-modal] + [data-modal-open])
        Auto-injects shared #ajc-detail-modal when referenced by .compact-card
     ------------------------------------------------------------------------ */
  function initModals() {
    if (document.querySelector('[data-modal-open="ajc-detail-modal"]') && !document.getElementById("ajc-detail-modal")) {
      const shared = document.createElement("div");
      shared.id = "ajc-detail-modal";
      shared.className = "modal-backdrop";
      shared.setAttribute("data-modal", "");
      shared.setAttribute("role", "dialog");
      shared.setAttribute("aria-modal", "true");
      shared.setAttribute("aria-labelledby", "ajc-detail-modal-title");
      shared.hidden = true;
      shared.innerHTML =
        '<div class="modal-dialog">' +
          '<div class="modal-header">' +
            '<div>' +
              '<span class="pill pill-yellow" data-modal-slot="badge">Chi tiết</span>' +
              '<h2 id="ajc-detail-modal-title" data-modal-slot="title">Thông tin chi tiết</h2>' +
            '</div>' +
            '<button type="button" class="modal-close" data-modal-close aria-label="Đóng cửa sổ chi tiết">&times;</button>' +
          '</div>' +
          '<img class="modal-cover-img" data-modal-slot="image" alt="" hidden>' +
          '<div class="modal-body" style="overflow-wrap:anywhere;">' +
            '<p class="text-muted" data-modal-slot="meta"></p>' +
            '<p data-modal-slot="body" style="white-space:pre-line; margin-bottom:0;"></p>' +
          '</div>' +
        '</div>';
      document.body.appendChild(shared);
    }

    let activeModal = null;
    let lastTrigger = null;

    function openModal(modal, trigger) {
      lastTrigger = trigger || document.activeElement;
      activeModal = modal;

      if (trigger) {
        const title = trigger.getAttribute("data-modal-title");
        const body = trigger.getAttribute("data-modal-body");
        const badge = trigger.getAttribute("data-modal-badge");
        const meta = trigger.getAttribute("data-modal-meta");
        const image = trigger.getAttribute("data-modal-image");
        const imageAlt = trigger.getAttribute("data-modal-image-alt") || title || "";

        const titleEl = modal.querySelector("[data-modal-slot='title']");
        const bodyEl = modal.querySelector("[data-modal-slot='body']");
        const badgeEl = modal.querySelector("[data-modal-slot='badge']");
        const metaEl = modal.querySelector("[data-modal-slot='meta']");
        const imageEl = modal.querySelector("[data-modal-slot='image']");

        if (titleEl && title) titleEl.textContent = title;
        if (bodyEl && body) bodyEl.textContent = body;
        if (badgeEl && badge) badgeEl.textContent = badge;
        if (metaEl && meta) metaEl.textContent = meta;
        if (imageEl) {
          if (image) {
            imageEl.src = image;
            imageEl.alt = imageAlt;
            imageEl.hidden = false;
          } else {
            imageEl.removeAttribute("src");
            imageEl.alt = "";
            imageEl.hidden = true;
          }
        }
      }

      modal.hidden = false;
      document.body.style.overflow = "hidden";
      const focusables = getFocusable(modal);
      if (focusables.length) focusables[0].focus();
    }

    function closeModal() {
      if (!activeModal) return;
      activeModal.hidden = true;
      document.body.style.overflow = "";
      activeModal = null;
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
    }

    document.querySelectorAll("[data-modal-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-modal-open");
        const modal = document.getElementById(targetId);
        if (modal) openModal(modal, btn);
      });
    });

    document.querySelectorAll("[data-modal]").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest("[data-modal-close]")) {
          closeModal();
        }
      });
      modal.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          closeModal();
        } else {
          trapFocus(modal, e);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. Reusable Accessible Form Validation ([data-validate-form])
     ------------------------------------------------------------------------ */
  function initForms() {
    document.querySelectorAll("[data-validate-form]").forEach((form) => {
      form.setAttribute("novalidate", "novalidate");
      const statusEl = form.querySelector("[data-form-status]");

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        let firstInvalid = null;
        const fields = form.querySelectorAll("input, select, textarea");

        fields.forEach((field) => {
          const errorEl = field.id ? document.getElementById(`${field.id}-error`) : null;
          let message = "";
          const val = field.value.trim();

          if (field.hasAttribute("required") && !val) {
            message = "Vui lòng điền thông tin cho mục này.";
          } else if (field.type === "email" && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
            message = "Vui lòng nhập địa chỉ email hợp lệ (ví dụ: ban@example.com).";
          } else if (field.minLength > 0 && val.length < field.minLength) {
            message = `Vui lòng nhập tối thiểu ${field.minLength} ký tự.`;
          }

          if (message) {
            field.setAttribute("aria-invalid", "true");
            if (errorEl) {
              errorEl.textContent = message;
              field.setAttribute("aria-describedby", errorEl.id);
            }
            if (!firstInvalid) firstInvalid = field;
          } else {
            field.removeAttribute("aria-invalid");
            if (errorEl) errorEl.textContent = "";
          }
        });

        if (firstInvalid) {
          firstInvalid.focus();
          if (statusEl) {
            statusEl.hidden = false;
            statusEl.className = "form-status form-status--error";
            statusEl.textContent = "Có thông tin chưa hợp lệ. Vui lòng kiểm tra lại các mục được đánh dấu.";
          }
          return;
        }

        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = "form-status form-status--success";
          statusEl.textContent =
            form.getAttribute("data-success-message") ||
            "Cảm ơn bạn đã gửi thông tin! Đội ngũ AJC ƠI! đã tiếp nhận và sẽ phản hồi sớm nhất.";
        }
        form.reset();
      });
    });
  }


  /* ------------------------------------------------------------------------
     11. Motion helpers: page transition, scroll reveal, winding ribbons
     ------------------------------------------------------------------------ */
  function motionReduced() {
    return (
      document.documentElement.getAttribute("data-motion") === "reduce" ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    );
  }

  function initPageTransition() {
    let curtain = document.getElementById("page-transition");
    if (!curtain) {
      curtain = document.createElement("div");
      curtain.id = "page-transition";
      curtain.className = "page-transition";
      curtain.setAttribute("aria-hidden", "true");
      curtain.innerHTML = '<span class="page-transition-mark">AJC \u01a0I!</span>';
      document.body.appendChild(curtain);
    }

    if (!motionReduced() && sessionStorage.getItem("ajc_nav") === "1") {
      curtain.classList.add("is-entering");
      setTimeout(() => curtain.classList.remove("is-entering"), 460);
    }
    try { sessionStorage.removeItem("ajc_nav"); } catch (_) {}

    window.addEventListener("pageshow", (e) => {
      if (e.persisted) curtain.classList.remove("is-leaving");
    });

    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || /^(mailto:|tel:)/.test(href)) return;
      let url;
      try { url = new URL(link.href, window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin || !/\.html?$/.test(url.pathname)) return;
      if (url.pathname === window.location.pathname && url.hash) return;
      if (motionReduced()) return;
      e.preventDefault();
      try { sessionStorage.setItem("ajc_nav", "1"); } catch (_) {}
      curtain.classList.add("is-leaving");
      setTimeout(() => { window.location.href = link.href; }, 290);
    });
  }

  function initReveal() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!items.length) return;
    document.documentElement.classList.add("js-ready");
    if (motionReduced() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    items.forEach((el) => io.observe(el));
    setTimeout(() => items.forEach((el) => el.classList.add("is-visible")), 3500);
  }

  function initWindingRibbons() {
    const textPaths = document.querySelectorAll(".winding-ribbon textPath");
    if (!textPaths.length) return;

    const states = new Map();
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            const st = states.get(entry.target);
            if (st) st.visible = entry.isIntersecting;
          });
        })
      : null;

    function measurePhraseWidth(textPath, phrase) {
      let oneLen = 0;
      let twoLen = 0;
      try {
        textPath.textContent = phrase;
        oneLen = textPath.getComputedTextLength();
        textPath.textContent = phrase + phrase;
        twoLen = textPath.getComputedTextLength();
      } catch (_) {}

      if (!(oneLen > 0) && textPath.parentNode && typeof textPath.parentNode.getComputedTextLength === "function") {
        try {
          textPath.textContent = phrase;
          oneLen = textPath.parentNode.getComputedTextLength();
          textPath.textContent = phrase + phrase;
          twoLen = textPath.parentNode.getComputedTextLength();
        } catch (_) {}
      }

      if (twoLen - oneLen > 0) return twoLen - oneLen;
      if (oneLen > 0) return oneLen;

      // Reliable fallback for WebKit/Safari if SVG getComputedTextLength returns 0
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const cs = window.getComputedStyle(textPath.parentNode || textPath);
        ctx.font = `${cs.fontWeight || 900} ${cs.fontSize || "30px"} ${cs.fontFamily || "Inter, sans-serif"}`;
        const letterSpacing = parseFloat(cs.letterSpacing) || 3.6;
        return ctx.measureText(phrase).width + phrase.length * letterSpacing;
      } catch (_) {
        return phrase.length * 22;
      }
    }

    function setupRibbon(textPath) {
      const href = textPath.getAttribute("href") || textPath.getAttribute("xlink:href");
      if (!href) return;
      const curve = document.getElementById(href.slice(1));
      if (!curve) return;

      const svg = textPath.ownerSVGElement;
      const existing = states.get(svg);
      const basePhrase = existing
        ? existing.phrase
        : textPath.textContent.trim().replace(/\s+/g, " ") + "\u00a0";

      const repeatWidth = measurePhraseWidth(textPath, basePhrase);
      if (!(repeatWidth > 0)) return;

      let curveLen = 1800;
      try {
        const l = curve.getTotalLength();
        if (l > 0) curveLen = l;
      } catch (_) {}

      const copies = Math.max(3, Math.ceil(curveLen / repeatWidth) + 3);
      textPath.textContent = basePhrase.repeat(copies);

      if (existing) {
        existing.repeatWidth = repeatWidth;
        existing.position = existing.position % repeatWidth;
      } else {
        states.set(svg, {
          textPath,
          phrase: basePhrase,
          repeatWidth,
          position: 0,
          visible: true
        });
        if (observer) observer.observe(svg);
      }
    }

    textPaths.forEach(setupRibbon);

    // Re-measure cleanly once web fonts finish loading (never blocks start)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        textPaths.forEach(setupRibbon);
      }).catch(() => {});
    }

    const speed = 60;
    let previousTime;
    function tick(time) {
      const elapsed = previousTime === undefined ? 0 : Math.min(time - previousTime, 50) / 1000;
      previousTime = time;

      if (!motionReduced()) {
        states.forEach((state) => {
          if (!state.visible) return;
          state.position = (state.position + speed * elapsed) % state.repeatWidth;
          const offset = state.position - state.repeatWidth;
          state.textPath.setAttribute("startOffset", String(offset));
        });
      }
      requestAnimationFrame(tick);
    }
    if (states.size) requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Initialize Everything on DOM Ready
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initActiveNav();
    initDropdowns();
    initMobileDrawer();
    initGlobalSearch();
    initA11yToolbar();
    initAccordions();
    initFilters();
    initTabs();
    initModals();
    initForms();
    initPageTransition();
    initReveal();
    initWindingRibbons();
  });
})();
