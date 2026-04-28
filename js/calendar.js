/* ========================================================================
   CALENDAR — Render del calendario y navegación de meses
   ======================================================================== */

import { BUSINESS } from "./config.js";
import { $, el, toLocalISODate, parseLocalDate } from "./utils.js";
import { getState, setState } from "./state.js";

const MONTH_NAMES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

let onDateSelect = () => {};

export function initCalendar(handleDateSelect) {
    onDateSelect = handleDateSelect;

    $("#btnPrevMonth").addEventListener("click", () => navigate(-1));
    $("#btnNextMonth").addEventListener("click", () => navigate(+1));

    const { currentMonth, currentYear } = getState();
    render(currentMonth, currentYear);
}

function navigate(delta) {
    let { currentMonth, currentYear } = getState();
    currentMonth += delta;
    if (currentMonth < 0)  { currentMonth = 11; currentYear--; }
    if (currentMonth > 11) { currentMonth = 0;  currentYear++; }
    setState({ currentMonth, currentYear });
    render(currentMonth, currentYear);
}

export function render(month, year) {
    const grid  = $("#calendarGrid");
    const label = $("#currentMonthLabel");

    grid.style.opacity = "0";
    grid.replaceChildren();
    label.textContent = `${MONTH_NAMES[month]} ${year}`;

    const firstDay   = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstIndex = firstDay.getDay();

    // Huecos iniciales.
    for (let i = 0; i < firstIndex; i++) {
        grid.append(el("div", { class: "calendar-day empty" }));
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = toLocalISODate(today);

    const maxDate = new Date(today);
    maxDate.setMonth(maxDate.getMonth() + BUSINESS.MAX_MESES_ANTELACION);

    // Estado actual y selección previa.
    const { selectedDate } = getState();

    for (let i = 1; i <= daysInMonth; i++) {
        const loopDate = new Date(year, month, i);
        const dayOfWeek = loopDate.getDay();
        const dateStr = toLocalISODate(loopDate);

        const node = el("div", { class: "calendar-day", text: String(i) });

        const isPast    = loopDate < today;
        const isClosed  = BUSINESS.DIAS_CIERRE.includes(dayOfWeek);
        const isTooFar  = loopDate > maxDate;

        if (dateStr === todayStr) node.classList.add("today");

        if (isClosed || isPast || isTooFar) {
            node.classList.add("full");
            node.title =
                isClosed ? "Cerrado" :
                isPast   ? "Fecha pasada" :
                           `Reserva máxima: ${BUSINESS.MAX_MESES_ANTELACION} meses de antelación`;
        } else {
            node.addEventListener("click", () => {
                document.querySelectorAll(".calendar-day").forEach((d) => d.classList.remove("selected"));
                node.classList.add("selected");
                onDateSelect(dateStr);
            });
        }

        if (selectedDate === dateStr) node.classList.add("selected");

        grid.append(node);
    }

    requestAnimationFrame(() => {
        grid.style.transition = "opacity 0.4s ease";
        grid.style.opacity = "1";
    });
}

// Re-render del mes actual (útil al cambiar de modo admin).
export function rerender() {
    const { currentMonth, currentYear } = getState();
    render(currentMonth, currentYear);
}
