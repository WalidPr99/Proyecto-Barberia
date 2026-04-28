/* ========================================================================
   AUTH — Acceso administrador (UI)
   ------------------------------------------------------------------------
   ⚠️  Esto controla SOLO la visibilidad de la UI. La protección real de
   los datos se aplica en `firestore.rules` (ver README). El hash de la
   contraseña vive en `config.js`. El cliente expone el código fuente, así
   que NUNCA debe usarse este mecanismo para autorizar operaciones de
   escritura/borrado críticas sin reglas de servidor que las refuercen.
   ======================================================================== */

import { ADMIN, STORAGE_KEYS } from "./config.js";
import { sha256 } from "./utils.js";

// Bloqueo de fuerza bruta persistido en localStorage.
function getLockout() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.ADMIN_LOCKOUT);
        return raw ? JSON.parse(raw) : { intentos: 0, hasta: 0 };
    } catch {
        return { intentos: 0, hasta: 0 };
    }
}

function setLockout(data) {
    localStorage.setItem(STORAGE_KEYS.ADMIN_LOCKOUT, JSON.stringify(data));
}

export function clearLockout() {
    localStorage.removeItem(STORAGE_KEYS.ADMIN_LOCKOUT);
}

// Devuelve segundos restantes de bloqueo o 0 si está libre.
export function lockoutRemainingSec() {
    const { hasta } = getLockout();
    const diff = hasta - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

// Intenta autenticar. Devuelve { ok, blockedSec }.
export async function tryAdminLogin(password) {
    const blocked = lockoutRemainingSec();
    if (blocked > 0) return { ok: false, blockedSec: blocked };

    const hash = await sha256(password ?? "");
    if (hash === ADMIN.PASSWORD_HASH) {
        clearLockout();
        return { ok: true, blockedSec: 0 };
    }

    // Fallo: incrementar intentos.
    const state = getLockout();
    const intentos = state.intentos + 1;
    if (intentos >= ADMIN.MAX_INTENTOS) {
        const hasta = Date.now() + ADMIN.BLOQUEO_MINUTOS * 60 * 1000;
        setLockout({ intentos: 0, hasta });
        return { ok: false, blockedSec: ADMIN.BLOQUEO_MINUTOS * 60 };
    }
    setLockout({ intentos, hasta: 0 });
    return { ok: false, blockedSec: 0, intentosRestantes: ADMIN.MAX_INTENTOS - intentos };
}
