<p align="center"><img src="docs/cover.png" alt="Urban Barber" width="100%"></p>

# Urban Barber

App móvil para una barbería de barrio en Barcelona: los clientes reservan cita en pocos toques y los barberos llevan la agenda, los clientes y las estadísticas desde un panel profesional dentro de la misma app.

![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)
![Expo](https://img.shields.io/badge/Expo-SDK%2054-000020)
![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB)
![Estado](https://img.shields.io/badge/estado-funcional-brightgreen)

Demo web (modo demo, datos inventados): https://pau-olive.github.io/urban-barber-app/

## Qué hace

- **Reserva guiada en 4 pasos**: servicio (por categorías, con precio y duración), barbero, día y hora en un calendario con huecos libres, y confirmación con los datos del cliente.
- **Cuenta de cliente**: acceso con el correo; si ya era cliente de la tienda WooCommerce se reconoce y se rellenan sus datos. Pestaña "Mis citas" con el historial y el estado de cada cita.
- **Panel profesional** (solo correos de administración): agenda del día con ingresos, clientes con orden por gasto o frecuencia, calendario por barbero, estadísticas por semana/mes y gestión del blog. Desde una cita se puede confirmar, aplazar, cancelar o llamar al cliente, y bloquear cuentas problemáticas.
- **Notificaciones locales**: confirmación de reserva y recordatorios 24 h y 1 h antes; avisos al barbero cuando entra o se cancela una cita.
- **Contenido de la barbería**: inicio con galería y testimonios, ficha del local y de los barberos, servicios y blog (leído de la API de WordPress si está configurada).
- **Modo demo**: sin configurar nada funciona todo contra un backend en memoria con datos inventados.

## Capturas

Capturas reales de la versión web en modo demo. Nombres, teléfonos y citas son inventados; las fotos son de Unsplash.

| Acceso | Inicio | La barbería | Calendario de reserva |
|---|---|---|---|
| ![Acceso](docs/screenshots/01-acceso.png) | ![Inicio](docs/screenshots/02-inicio.png) | ![Barbería](docs/screenshots/03-barberia.png) | ![Calendario](docs/screenshots/04-reserva-calendario.png) |

| Confirmar reserva | Mis citas | Panel profesional | Blog |
|---|---|---|---|
| ![Confirmar](docs/screenshots/05-reserva-confirmar.png) | ![Mis citas](docs/screenshots/06-mis-citas.png) | ![Panel](docs/screenshots/07-panel-admin.png) | ![Blog](docs/screenshots/08-blog.png) |

## Arquitectura

```mermaid
flowchart LR
    subgraph APP["App Expo (Android, iOS y web)"]
        R["expo-router: pestañas Inicio, Barbería, Reservar, Blog, Panel"]
        S["services/: auth, api, notificaciones, bloqueos"]
        R --> S
    end
    S -->|"DEMO_MODE"| D["demoBackend.ts: clientes y pedidos en memoria"]
    S -->|"Basic Auth (Application Password)"| W["WordPress + WooCommerce REST v3"]
    S --> L[("AsyncStorage: sesión, datos de facturación, bloqueos")]
    S --> N["expo-notifications: recordatorios locales"]
```

- **`app/`**: pantallas con expo-router. `auth.tsx` es la puerta de entrada; `(tabs)/` contiene las pestañas. La pestaña "Panel" cambia según el rol: "Mis citas" para clientes y panel profesional para administradores.
- **`services/api.ts`**: cliente de la API de WooCommerce. Las reservas se guardan como pedidos con metadatos (barbero, fecha, hora, servicio), así la barbería no necesita otro backend.
- **`services/demoBackend.ts`**: imita las rutas de WooCommerce que usa la app (`customers`, `orders`, `users/me`) para que todo funcione sin tienda real.
- **`services/notifications.ts`** y **`notifStore.ts`**: notificaciones locales programadas y bandeja interna de avisos.
- **`constants/`**: catálogo de servicios, barberos, colores y datos de ejemplo.

## Tecnologías

- React Native 0.81 + Expo SDK 54 (nueva arquitectura)
- expo-router 6 (navegación por ficheros, rutas tipadas)
- TypeScript
- WordPress + WooCommerce REST API como backend opcional
- AsyncStorage, expo-notifications, expo-image-picker
- react-native-web para la versión web y la demo en GitHub Pages
- EAS Build para generar el APK/AAB de Android

## Puesta en marcha

Requisitos: Node.js 20 o superior y npm. Para el móvil, la app Expo Go o un emulador Android/iOS.

```bash
git clone https://github.com/pau-olive/urban-barber-app.git
cd urban-barber-app
npm install
npm run typecheck        # comprobación de tipos
npm run web              # abre la versión web en http://localhost:8081
# o bien
npm start                # QR para abrir en Expo Go / emulador
```

Sin configuración arranca en **modo demo**: cualquier correo sirve para entrar como cliente, y el botón "Acceso demo panel admin" de la pantalla de acceso abre el panel profesional.

### Conectar con una tienda WordPress real

```bash
cp .env.example .env
# rellena EXPO_PUBLIC_WP_API_BASE, EXPO_PUBLIC_WP_USER, EXPO_PUBLIC_WP_APP_PASSWORD
# y EXPO_PUBLIC_ADMIN_EMAILS
```

La contraseña es una "Application Password" de WordPress (Usuarios, Tu perfil). Ojo: las variables `EXPO_PUBLIC_*` acaban dentro del bundle, así que en producción conviene poner un backend intermedio en lugar de credenciales de administrador en la app (ver "Estado y siguientes pasos").

### Compilar

```bash
npm run build:web                                # web estática en dist/
npx eas build -p android --profile preview      # APK (requiere cuenta de Expo)
```

## Uso

1. Entra con un correo cualquiera (por ejemplo `cliente@example.com`).
2. Pestaña **Reservar**: elige servicio, barbero, día y hora, y confirma. La cita aparece en **Mis citas** y se programan los recordatorios.
3. Cierra sesión y pulsa **Acceso demo panel admin**: verás la agenda del día, clientes, calendario, estadísticas y blog. Pulsa una cita para confirmarla, aplazarla o cancelarla.

## Estructura del repositorio

```
app/
  _layout.tsx          raíz: fuentes, splash, parche de Alert en web
  auth.tsx             acceso y registro
  (tabs)/              index, barberia, barberos, servicios, reservar, blog, panel
components/            componentes de la plantilla de Expo (texto y tema)
constants/             colores, servicios, barberos y datos de ejemplo
services/              api, auth, demoBackend, notificaciones, bloqueos, webAlert
assets/                iconos, splash y fuente
docs/                  portada y capturas
.github/workflows/     compilación y despliegue de la demo web
app.config.js          permite publicar la web bajo una subruta
eas.json               perfiles de EAS Build (APK y AAB)
```

## Decisiones técnicas

- **WooCommerce como backend de reservas.** La barbería ya tenía WordPress con WooCommerce; guardar cada cita como un pedido con metadatos aprovecha clientes, historial y pagos existentes sin montar ni mantener otro servidor.
- **Modo demo como backend falso con las mismas rutas.** `demoBackend.ts` responde a las mismas URLs que WooCommerce, de modo que las pantallas no saben si están en demo: el mismo código se prueba sin credenciales y se publica como demo web.
- **Un solo binario para clientes y barberos.** El rol se decide por el correo de la sesión y la pestaña "Panel" cambia de contenido; se evita publicar y mantener dos apps.
- **Alert en web.** `Alert.alert` de React Native no hace nada en react-native-web; `services/webAlert.ts` lo sustituye por `window.confirm` para que los flujos de confirmar o cancelar funcionen igual en la demo.
- **Notificaciones locales en lugar de push.** Los recordatorios se programan en el propio dispositivo al reservar, sin servidor de notificaciones ni claves de FCM/APNs.

## Estado y siguientes pasos

Funcional en modo demo (web y Expo Go). La integración con WooCommerce está implementada pero en esta versión pública solo se ha probado el modo demo. Pendiente:

- Mover las credenciales de administración de WooCommerce a un backend intermedio (o a un plugin de WordPress con endpoints propios); ahora mismo, en modo real, viajan en el bundle.
- Comprobar disponibilidad real en el servidor al confirmar (ahora los huecos ocupados se calculan en la app).
- Varios datos del panel (estadísticas, agenda inicial) son de ejemplo y aún no se calculan a partir de los pedidos.
- Tests automáticos de los flujos de reserva.

## Licencia

MIT. Ver [LICENSE](LICENSE). Las fotos de la demo son de Unsplash y se cargan desde su CDN.

## Autor

Pau Olivé - https://pau-olive.github.io - https://github.com/pau-olive
