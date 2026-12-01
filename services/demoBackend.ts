// ─────────────────────────────────────────────────────────────
//  Backend de demostración en memoria.
//  Imita las rutas de WooCommerce que usa la app (clientes y pedidos)
//  para poder probarla sin una tienda WordPress real.
//  Todos los datos son inventados.
// ─────────────────────────────────────────────────────────────

type DemoCustomer = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  billing: { first_name: string; last_name: string; email: string; phone: string };
  meta_data: { key: string; value: string }[];
};

type DemoOrder = {
  id: number;
  customer_id: number;
  status: string;
  date_created: string;
  total: string;
  line_items: any[];
  meta_data: { key: string; value: string }[];
  billing?: any;
};

function makeCustomer(id: number, email: string, first: string, last: string, phone: string): DemoCustomer {
  return {
    id, email, first_name: first, last_name: last, phone,
    billing: { first_name: first, last_name: last, email, phone },
    meta_data: [],
  };
}

const customers: DemoCustomer[] = [
  makeCustomer(1, 'admin@example.com', 'Admin', 'Demo', '+34 930 000 001'),
  makeCustomer(2, 'cliente@example.com', 'Óscar', 'Vidal', '+34 930 000 002'),
  makeCustomer(3, 'ivan@example.com', 'Iván', 'Romero', '+34 930 000 003'),
];

const orders: DemoOrder[] = [];
let nextCustomerId = 100;
let nextOrderId = 5000;

const delay = (ms = 250) => new Promise(r => setTimeout(r, ms));

function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export async function demoRequest<T>(method: 'GET' | 'POST', url: string, body?: any): Promise<T> {
  await delay();
  const u = new URL(url, 'https://demo.local');
  const path = u.pathname;
  const q = u.searchParams;

  // Clientes
  if (path.endsWith('/wc/v3/customers')) {
    if (method === 'POST') {
      const c = makeCustomer(nextCustomerId++, body.email, body.first_name || '', body.last_name || '', body.phone || '');
      customers.push(c);
      return c as T;
    }
    const email = q.get('email');
    if (email) {
      let found = customers.find(c => c.email.toLowerCase() === email.toLowerCase());
      // En demo cualquier email inicia sesión: se crea un cliente al vuelo.
      if (!found) {
        const local = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
        const [first, ...rest] = local.split(' ');
        found = makeCustomer(nextCustomerId++, email, capitalize(first || 'Cliente'), capitalize(rest.join(' ')), '');
        customers.push(found);
      }
      return [found] as T;
    }
    const search = q.get('search');
    if (search) {
      const s = search.toLowerCase();
      return customers.filter(c => `${c.first_name} ${c.last_name}`.toLowerCase().includes(s)) as T;
    }
    return customers as T;
  }

  // Pedidos (reservas)
  if (path.endsWith('/wc/v3/orders')) {
    if (method === 'POST') {
      const email = body?.billing?.email;
      const customer = customers.find(c => c.email === email);
      const o: DemoOrder = {
        id: nextOrderId++,
        customer_id: customer?.id ?? 0,
        status: 'processing',
        date_created: new Date().toISOString(),
        total: '0.00',
        line_items: body?.line_items ?? [],
        meta_data: body?.meta_data ?? [],
        billing: body?.billing,
      };
      orders.unshift(o);
      return o as T;
    }
    const customerId = Number(q.get('customer'));
    return orders.filter(o => !customerId || o.customer_id === customerId) as T;
  }

  if (path.endsWith('/wp/v2/users/me')) {
    return { id: 1, username: 'admin', name: 'Admin Demo', email: 'admin@example.com', roles: ['administrator'] } as T;
  }

  // Productos y blog: la app usa sus datos locales en modo demo
  return [] as T;
}
