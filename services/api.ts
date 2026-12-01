import { ENDPOINTS, DEMO_MODE, basicAuthHeader } from './apiConfig';
import { demoRequest } from './demoBackend';

// ── Tipos ────────────────────────────────────────────────────

export type WPUser = {
  id: number;
  username: string;
  name: string;
  email: string;
  roles: string[];
};

export type WCCustomer = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  billing: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
  };
  meta_data: { key: string; value: string }[];
};

export type WCOrder = {
  id: number;
  status: string;
  date_created: string;
  total: string;
  line_items: {
    id: number;
    name: string;
    quantity: number;
    total: string;
    meta_data: { key: string; value: string; display_key: string; display_value: string }[];
  }[];
  meta_data: { key: string; value: string }[];
};

export type WCProduct = {
  id: number;
  name: string;
  price: string;
  regular_price: string;
  short_description: string;
  status: string;
  categories: { id: number; name: string; slug: string }[];
};

export type Barber = {
  id: string;
  name: string;
  role: string;
  img: string;
};

export type TimeSlot = {
  time: string;      // "10:00"
  available: boolean;
};

export type BookingPayload = {
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  serviceId: number;  // ID producto WooCommerce
  barberId: string;   // "marcos" | "hugo"
  date: string;       // "2026-05-12"
  time: string;       // "10:30"
  payInStore: boolean;
};

// ── Helpers ──────────────────────────────────────────────────

async function apiGet<T>(url: string, auth = false): Promise<T> {
  if (DEMO_MODE) return demoRequest<T>('GET', url);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) Object.assign(headers, basicAuthHeader());
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function apiPost<T>(url: string, body: object, auth = false): Promise<T> {
  if (DEMO_MODE) return demoRequest<T>('POST', url, body);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) Object.assign(headers, basicAuthHeader());
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ── Auth / Usuario ────────────────────────────────────────────

/** Verifica credenciales admin — usado solo en el Panel */
export async function verifyAdminCredentials(): Promise<WPUser> {
  return apiGet<WPUser>(ENDPOINTS.ME, true);
}

/**
 * Login de cliente vía WooCommerce:
 * busca por email en la lista de clientes.
 * Requiere Application Password con permisos de admin.
 */
export async function loginCustomer(email: string): Promise<WCCustomer | null> {
  const url = `${ENDPOINTS.WC_CUSTOMERS}?email=${encodeURIComponent(email)}&per_page=1`;
  const results = await apiGet<WCCustomer[]>(url, true);
  return results.length > 0 ? results[0] : null;
}

/**
 * Registrar nuevo cliente WooCommerce.
 */
export async function registerCustomer(data: {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  password: string;
}): Promise<WCCustomer> {
  return apiPost<WCCustomer>(ENDPOINTS.WC_CUSTOMERS, data, true);
}

/**
 * Detectar si un cliente ya existe en la BD por email O teléfono O nombre completo.
 * Si existe → es "cliente conocido" → habilitar pago en tienda.
 */
export async function detectExistingCustomer(params: {
  email: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
}): Promise<{ found: boolean; customer: WCCustomer | null }> {
  // 1. Buscar por email (más fiable)
  try {
    const byEmail = await apiGet<WCCustomer[]>(
      `${ENDPOINTS.WC_CUSTOMERS}?email=${encodeURIComponent(params.email)}&per_page=1`, true
    );
    if (byEmail.length > 0) return { found: true, customer: byEmail[0] };
  } catch {}

  // 2. Buscar por teléfono en billing
  if (params.phone) {
    try {
      const all = await apiGet<WCCustomer[]>(
        `${ENDPOINTS.WC_CUSTOMERS}?per_page=100`, true
      );
      const clean = params.phone.replace(/\s/g, '');
      const byPhone = all.find(c => c.billing?.phone?.replace(/\s/g, '') === clean);
      if (byPhone) return { found: true, customer: byPhone };
    } catch {}
  }

  // 3. Buscar por nombre completo
  if (params.firstName && params.lastName) {
    try {
      const byName = await apiGet<WCCustomer[]>(
        `${ENDPOINTS.WC_CUSTOMERS}?search=${encodeURIComponent(params.firstName + ' ' + params.lastName)}&per_page=5`, true
      );
      if (byName.length > 0) return { found: true, customer: byName[0] };
    } catch {}
  }

  return { found: false, customer: null };
}

// ── Servicios / Productos ─────────────────────────────────────

/** Servicios públicos desde Store API (sin auth) */
export async function getPublicServices(): Promise<WCProduct[]> {
  return apiGet<WCProduct[]>(`${ENDPOINTS.STORE_PRODUCTS}?per_page=20`);
}

/** Servicios completos con precio real desde WC REST API (con auth) */
export async function getServices(): Promise<WCProduct[]> {
  return apiGet<WCProduct[]>(`${ENDPOINTS.WC_PRODUCTS}?per_page=50&status=publish`, true);
}

// ── Barberos (datos estáticos — Amelia no tiene API pública) ──

export const BARBERS: Barber[] = [
  {
    id: 'marcos',
    name: 'Marcos',
    role: 'Especialista en Fade y Tendencias',
    img: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
  },
  {
    id: 'hugo',
    name: 'Hugo',
    role: 'El experto en clásicos y afeitado',
    img: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
  },
];

// ── Disponibilidad ────────────────────────────────────────────
// Amelia no expone API REST pública.
// Los slots se generan localmente con horario real de la barbería
// hasta tener acceso directo a la BD o un endpoint personalizado.

const HORARIO: Record<string, string[] | null> = {
  '0': null,          // Domingo cerrado
  '1': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30'],
  '2': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30'],
  '3': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30'],
  '4': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30'],
  '5': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','16:00','16:30','17:00','17:30','18:00','18:30','19:00','19:30'],
  '6': ['10:00','10:30','11:00','11:30','12:00','12:30','13:00','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30'], // Sábado hasta 18:00
};

/** Días disponibles del mes para un barbero dado */
export function getAvailableDatesForBarber(barberId: string, year: number, month: number): string[] {
  const dates: string[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d);
    if (date < today) continue;
    const dow = date.getDay().toString();
    if (HORARIO[dow] !== null) {
      dates.push(`${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
    }
  }
  return dates;
}

/** Horas disponibles para un barbero en una fecha */
export async function getTimeSlotsForDate(
  barberId: string,
  date: string
): Promise<TimeSlot[]> {
  const dow = new Date(date).getDay().toString();
  const slots = HORARIO[dow];
  if (!slots) return [];

  // Cuando tengamos acceso a la BD, aquí filtraremos los slots ya reservados
  // cruzando con los pedidos WooCommerce del día que tengan meta "barbero" = barberId
  // Por ahora todos los slots están disponibles
  return slots.map(time => ({ time, available: true }));
}

// ── Reservas ──────────────────────────────────────────────────

/**
 * Crea una reserva como pedido WooCommerce.
 * El producto "Cita" (id=310) es el producto de reserva de la web.
 * Los detalles (barbero, fecha, hora, servicio) van en meta_data.
 */
export async function createBooking(payload: BookingPayload): Promise<WCOrder> {
  const order = {
    customer_note: `Barbero: ${payload.barberId} | Servicio ID: ${payload.serviceId}`,
    payment_method: payload.payInStore ? 'cod' : 'online',
    payment_method_title: payload.payInStore ? 'Pago en tienda' : 'Tarjeta online',
    set_paid: false,
    billing: {
      first_name: payload.customerName.split(' ')[0],
      last_name:  payload.customerName.split(' ').slice(1).join(' '),
      email:      payload.customerEmail,
      phone:      payload.customerPhone,
    },
    line_items: [
      { product_id: 310, quantity: 1 }, // Producto "Cita" de la web
    ],
    meta_data: [
      { key: '_amelia_barber',  value: payload.barberId },
      { key: '_amelia_date',    value: payload.date },
      { key: '_amelia_time',    value: payload.time },
      { key: '_amelia_service', value: String(payload.serviceId) },
    ],
  };
  return apiPost<WCOrder>(ENDPOINTS.WC_ORDERS, order, true);
}

/** Historial de citas de un cliente */
export async function getCustomerOrders(customerId: number): Promise<WCOrder[]> {
  return apiGet<WCOrder[]>(
    `${ENDPOINTS.WC_ORDERS}?customer=${customerId}&per_page=20&orderby=date&order=desc`, true
  );
}
