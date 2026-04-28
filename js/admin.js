/* ========================================================================
   ADMIN — Login + panel + agenda diaria
   ======================================================================== */

import { $, el, formatDateEs } from "./utils.js";
import { getState, setState } from "./state.js";
import { tryAdminLogin, lockoutRemainingSec } from "./auth.js";
import { borrarReserva } from "./firebase.js";
import { toast, confirmDialog } from "./ui.js";
import { rerender as rerenderCalendar } from "./calendar.js";

let domCache = null;
function dom() {
    if (domCache) return domCache;
    domCache = {
        loginBtn:    $("#adminLoginBtn"),
        modal:       $("#adminModal"),
        modalClose:  $("#adminModalClose"),
        submitBtn:   $("#adminLoginSubmit"),
        passInput:   $("#adminPassword"),
        notice:      $("#adminModeNotice"),
        adminPanel:  $("#admin-panel"),
        tableBody:   $("#adminTableBody"),
        adminLink:   $("#adminLink"),
        slotsContainer: $("#slotsContainer"),
        slotsGrid:      $("#slotsGrid"),
        slotsHeader:    $("#slotsContainer h4"),
        barbersContainer: $("#barbersContainer"),
        myBooking:        $("#myBookingContainer"),
        successDiv:       $("#bookingSuccess"),
        calendarWrap:     $(".calendar-wrapper"),
        hero:             $(".hero"),
    };
    return domCache;
}

export function initAdmin() {
    const d = dom();

    // Botón candado en la nav.
    d.loginBtn?.addEventListener("click", () => {
        if (getState().isAdmin) {
            handleLogout();
        } else {
            openModal();
        }
    });

    // Link "Admin" en el footer (mismo flujo).
    d.adminLink?.addEventListener("click", (e) => {
        e.preventDefault();
        if (getState().isAdmin) handleLogout();
        else openModal();
    });

    d.modalClose?.addEventListener("click", closeModal);
    d.submitBtn ?.addEventListener("click", handleSubmit);
    d.passInput ?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") handleSubmit();
        if (e.key === "Escape") closeModal();
    });

    d.modal?.addEventListener("click", (e) => { if (e.target === d.modal) closeModal(); });
}

/* ---------- MODAL ---------- */

function openModal() {
    const d = dom();
    const blocked = lockoutRemainingSec();
    if (blocked > 0) {
        toast(`Acceso bloqueado. Reintenta en ${Math.ceil(blocked / 60)} min.`, "error", 5000);
        return;
    }
    d.modal.classList.remove("hidden");
    d.passInput.value = "";
    setTimeout(() => d.passInput.focus(), 50);
}

function closeModal() { dom().modal.classList.add("hidden"); }

async function handleSubmit() {
    const d = dom();
    const result = await tryAdminLogin(d.passInput.value);

    if (result.ok) {
        closeModal();
        activateAdminMode();
        return;
    }

    if (result.blockedSec > 0) {
        toast(`Demasiados intentos. Bloqueado ${Math.ceil(result.blockedSec / 60)} min.`, "error", 5000);
        closeModal();
        return;
    }

    const intentos = result.intentosRestantes;
    toast(intentos != null
        ? `Contraseña incorrecta. ${intentos} intento(s) restante(s).`
        : "Contraseña incorrecta.", "error");
    d.passInput.value = "";
    d.passInput.focus();
}

/* ---------- ACTIVAR / DESACTIVAR ---------- */

function activateAdminMode() {
    const d = dom();
    setState({ isAdmin: true });

    // Limpiar UI cliente.
    d.myBooking ?.classList.add("hidden");
    d.successDiv?.classList.add("hidden");
    d.calendarWrap?.classList.remove("hidden");
    d.hero?.classList.remove("hidden");

    d.notice?.classList.remove("hidden");
    if (d.loginBtn) {
        d.loginBtn.textContent = "🔓";
        d.loginBtn.style.opacity = "1";
    }

    toast("Modo administrador activado.", "success");
    rerenderCalendar();

    const { selectedDate } = getState();
    if (selectedDate) renderAgendaDia(selectedDate);
}

async function handleLogout() {
    const ok = await confirmDialog("¿Cerrar sesión de administrador?");
    if (ok) location.reload();
}

/* ---------- AGENDA DIARIA ---------- */

// Mostrar todas las citas de un día (sustituye al selector de slots).
export function renderAgendaDia(dateStr) {
    const d = dom();
    d.barbersContainer?.classList.add("hidden");
    d.slotsContainer.classList.remove("hidden");
    d.slotsGrid.style.display = "block";
    d.slotsGrid.replaceChildren();

    d.slotsHeader.textContent = `📅 Gestión Admin: Citas del ${formatDateEs(dateStr)}`;

    const citas = getState().reservas
        .filter((r) => r.fecha === dateStr)
        .sort((a, b) => a.hora.localeCompare(b.hora));

    if (citas.length === 0) {
        const empty = el("p", {
            text: "No hay citas para este día.",
            style: { gridColumn: "1/-1", textAlign: "center" },
        });
        d.slotsGrid.append(empty);
        return;
    }

    for (const cita of citas) d.slotsGrid.append(buildAdminCard(cita));

    d.slotsContainer.scrollIntoView({ behavior: "smooth", block: "center" });
}

function buildAdminCard(cita) {
    const card = el("div", { class: "admin-appointment-card" });
    const info = el("div", { class: "admin-card-info" });

    const time     = el("span", { class: "time", text: cita.hora });
    const cliente  = el("span", { text: `👤 ${cita.cliente || "Sin nombre"}` });

    let phone;
    if (cita.telefono) {
        phone = el("span", { class: "meta" });
        phone.append(
            document.createTextNode("📞 "),
            el("a", { text: cita.telefono, attrs: { href: `tel:${cita.telefono}` } }),
        );
    } else {
        phone = el("span", { class: "meta", text: "📞 Sin teléfono" });
    }

    const barbero = el("span", { class: "meta", text: `✂️ ${cita.barbero || "—"}` });

    info.append(time, cliente, phone, barbero);

    const del = el("button", {
        class: "btn-delete-appt",
        text: "🗑️",
        attrs: { title: "Borrar cita", "aria-label": "Borrar cita" },
    });
    del.addEventListener("click", () => handleDelete(cita.id));

    card.append(info, del);
    return card;
}

async function handleDelete(id) {
    if (!getState().isAdmin) {
        toast("Acción no permitida.", "error");
        return;
    }
    const ok = await confirmDialog("¿Eliminar esta cita permanentemente?");
    if (!ok) return;

    try {
        await borrarReserva(id);
        toast("Cita eliminada.", "success");
        const { selectedDate } = getState();
        if (selectedDate) renderAgendaDia(selectedDate);
    } catch (err) {
        console.error("[admin] borrar:", err);
        toast("No se pudo eliminar. Revisa permisos.", "error");
    }
}

/* ---------- TABLA GLOBAL (panel oculto histórico) ---------- */

export function renderAdminTable() {
    const d = dom();
    if (!d.tableBody) return;
    d.tableBody.replaceChildren();

    const sorted = [...getState().reservas].sort((a, b) => {
        const dA = new Date(a.fecha), dB = new Date(b.fecha);
        if (dA - dB !== 0) return dB - dA;          // Fecha desc
        return a.hora.localeCompare(b.hora);        // Hora asc
    });

    for (const r of sorted) {
        const tr = el("tr");
        tr.append(
            el("td", { text: r.fecha }),
            el("td", { text: r.hora }),
            el("td", { text: r.cliente || "—" }),
            el("td", { text: r.barbero || `ID: ${r.id_barbero ?? "?"}` }),
        );
        d.tableBody.append(tr);
    }
}
