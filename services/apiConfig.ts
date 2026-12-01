// ─────────────────────────────────────────────────────────────
//  CREDENCIALES (opcionales: sin ellas la app funciona en modo demo)
//  Cómo obtenerlas:
//  1. Entra en WordPress Admin → Usuarios → Tu perfil
//  2. Baja hasta "Application Passwords"
//  3. Escribe un nombre (ej: "Urban Barber App") y pulsa "Añadir"
//  4. Copia la contraseña generada (solo se muestra una vez)
//  5. Ponlos en .env (EXPO_PUBLIC_WP_USER y EXPO_PUBLIC_WP_APP_PASSWORD)
// ─────────────────────────────────────────────────────────────

// Configuración por variables de entorno (ver .env.example).
// Si no se define EXPO_PUBLIC_WP_API_BASE la app arranca en MODO DEMO:
// login, registro y reservas funcionan contra datos de ejemplo en memoria.
export const API_BASE   = (process.env.EXPO_PUBLIC_WP_API_BASE || '').replace(/\/$/, '');
export const WP_USER    = process.env.EXPO_PUBLIC_WP_USER || '';
export const WP_APP_PW  = process.env.EXPO_PUBLIC_WP_APP_PASSWORD || '';

export const DEMO_MODE = !API_BASE || !WP_USER || !WP_APP_PW;

// Emails que tienen acceso al panel de administración (separados por comas)
export const ADMIN_EMAILS = (process.env.EXPO_PUBLIC_ADMIN_EMAILS || 'admin@example.com')
  .split(',')
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

// Basic Auth header listo para usar en fetch()
export const basicAuthHeader = () => {
  const credentials = btoa(`${WP_USER}:${WP_APP_PW}`);
  return { Authorization: `Basic ${credentials}` };
};

// URLs clave
export const ENDPOINTS = {
  // WordPress
  ME:          `${API_BASE}/wp/v2/users/me`,
  USERS:       `${API_BASE}/wp/v2/users`,

  // WooCommerce REST API v3 (requiere credenciales admin)
  WC_CUSTOMERS:  `${API_BASE}/wc/v3/customers`,
  WC_ORDERS:     `${API_BASE}/wc/v3/orders`,
  WC_PRODUCTS:   `${API_BASE}/wc/v3/products`,

  // WooCommerce Store API (pública para productos)
  STORE_PRODUCTS: `${API_BASE}/wc/store/v1/products`,
  STORE_CART:     `${API_BASE}/wc/store/v1/cart`,
  STORE_CHECKOUT: `${API_BASE}/wc/store/v1/checkout`,

  // Blog (público)
  POSTS: `${API_BASE}/wp/v2/posts`,
};
