/* ========================================================================
   BOOKING — Flujo de cliente: barberos → slots → confirmación → cita activa
   ======================================================================== */

import { BARBEROS, BUSINESS, STORAGE_KEYS } from "./config.js";
import {
    $, el, formatDateEs, minutesToHHMM,
    parseLocalDateTime, sanitizeName, sanitizePhone,
    isValidDateStr, isValidTimeStr,
} from "./utils.js";
import { getState, setState } from "./state.js";
import { crearReserva, borrarReserva, existeReserva } from "./firebase.js";
import { toast, confirmDialog } from "./ui.js";

/* ---------- INIT ---------- */

let domCache = null;
function dom() {
    if (domCache) return domCache;
    domCache = {
        barbersContainer: $("#barbersContainer"),
        barbersGrid:      $("#barbersGrid"),
        slotsContainer:   $("#slotsContainer"),
        slotsGrid:        $("#slotsGrid"),
        slotsHeader:      $("#slotsContainer h4"),
        bookingForm:      $("#bookingForm"),
        bookingSummary:   $("#bookingSummary"),
        clientName:       $("#clientName"),
        clientPhone:      $("#clientPhone"),
        privacyCheck:     $("#privacyCheck"),
        confirmBtn:       $("#confirmBtn"),
        successDiv:       $("#bookingSuccess"),
        successDetails:   $("#successDetails"),
        finishBtn:        $("#btnFinishBooking"),
        myBooking:        $("#myBookingContainer"),
        activeDate:       $("#activeDate"),
        activeTime:       $("#activeTime"),
        activeBarber:     $("#activeBarber"),
        cancelBtn:        $("#btnCancelBooking"),
        calendarWrap:     $(".calendar-wrapper"),
        hero:             $(".hero"),
        sectionHeader:    $("#reservas .section-header"),
        selectedDateText: $("#selectedDateText"),
    };
    return domCache;
}

export function initBooking() {
    const d = dom();

    d.confirmBtn.addEventListener("click", confirmarReserva);
    d.finishBtn .addEventListener("click", () => location.reload());

    // Validación visual reactiva.
    d.clientName .addEventListener("input", () => d.clientName .classList.remove("invalid"));
    d.clientPhone.addEventListener("input", () => d.clientPhone.classList.remove("invalid"));
}

/* ---------- FLUJO: SELECCIÓN DE FECHA ---------- */

// Llamado desde calendar.js cuando se elige un día.
export function onDateChosen(dateStr) {
    const d = dom();
    setState({ selectedDate: dateStr, selectedBarber: null, selectedSlot: null });

    if (d.selectedDateText) d.selectedDateText.textContent = formatDateEs(dateStr);

    d.bookingForm   .classList.add("hidden");
    d.slotsContainer.classList.add("hidden");
    renderBarbers();
}

function renderBarbers() {
    const d = dom();
    d.barbersContainer.classList.remove("hidden");
    d.barbersContainer.scrollIntoView({ behavior: "smooth", block: "center" });
    d.barbersGrid.replaceChildren();

    BARBEROS.forEach((barbero) => {
        const card = el("div", { class: "barber-card" });

        const img  = el("img",  { class: "barber-photo",
                                  attrs: { src: barbero.foto, alt: barbero.nombre, loading: "lazy" } });
        const name = el("div",  { class: "barber-name", text: barbero.nombre });

        card.append(img, name);
        card.addEventListener("click", () => selectBarber(barbero, card));
        d.barbersGrid.append(card);
    });
}

function selectBarber(barbero, cardEl) {
    setState({ selectedBarber: barbero, selectedSlot: null });
    document.querySelectorAll(".barber-card").forEach((c) => c.classList.remove("selected"));
    cardEl.classList.add("selected");
    renderSlots();
}

/* ---------- SLOTS DE HORA ---------- */

// Genera slots [{ hora, barberoId }] disponibles para una fecha dada.
export function generateSlotsForDate(dateStr) {
    const out = [];
    const dateObj   = parseLocalDateTime(dateStr, "00:00");
    const dayOfWeek = dateObj.getDay();
    if (BUSINESS.DIAS_CIERRE.includes(dayOfWeek)) return out;

    const now = new Date();
    const isToday = dateStr === toLocalISODateOf(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const reservas = getState().reservas;

    for (const turno of BUSINESS.TURNOS) {
        for (let m = turno.inicio; m + BUSINESS.DURACION_CORTE <= turno.fin; m += BUSINESS.DURACION_CORTE) {
            if (isToday && m <= nowMinutes) continue;
            const hora = minutesToHHMM(m);

            for (const barbero of BARBEROS) {
                const taken = reservas.some((r) =>
                    r.fecha === dateStr && r.hora === hora && r.id_barbero === barbero.id);
                if (!taken) out.push({ hora, barbero });
            }
        }
    }
    return out;
}

// Helper local para evitar import circular en utils.
function toLocalISODateOf(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function renderSlots() {
    const d = dom();
    const { selectedDate, selectedBarber } = getState();
    if (!selectedDate || !selectedBarber) return;

    d.slotsContainer.classList.remove("hidden");
    d.slotsContainer.scrollIntoView({ behavior: "smooth", block: "center" });
    d.slotsHeader.replaceChildren(
        document.createTextNode("Horarios disponibles para el "),
        el("span", { class: "highlight-text", text: formatDateEs(selectedDate) }),
    );

    d.slotsGrid.style.display = "";
    d.slotsGrid.replaceChildren();

    const slots = generateSlotsForDate(selectedDate)
        .filter((s) => s.barbero.id === selectedBarber.id);

    if (slots.length === 0) {
        d.slotsGrid.append(el("p", { text: "No hay huecos disponibles para este barbero." }));
        return;
    }

    for (const slot of slots) {
        const btn = el("button", {
            class: "slot-btn",
            text: slot.hora,
            attrs: {
                "aria-label": `Reservar cita a las ${slot.hora}`,
                title: `Reservar a las ${slot.hora}`,
            },
        });
        btn.addEventListener("click", () => selectSlot(slot));
        d.slotsGrid.append(btn);
    }
}

function selectSlot(slot) {
    const d = dom();
    setState({ selectedSlot: slot });
    d.bookingForm.classList.remove("hidden");

    const { selectedDate } = getState();
    d.bookingSummary.textContent =
        `Reserva: ${formatDateEs(selectedDate)} a las ${slot.hora} con ${slot.barbero.nombre}`;

    d.bookingForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* ---------- CONFIRMACIÓN ---------- */

async function confirmarReserva() {
    const d = dom();
    const { selectedDate, selectedSlot, reservas } = getState();

    // Anti-spam por dispositivo (defensa en profundidad — la auténtica
    // está en firestore.rules con `request.time`).
    const last = Number(localStorage.getItem(STORAGE_KEYS.LAST_BOOKING) || 0);
    if (last && (Date.now() - last) < BUSINESS.COOLDOWN_RESERVA_SEG * 1000) {
        toast("Espera unos segundos antes de realizar otra reserva.", "warning");
        return;
    }

    // Validación de selección.
    if (!selectedDate || !isValidDateStr(selectedDate) || !selectedSlot
        || !isValidTimeStr(selectedSlot.hora) || !selectedSlot.barbero) {
        toast("Selección incompleta. Vuelve a elegir día, barbero y hora.", "error");
        return;
    }

    // Validación de campos.
    const name = sanitizeName(d.clientName.value);
    if (!name.valid) {
        d.clientName.classList.add("invalid");
        toast("Introduce un nombre válido (solo letras, 2-50 caracteres).", "error");
        d.clientName.focus();
        return;
    }

    const phone = sanitizePhone(d.clientPhone.value);
    if (!phone.valid) {
        d.clientPhone.classList.add("invalid");
        toast("Introduce un teléfono válido (mínimo 9 dígitos).", "error");
        d.clientPhone.focus();
        return;
    }

    if (!d.privacyCheck.checked) {
        toast("Debes aceptar la política de privacidad.", "warning");
        return;
    }

    // Estado de carga.
    d.confirmBtn.disabled = true;
    const originalText = d.confirmBtn.textContent;
    d.confirmBtn.textContent = "Procesando...";

    // Anti-doble booking (cliente). El refuerzo definitivo está en las
    // reglas Firestore vía verificación de unicidad por (fecha+hora+barbero).
    const ocupado = reservas.some((r) =>
        r.fecha === selectedDate &&
        r.hora === selectedSlot.hora &&
        r.id_barbero === selectedSlot.barbero.id);

    if (ocupado) {
        toast("Alguien acaba de reservar este hueco. Recargando...", "error");
        setTimeout(() => location.reload(), 1500);
        return;
    }

    const payload = {
        cliente:    name.value,
        telefono:   phone.value,
        fecha:      selectedDate,
        hora:       selectedSlot.hora,
        barbero:    selectedSlot.barbero.nombre,
        id_barbero: selectedSlot.barbero.id,
    };

    try {
        const id = await crearReserva(payload);
        localStorage.setItem(STORAGE_KEYS.LAST_BOOKING, String(Date.now()));
        localStorage.setItem(STORAGE_KEYS.MI_RESERVA, JSON.stringify({
            id,
            fecha:    payload.fecha,
            hora:     payload.hora,
            barbero:  payload.barbero,
            telefono: payload.telefono,
        }));

        showSuccess(payload);
    } catch (err) {
        console.error("[booking] error guardando reserva:", err);
        toast("Hubo un error al guardar la reserva. Inténtalo de nuevo.", "error");
        d.confirmBtn.disabled = false;
        d.confirmBtn.textContent = originalText;
    }
}

function showSuccess(payload) {
    const d = dom();
    // Limpieza de pantalla.
    d.bookingForm     .classList.add("hidden");
    d.slotsContainer  .classList.add("hidden");
    d.barbersContainer.classList.add("hidden");
    d.calendarWrap    .classList.add("hidden");
    d.sectionHeader   .classList.add("hidden");

    // Detalles renderizados con DOM seguro (sin innerHTML).
    d.successDetails.replaceChildren(
        line("Cliente:", payload.cliente),
        line("Fecha:",   formatDateEs(payload.fecha)),
        line("Hora:",    payload.hora),
        line("Barbero:", payload.barbero),
    );

    d.successDiv.classList.remove("hidden");
    d.successDiv.scrollIntoView({ behavior: "smooth", block: "center" });
}

function line(label, value) {
    const wrap = document.createElement("div");
    wrap.append(el("strong", { text: label }), document.createTextNode(" " + value));
    return wrap;
}

/* ---------- CITA ACTIVA (LocalStorage + verificación remota) ---------- */

export async function checkActiveBooking() {
    const d = dom();
    const raw = localStorage.getItem(STORAGE_KEYS.MI_RESERVA);
    if (!raw) return;

    let reserva;
    try { reserva = JSON.parse(raw); }
    catch {
        localStorage.removeItem(STORAGE_KEYS.MI_RESERVA);
        return;
    }

    // Validación de integridad del registro local.
    if (!reserva || !isValidDateStr(reserva.fecha) || !isValidTimeStr(reserva.hora) || !reserva.id) {
        localStorage.removeItem(STORAGE_KEYS.MI_RESERVA);
        return;
    }

    const fechaCita = parseLocalDateTime(reserva.fecha, reserva.hora);
    if (fechaCita < new Date()) {
        localStorage.removeItem(STORAGE_KEYS.MI_RESERVA);
        return;
    }

    // Verificar contra Firestore que sigue existiendo.
    const exists = await existeReserva(reserva.id);
    if (!exists) {
        localStorage.removeItem(STORAGE_KEYS.MI_RESERVA);
        return;
    }

    // Mostrar tarjeta de cita activa.
    d.calendarWrap .classList.add("hidden");
    d.hero?.classList.add("hidden");
    d.sectionHeader.classList.add("hidden");

    d.activeDate  .textContent = formatDateEs(reserva.fecha);
    d.activeTime  .textContent = reserva.hora;
    d.activeBarber.textContent = reserva.barbero;

    d.myBooking.classList.remove("hidden");
    d.myBooking.scrollIntoView({ behavior: "smooth", block: "center" });

    d.cancelBtn.onclick = () => cancelarReserva(reserva);
}

async function cancelarReserva(reserva) {
    const fechaCita = parseLocalDateTime(reserva.fecha, reserva.hora);
    const horasRestantes = (fechaCita - new Date()) / (1000 * 60 * 60);

    if (horasRestantes < BUSINESS.HORAS_MIN_CANCELACION) {
        const ok = await confirmDialog(
            `Faltan menos de ${BUSINESS.HORAS_MIN_CANCELACION} h para tu cita. La cancelación online no está disponible. ¿Quieres avisar por WhatsApp?`,
            { ok: "Abrir WhatsApp", cancel: "Cerrar" },
        );
        if (ok) {
            const url = `https://wa.me/${encodeURIComponent(BUSINESS.WHATSAPP_CONTACTO)}`;
            window.open(url, "_blank", "noopener,noreferrer");
        }
        return;
    }

    const ok = await confirmDialog("¿Seguro que quieres cancelar tu cita? Esta acción es irreversible.");
    if (!ok) return;

    try {
        await borrarReserva(reserva.id);
        localStorage.removeItem(STORAGE_KEYS.MI_RESERVA);
        toast("Cita cancelada correctamente.", "success");
        setTimeout(() => location.reload(), 1200);
    } catch (err) {
        console.error("[booking] error cancelando:", err);
        toast("No se pudo cancelar. Contacta con la barbería.", "error");
    }
}
