export type Appointment = {
  id: string;
  clientName: string;
  service: string;
  barber: 'Marcos' | 'Hugo';
  time: string;
  duration: number;
  price: number;
  status: 'pending' | 'confirmed' | 'done' | 'cancelled' | 'delayed';
  phone: string;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  email: string;
  lastVisit: string;
  totalVisits: number;
  favoriteService: string;
  totalSpent: number;
};

export const TODAY_APPOINTMENTS: Appointment[] = [
  { id: '1', clientName: 'Adrián Gil', service: 'Urban Barber Experience', barber: 'Marcos', time: '09:00', duration: 60, price: 30, status: 'done', phone: '930 000 011' },
  { id: '2', clientName: 'Nil Prats', service: 'Corte a Medida', barber: 'Hugo', time: '09:30', duration: 30, price: 21, status: 'done', phone: '930 000 012' },
  { id: '3', clientName: 'Bruno Casas', service: 'Afeitado con Navaja', barber: 'Marcos', time: '10:30', duration: 30, price: 16, status: 'confirmed', phone: '930 000 013' },
  { id: '4', clientName: 'Leo Lara', service: 'Corte y Arreglo Express', barber: 'Hugo', time: '11:00', duration: 45, price: 27, status: 'confirmed', phone: '930 000 014' },
  { id: '5', clientName: 'Óscar Vidal', service: 'Corte Clásico', barber: 'Marcos', time: '12:00', duration: 30, price: 18, status: 'pending', phone: '930 000 015' },
  { id: '6', clientName: 'Iván Romero', service: 'Urban Barber Experience', barber: 'Hugo', time: '12:30', duration: 60, price: 30, status: 'pending', phone: '930 000 016' },
  { id: '7', clientName: 'Pol Serra', service: 'Ritual de Barba', barber: 'Marcos', time: '16:00', duration: 30, price: 15, status: 'pending', phone: '930 000 017' },
  { id: '8', clientName: 'Raúl Ortega', service: 'Corte a Medida', barber: 'Hugo', time: '17:00', duration: 30, price: 21, status: 'pending', phone: '930 000 018' },
];

export const TODAY_STATS = {
  totalAppointments: 8,
  completed: 2,
  confirmed: 2,
  pending: 4,
  revenueEarned: 67,
  revenueTotal: 178,
  newClients: 1,
};

export const WEEK_STATS = {
  appointments: 42,
  revenue: 1240,
  newClients: 8,
  avgRating: 4.9,
};

export const CLIENTS: Client[] = [
  { id: '1', name: 'Óscar Vidal', phone: '930 000 015', email: 'oscar@example.com', lastVisit: '2026-05-09', totalVisits: 24, favoriteService: 'Corte Clásico', totalSpent: 432 },
  { id: '2', name: 'Iván Romero', phone: '930 000 016', email: 'ivan@example.com', lastVisit: '2026-04-30', totalVisits: 18, favoriteService: 'Urban Barber Experience', totalSpent: 540 },
  { id: '3', name: 'Leo Lara', phone: '930 000 014', email: 'leo@example.com', lastVisit: '2026-05-02', totalVisits: 15, favoriteService: 'Corte y Arreglo Express', totalSpent: 405 },
  { id: '4', name: 'Adrián Gil', phone: '930 000 011', email: 'adrian@example.com', lastVisit: '2026-05-09', totalVisits: 12, favoriteService: 'Urban Barber Experience', totalSpent: 360 },
  { id: '5', name: 'Nil Prats', phone: '930 000 012', email: 'nil@example.com', lastVisit: '2026-05-09', totalVisits: 8, favoriteService: 'Corte a Medida', totalSpent: 168 },
  { id: '6', name: 'Pol Serra', phone: '930 000 017', email: 'pol@example.com', lastVisit: '2026-04-15', totalVisits: 7, favoriteService: 'Ritual de Barba', totalSpent: 105 },
  { id: '7', name: 'Bruno Casas', phone: '930 000 013', email: 'bruno@example.com', lastVisit: '2026-04-28', totalVisits: 5, favoriteService: 'Afeitado con Navaja', totalSpent: 80 },
  { id: '8', name: 'Raúl Ortega', phone: '930 000 018', email: 'raul@example.com', lastVisit: '2026-05-05', totalVisits: 3, favoriteService: 'Corte a Medida', totalSpent: 63 },
];

export const WEEK_SCHEDULE: { day: string; date: string; appointments: number }[] = [
  { day: 'LUN', date: '5', appointments: 9 },
  { day: 'MAR', date: '6', appointments: 7 },
  { day: 'MIÉ', date: '7', appointments: 8 },
  { day: 'JUE', date: '8', appointments: 10 },
  { day: 'VIE', date: '9', appointments: 8 },
  { day: 'SÁB', date: '10', appointments: 6 },
  { day: 'DOM', date: '11', appointments: 0 },
];
