/* ========================================================================
   MAIN — Entry point
   ------------------------------------------------------------------------
   Conecta los módulos: arranca Firebase, suscribe el estado, inicializa
   UI y dispatcher de eventos del flujo cliente/admin.
   ======================================================================== */

import { subscribeReservas } from "./firebase.js";
import { setState, getState, onStateChange } from "./state.js";
import { initStickyNav, initPrivacyModal, disableScrollRestoration } from "./ui.js";
import { initCalendar } from "./calendar.js";
import {
    initBooking, onDateChosen, renderSlots, checkActiveBooking,
} from "./booking.js";
import { initAdmin, renderAdminTable, renderAgendaDia } from "./admin.js";

function handleDateSelect(dateStr) {
    if (getState().isAdmin) {
        setState({ selectedDate: dateStr });
        renderAgendaDia(dateStr);
    } else {
        onDateChosen(dateStr);
    }
}

function bootstrap() {
    disableScrollRestoration();
    initStickyNav();
    initPrivacyModal();

    // Sincronización Firestore en tiempo real → cualquier cambio
    // refresca la UI relevante.
    subscribeReservas((reservas) => {
        setState({ reservas });
    });

    onStateChange((_, patch) => {
        if (patch.reservas) {
            renderAdminTable();
            const { selectedDate, selectedBarber, isAdmin } = getState();
            if (isAdmin && selectedDate) renderAgendaDia(selectedDate);
            else if (selectedDate && selectedBarber) renderSlots();
        }
    });

    initBooking();
    initCalendar(handleDateSelect);
    initAdmin();

    checkActiveBooking().catch((e) => console.error("[main] checkActiveBooking:", e));
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
} else {
    bootstrap();
}
