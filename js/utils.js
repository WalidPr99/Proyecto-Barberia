/* ========================================================================
   UTILS — Helpers puros: fechas, sanitización, validación, hashing, DOM
   ======================================================================== */

/* ---------- FECHAS ---------- */

// Formato YYYY-MM-DD usando *zona horaria local* (evita el corrimiento
// de día que provoca toISOString cuando el equipo está en GMT-).
export function toLocalISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

// Construye un Date local desde "YYYY-MM-DD" sin pasarlo por el parser
// UTC del navegador (que asume Z y desplaza el día en horarios negativos).
export function parseLocalDate(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
}

// Combina "YYYY-MM-DD" + "HH:MM" en un Date local.
export function parseLocalDateTime(dateStr, timeStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [h, min]  = timeStr.split(":").map(Number);
    return new Date(y, m - 1, d, h, min, 0, 0);
}

// Devuelve "Viernes, 13 de diciembre de 2025" (capitalizado).
export function formatDateEs(dateStr) {
    if (!dateStr) return "";
    const d = parseLocalDate(dateStr);
    const opciones = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
    const fecha = d.toLocaleDateString("es-ES", opciones);
    return fecha.charAt(0).toUpperCase() + fecha.slice(1);
}

// Convierte minutos desde medianoche a "HH:MM".
export function minutesToHHMM(minutos) {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/* ---------- SANITIZACIÓN / VALIDACIÓN ---------- */

// Escapa caracteres HTML peligrosos. Único punto de inserción seguro
// cuando es estrictamente necesario usar innerHTML.
export function escapeHTML(str) {
    if (str == null) return "";
    return String(str).replace(/[&<>"']/g, (m) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
    })[m]);
}

// Limpia y valida un nombre. Permite letras (incl. acentos y ñ), espacios,
// guion y apóstrofo. Rechaza dígitos y símbolos extraños.
export function sanitizeName(input) {
    const trimmed = String(input ?? "").trim().replace(/\s+/g, " ");
    const ok = /^[\p{L}][\p{L}\s'\-]{1,49}$/u.test(trimmed);
    return { value: trimmed, valid: ok };
}

// Valida un teléfono móvil: deja solo dígitos y "+" inicial; exige 9-15
// dígitos. Devuelve la versión normalizada para almacenar.
export function sanitizePhone(input) {
    const raw = String(input ?? "").trim();
    const onlyDigits = raw.replace(/\D/g, "");
    const normalized = raw.startsWith("+") ? "+" + onlyDigits : onlyDigits;
    const ok = onlyDigits.length >= 9 && onlyDigits.length <= 15;
    return { value: normalized, valid: ok };
}

// Comprueba que una cadena tenga formato HH:MM válido (00-23 / 00-59).
export function isValidTimeStr(str) {
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(str));
}

// Comprueba formato YYYY-MM-DD y que sea una fecha real.
export function isValidDateStr(str) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str))) return false;
    const d = parseLocalDate(str);
    return !Number.isNaN(d.getTime()) && toLocalISODate(d) === str;
}

/* ---------- HASHING ---------- */

// SHA-256 vía SubtleCrypto.
export async function sha256(message) {
    const buf = new TextEncoder().encode(String(message));
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}

/* ---------- DOM ---------- */

// Atajo seguro para crear elementos con texto plano (sin innerHTML).
export function el(tag, opts = {}, ...children) {
    const node = document.createElement(tag);
    if (opts.class)   node.className = opts.class;
    if (opts.text)    node.textContent = opts.text;
    if (opts.attrs)   for (const [k, v] of Object.entries(opts.attrs)) node.setAttribute(k, v);
    if (opts.style)   Object.assign(node.style, opts.style);
    if (opts.onClick) node.addEventListener("click", opts.onClick);
    for (const c of children) if (c) node.append(c);
    return node;
}

// Selector corto.
export const $ = (sel, root = document) => root.querySelector(sel);
