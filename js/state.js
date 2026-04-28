/* ========================================================================
   STATE — Single source of truth en memoria
   ------------------------------------------------------------------------
   Pequeño event-bus para desacoplar módulos: cuando cambian las reservas
   (por sync con Firestore) o el modo admin, los listeners reaccionan.
   ======================================================================== */

const listeners = new Set();

const state = {
    reservas: [],
    selectedDate: null,    // "YYYY-MM-DD"
    selectedBarber: null,  // objeto barbero
    selectedSlot: null,    // { hora, barbero }
    isAdmin: false,
    currentMonth: new Date().getMonth(),
    currentYear:  new Date().getFullYear(),
};

export function getState() {
    return state;
}

// Aplica un parche y notifica.
export function setState(patch) {
    Object.assign(state, patch);
    listeners.forEach((fn) => {
        try { fn(state, patch); }
        catch (e) { console.error("[state] listener error:", e); }
    });
}

export function onStateChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

// Limpia la selección manteniendo la fecha (al volver tras error).
export function resetFlow() {
    setState({ selectedBarber: null, selectedSlot: null });
}
