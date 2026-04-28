/* ========================================================================
   UI — Toasts, confirm, sticky-nav, modal de privacidad
   ------------------------------------------------------------------------
   Reemplaza alert() / confirm() nativos por componentes consistentes con
   el diseño y accesibles (Esc cierra, foco gestionado).
   ======================================================================== */

import { $, el } from "./utils.js";

/* ---------- TOASTS ---------- */

let toastContainer = null;

function ensureToastContainer() {
    if (toastContainer) return toastContainer;
    toastContainer = el("div", { class: "toast-container", attrs: { role: "status", "aria-live": "polite" } });
    document.body.appendChild(toastContainer);
    return toastContainer;
}

const TOAST_ICONS = {
    info:    "ℹ️",
    success: "✓",
    error:   "⚠️",
    warning: "⏳",
};

export function toast(message, type = "info", durationMs = 4000) {
    const cont = ensureToastContainer();
    const node = el("div", { class: `toast toast-${type}` },
        el("span", { class: "toast-icon", text: TOAST_ICONS[type] || "" }),
        el("span", { text: message }),
    );
    cont.appendChild(node);
    setTimeout(() => {
        node.style.opacity = "0";
        node.style.transition = "opacity 0.3s ease";
        setTimeout(() => node.remove(), 300);
    }, durationMs);
}

/* ---------- CONFIRM MODAL ---------- */

// Sustituye al confirm() del navegador. Devuelve Promise<boolean>.
export function confirmDialog(message, { ok = "Aceptar", cancel = "Cancelar" } = {}) {
    return new Promise((resolve) => {
        const overlay = el("div", { class: "confirm-overlay", attrs: { role: "dialog", "aria-modal": "true" } });
        const box = el("div", { class: "confirm-box" });
        const text = el("p", { text: message });

        const btnOk = el("button", { class: "btn btn-gold",         text: ok });
        const btnNo = el("button", { class: "btn btn-gold-outline", text: cancel });

        const close = (val) => {
            document.removeEventListener("keydown", onKey);
            overlay.remove();
            resolve(val);
        };
        const onKey = (e) => {
            if (e.key === "Escape") close(false);
            if (e.key === "Enter")  close(true);
        };

        btnOk.addEventListener("click", () => close(true));
        btnNo.addEventListener("click", () => close(false));
        overlay.addEventListener("click", (e) => { if (e.target === overlay) close(false); });
        document.addEventListener("keydown", onKey);

        const actions = el("div", { class: "confirm-actions" }, btnNo, btnOk);
        box.append(text, actions);
        overlay.append(box);
        document.body.append(overlay);
        btnOk.focus();
    });
}

/* ---------- STICKY NAV ---------- */

export function initStickyNav() {
    const nav = $("#stickyNav");
    if (!nav) return;
    const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 100);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
}

/* ---------- MODAL DE PRIVACIDAD ---------- */

export function initPrivacyModal() {
    const modal     = $("#privacyModal");
    const footerLnk = $("#openPrivacyBtn");
    const formLnk   = $("#formPrivacyLink");
    const closeBtn  = $("#privacyModalClose");
    if (!modal) return;

    const open = (e) => { if (e) e.preventDefault(); modal.classList.remove("hidden"); };
    const close = () => modal.classList.add("hidden");

    footerLnk?.addEventListener("click", open);
    formLnk  ?.addEventListener("click", open);
    closeBtn ?.addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.classList.contains("hidden")) close();
    });
}

/* ---------- SCROLL RESTORATION ---------- */

export function disableScrollRestoration() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
}
