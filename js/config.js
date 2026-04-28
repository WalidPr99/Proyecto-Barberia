/* ========================================================================
   CONFIG — Configuración de Firebase y reglas de negocio
   ------------------------------------------------------------------------
   Edita estas constantes para personalizar la barbería sin tocar el resto
   del código.
   ======================================================================== */

// Configuración Firebase (sustituir por la del proyecto real).
// Estas claves son públicas por diseño en Firebase web; la seguridad se
// aplica en `firestore.rules`, no aquí.
export const firebaseConfig = {
    apiKey:            "AIzaSyBN_E4GE4YhlyIrzil-nOJpJBnMAMWFgCQ",
    authDomain:        "barberia-a92ea.firebaseapp.com",
    projectId:         "barberia-a92ea",
    storageBucket:     "barberia-a92ea.firebasestorage.app",
    messagingSenderId: "623996869112",
    appId:             "1:623996869112:web:ac32680d9ecb18f0385e0d",
    measurementId:     "G-09XCEPGXYT",
};

// Reglas de negocio
export const BUSINESS = {
    // Duración de cada cita en minutos.
    DURACION_CORTE: 30,

    // Días cerrados (0=Domingo, 1=Lunes, ..., 6=Sábado).
    DIAS_CIERRE: [0],

    // Turnos diarios expresados en minutos desde medianoche.
    TURNOS: [
        { inicio: 10 * 60,      fin: 14 * 60 + 30 }, // 10:00 - 14:30
        { inicio: 16 * 60 + 30, fin: 20 * 60 + 30 }, // 16:30 - 20:30
    ],

    // Antelación máxima permitida en meses.
    MAX_MESES_ANTELACION: 2,

    // Margen mínimo (horas) para cancelar online.
    HORAS_MIN_CANCELACION: 3,

    // Tiempo de espera entre reservas del mismo dispositivo (segundos).
    COOLDOWN_RESERVA_SEG: 15,

    // WhatsApp para cancelaciones tardías (formato internacional sin "+").
    WHATSAPP_CONTACTO: "34612453758",
};

// Catálogo de barberos.
export const BARBEROS = [
    {
        id: 1,
        nombre: "Barbero 1",
        foto: "https://images.unsplash.com/photo-1583542225031-4884a0d402aa?auto=format&fit=crop&w=300&q=80",
    },
    {
        id: 2,
        nombre: "Barbero 2",
        foto: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=300&q=80",
    },
    {
        id: 3,
        nombre: "Barbero 3",
        foto: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=300&q=80",
    },
];

// Configuración del acceso administrador (cliente).
// IMPORTANTE: Esto controla únicamente la UI. La protección real de la BD
// se implementa en `firestore.rules` (ver README).
export const ADMIN = {
    // Hash SHA-256 de la contraseña por defecto: "admin123".
    // Genera el tuyo con: `await sha256("MiPassword!")` en consola.
    PASSWORD_HASH: "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9",

    // Bloqueo tras N intentos fallidos.
    MAX_INTENTOS: 5,
    BLOQUEO_MINUTOS: 10,
};

// Claves de localStorage centralizadas para evitar typos.
export const STORAGE_KEYS = {
    MI_RESERVA:    "miReservaBarberia",
    LAST_BOOKING:  "lastBookingTime",
    ADMIN_LOCKOUT: "adminLockout",
};
