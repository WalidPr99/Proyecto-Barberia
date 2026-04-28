/* ========================================================================
   FIREBASE — Inicialización + servicio de reservas
   ------------------------------------------------------------------------
   Encapsula todo el acceso a Firestore para que el resto del código no
   conozca SDK ni nombres de colección.
   ======================================================================== */

import { initializeApp }
    from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
    getFirestore, collection, addDoc, onSnapshot,
    query, orderBy, deleteDoc, doc, getDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

import { firebaseConfig } from "./config.js";

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

const COLLECTION = "reservas";

/* ---------- API ---------- */

// Suscribe un callback al stream de reservas en tiempo real.
// Devuelve la función de unsubscribe.
export function subscribeReservas(onChange) {
    const q = query(collection(db, COLLECTION), orderBy("fecha", "desc"));
    return onSnapshot(
        q,
        (snap) => {
            const reservas = [];
            snap.forEach((d) => reservas.push({ id: d.id, ...d.data() }));
            onChange(reservas);
        },
        (err) => console.error("[firebase] onSnapshot:", err),
    );
}

// Crea una reserva. El payload ya viene saneado y validado.
export async function crearReserva(payload) {
    const docRef = await addDoc(collection(db, COLLECTION), {
        ...payload,
        timestamp: serverTimestamp(),
    });
    return docRef.id;
}

// Borra una reserva por ID.
export async function borrarReserva(id) {
    await deleteDoc(doc(db, COLLECTION, id));
}

// Comprueba si una reserva existe (verificación de integridad client-side).
export async function existeReserva(id) {
    try {
        const snap = await getDoc(doc(db, COLLECTION, id));
        return snap.exists();
    } catch (err) {
        console.warn("[firebase] existeReserva error:", err);
        // En caso de error de red asumimos que existe para no borrar
        // por error la referencia local del cliente.
        return true;
    }
}
