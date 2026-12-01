export type Service = {
  id: string;
  name: string;
  price: number;
  category: string;
};

export type Barber = {
  id: string;
  name: string;
  role: string;
  bio: string;
};

export type Testimonial = {
  id: string;
  name: string;
  service: string;
  text: string;
  rating: number;
};

export const SERVICES: Service[] = [
  // Corte de Pelo
  { id: '1', name: 'Corte a Medida', price: 21, category: 'Corte de Pelo' },
  { id: '2', name: 'Corte Clásico', price: 18, category: 'Corte de Pelo' },
  { id: '3', name: 'Retoque de Corte', price: 15, category: 'Corte de Pelo' },
  { id: '4', name: 'Corte Kids (0-10 años)', price: 15, category: 'Corte de Pelo' },
  { id: '5', name: 'Corte Senior', price: 15, category: 'Corte de Pelo' },
  // Barba
  { id: '6', name: 'Afeitado Tradicional con Navaja', price: 16, category: 'Barba' },
  { id: '7', name: 'Ritual de Barba', price: 15, category: 'Barba' },
  // Servicios Combinados
  { id: '8', name: 'Urban Barber Experience', price: 30, category: 'Servicios Combinados' },
  { id: '9', name: 'Corte y Arreglo Express', price: 27, category: 'Servicios Combinados' },
  { id: '10', name: 'Afeitado Capilar y Barba', price: 25, category: 'Servicios Combinados' },
  { id: '11', name: 'Diseño de Cejas', price: 5, category: 'Servicios Combinados' },
  { id: '12', name: 'Cera (Nariz y Orejas)', price: 1, category: 'Servicios Combinados' },
  // Color y Tratamiento
  { id: '13', name: 'Corte, Color y Decoloración', price: 80, category: 'Color y Tratamiento' },
  { id: '14', name: 'Corte y Permanente', price: 70, category: 'Color y Tratamiento' },
];

export const SERVICE_CATEGORIES = ['Corte de Pelo', 'Barba', 'Servicios Combinados', 'Color y Tratamiento'];

export const BARBERS: Barber[] = [
  {
    id: 'marcos',
    name: 'Marcos',
    role: 'Especialista en Fade y Tendencias',
    bio: 'Con más de 10 años en el oficio, Marcos es el crack de los degradados limpios y los estilos urbanos. Siempre al día con las últimas tendencias, te dejará un look fresco y con mucha actitud.',
  },
  {
    id: 'hugo',
    name: 'Hugo',
    role: 'Experto en Clásicos y Afeitado',
    bio: 'Hugo combina la técnica de la barbería clásica con un toque moderno. Le apasiona el detalle y su objetivo es que salgas con el mejor afeitado (y una sonrisa).',
  },
];

export const TESTIMONIALS: Testimonial[] = [
  {
    id: '1',
    name: 'Óscar V.',
    service: 'Corte por Hugo',
    text: 'Gran experiencia como siempre, por eso es mi barbería preferida. Muchas gracias',
    rating: 5,
  },
  {
    id: '2',
    name: 'Iván R.',
    service: 'Corte por Marcos',
    text: 'Corte de pelo increíble! Fui a probar un nuevo corte de pelo y lo hicieron exactamente como quería. Trato excelente y un muy buen ambiente.',
    rating: 5,
  },
  {
    id: '3',
    name: 'Laura M.',
    service: 'Corte por Hugo',
    text: 'Excelente, profesional y dedicado. Está pendiente al detalle en cada corte.',
    rating: 5,
  },
];

import { API_BASE } from '@/services/apiConfig';

// Si hay WordPress configurado, el blog se lee de su API; si no, se muestran posts de ejemplo.
export const BLOG_API_URL = API_BASE
  ? `${API_BASE}/wp/v2/posts?per_page=10&_fields=id,title,excerpt,date,link`
  : '';
export const INSTAGRAM_URL = 'https://www.instagram.com/';
