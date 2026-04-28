# Citas Barbería

Aplicación web para reservar citas en una barbería. Hecha con HTML, CSS y
JavaScript vanilla (ES Modules). Los datos se guardan en Firebase Firestore
y se sincronizan en tiempo real entre todos los clientes conectados.


## Qué hace

- Reserva online con calendario, elección de barbero y hora.
- Cuando alguien reserva, el hueco desaparece al instante para los demás.
- Si ya tienes una cita, al volver a entrar la ves arriba y puedes cancelarla
  hasta 3 horas antes (después solo por WhatsApp).
- Panel de administrador con la agenda del día y borrado de citas.
- Validación de nombre y teléfono, escape de HTML para evitar XSS,
  bloqueo del login admin tras varios intentos fallidos.
- Diseño responsive (móvil y escritorio).


## Estructura de carpetas

```
proyectoBarberia/
├── index.html
├── README.md
├── firestore.rules        Reglas de seguridad de la base de datos
├── .gitignore
├── img/
│   └── logo_insta.png
├── css/
│   ├── base.css           Variables, reset, tipografía
│   ├── layout.css         Nav, hero, secciones, footer
│   ├── components.css     Botones, calendario, formularios, modales
│   └── responsive.css     Media queries
└── js/
    ├── main.js            Punto de entrada
    ├── config.js          Configuración Firebase y reglas de negocio
    ├── state.js           Estado global con event-bus
    ├── firebase.js        Acceso a Firestore
    ├── auth.js            Login admin y bloqueo por intentos
    ├── calendar.js        Render del calendario
    ├── booking.js         Flujo de reserva (barberos, slots, confirmar)
    ├── admin.js           Panel admin
    ├── ui.js              Toasts, confirms, sticky nav, modal privacidad
    └── utils.js           Helpers (fechas, validaciones, hashing, DOM)
```


## Cómo ejecutarlo en local

Como uso ES Modules, abrir el HTML con doble clic no funciona (el navegador
bloquea los `import` desde `file://`). Hay que servir la carpeta con un
servidor estático. Cualquiera de estos vale:

```
npx serve .
python -m http.server 8000
php -S localhost:8000
```

Luego abrir `http://localhost:8000` en el navegador.


## Configurar Firebase

1. Crear un proyecto en https://console.firebase.google.com
2. Activar Cloud Firestore.
3. Registrar una app web y copiar el objeto `firebaseConfig`.
4. Pegar esos valores en `js/config.js` (sustituyendo el bloque `firebaseConfig`).
5. Subir el contenido de `firestore.rules` desde la consola de Firebase
   (pestaña Rules) o con la CLI:

```
firebase deploy --only firestore:rules
```


## Cambiar la contraseña del admin

La contraseña por defecto es `admin123`. Para cambiarla, en la consola del
navegador con la app abierta:

```js
const buf = new TextEncoder().encode("MiNuevaClave");
crypto.subtle.digest("SHA-256", buf)
  .then(h => console.log(
    Array.from(new Uint8Array(h))
      .map(b => b.toString(16).padStart(2, "0")).join("")
  ));
```

Copiar el hash que sale por consola y pegarlo en
`js/config.js -> ADMIN.PASSWORD_HASH`.

Importante: el login del admin del front-end solo controla la UI. Cualquiera
puede abrir las DevTools y poner `isAdmin = true`, así que la protección de
verdad está en `firestore.rules` (las operaciones de borrado exigen que el
usuario esté autenticado en Firebase Auth).


## Personalizar la barbería

Casi todo lo editable está en `js/config.js`:

- `BUSINESS.DURACION_CORTE` — minutos por cita.
- `BUSINESS.DIAS_CIERRE` — días cerrados (0 = Domingo).
- `BUSINESS.TURNOS` — tramos horarios.
- `BUSINESS.MAX_MESES_ANTELACION` — cuánto en el futuro se puede reservar.
- `BUSINESS.HORAS_MIN_CANCELACION` — margen para cancelar online.
- `BUSINESS.WHATSAPP_CONTACTO` — número internacional sin `+`.
- `BARBEROS` — catálogo de barberos.
- `ADMIN.MAX_INTENTOS` y `ADMIN.BLOQUEO_MINUTOS` — política anti fuerza bruta.

El nombre del negocio, el logo, los colores y la dirección están en
`index.html` y en las variables de `css/base.css`.


## Seguridad

- XSS: todos los datos del usuario se insertan con `textContent` o pasan por
  `escapeHTML`. No se usa `innerHTML` con datos de la base de datos.
- Validación: `sanitizeName` solo acepta letras (con acentos y ñ) de 2 a
  50 caracteres. `sanitizePhone` exige entre 9 y 15 dígitos.
- Doble booking: se comprueba en cliente justo antes de escribir y se puede
  reforzar con un ID determinístico (ver más abajo).
- Spam: cool-down de 15 segundos por dispositivo.
- Fuerza bruta admin: 5 intentos seguidos fallidos bloquean el acceso 10 min.
- Reglas Firestore: validan tipos, longitudes y formato de fecha/hora, y
  exigen autenticación para borrar.
- CSP estricta en el `<head>` para limitar orígenes de scripts, fuentes,
  imágenes y conexiones.

### Unicidad atómica (recomendado)

La forma más sólida de evitar el doble booking es usar como ID del documento
`fecha_hora_idBarbero`. Si dos clientes intentan reservar a la vez, el
segundo recibe `already-exists` directamente desde Firestore.

Para activarlo, en `js/firebase.js`:

```js
import { setDoc, doc, serverTimestamp } from "...";

export async function crearReserva(payload) {
    const id  = `${payload.fecha}_${payload.hora}_${payload.id_barbero}`;
    const ref = doc(db, "reservas", id);
    await setDoc(ref, { ...payload, timestamp: serverTimestamp() });
    return id;
}
```

Y en `firestore.rules`, dentro del `allow create`, añadir:

```
&& request.resource.id ==
   request.resource.data.fecha + '_' +
   request.resource.data.hora  + '_' +
   string(request.resource.data.id_barbero)
```


## Manejo de fechas

Las citas se guardan como dos strings: `fecha` (YYYY-MM-DD) y `hora` (HH:MM).
Se interpretan siempre en la zona horaria local del dispositivo (que coincide
con la del local físico de la barbería).

Las funciones `parseLocalDate`, `parseLocalDateTime` y `toLocalISODate` de
`js/utils.js` evitan el bug clásico de `new Date("YYYY-MM-DD")`, que asume
UTC y desplaza el día en zonas con offset negativo.


## Persistencia

- Firestore es la fuente de verdad de las reservas.
- LocalStorage guarda la cita activa del cliente para que la vea al volver
  a entrar. Al cargar, se valida contra Firestore que la cita siga existiendo;
  si el admin la borró, se limpia automáticamente.
- LocalStorage también guarda el cool-down anti-spam y el bloqueo del admin.

Las claves están centralizadas en `STORAGE_KEYS` (`config.js`) para no
escribirlas a mano por todo el código.


## Probarlo

1. Levantar el servidor estático.
2. Abrir `http://localhost:8000` en dos pestañas.
3. Reservar una cita en la pestaña A; el slot se marca como ocupado en la
   pestaña B sin recargar.
4. Click en el candado de la nav, contraseña `admin123`. Click en un día
   con citas; aparecen los detalles y el botón de borrar.
