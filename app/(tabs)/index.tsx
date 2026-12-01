import React from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Image,
  Dimensions,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { TESTIMONIALS } from '@/constants/data';

const { width } = Dimensions.get('window');

const IMG = {
  heroBg:    'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&q=70&auto=format&fit=crop',
  g1: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=70&auto=format&fit=crop',
  g2: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=70&auto=format&fit=crop',
  g3: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=1200&q=70&auto=format&fit=crop',
  g4: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=1200&q=70&auto=format&fit=crop',
  g5: 'https://images.unsplash.com/photo-1567894340315-735d7c361db0?w=1200&q=70&auto=format&fit=crop',
  g6: 'https://images.unsplash.com/photo-1512690459411-b9245aed614b?w=1200&q=70&auto=format&fit=crop',
  srv1: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=70&auto=format&fit=crop',
  srv2: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=70&auto=format&fit=crop',
  srv3: 'https://images.unsplash.com/photo-1520338661084-680395057c93?w=1200&q=70&auto=format&fit=crop',
  marcos:   'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
  hugo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
  blog1: 'https://images.unsplash.com/photo-1520338661084-680395057c93?w=1200&q=70&auto=format&fit=crop',
  blog2: 'https://images.unsplash.com/photo-1532710093739-9470acff878f?w=1200&q=70&auto=format&fit=crop',
  tclient1:   'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&q=70&auto=format&fit=crop',
  tclient2:   'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&q=70&auto=format&fit=crop',
  tclient3: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&q=70&auto=format&fit=crop',
};

const TIMG = [IMG.tclient1, IMG.tclient2, IMG.tclient3];

const SERVICES_FEATURED = [
  { name: 'URBAN BARBER EXPERIENCE', price: 30, img: IMG.srv1 },
  { name: 'CORTE Y ARREGLO EXPRESS', price: 27, img: IMG.srv2 },
  { name: 'CORTE CLÁSICO',           price: 18, img: IMG.srv3 },
];

export default function HomeScreen() {
  const router = useRouter();

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* ── HERO ── */}
      <View style={s.hero}>
        <Image source={{ uri: IMG.heroBg }} style={s.heroBgImg} resizeMode="cover" />
        <View style={s.heroOverlay} />
        <View style={s.heroContent}>
          <Text style={s.heroLogo}>URBAN{'\n'}BARBER</Text>
          <Text style={s.heroSub}>URBAN BARBERSHOP – BARCELONA</Text>
          <Text style={s.heroTitle}>La Barbería que buscas{'\n'}en Barcelona</Text>
          <Text style={s.heroTagline}>
            Tu barbería de confianza en el corazón de Gràcia:{'\n'}estilo urbano con acabado perfecto.
          </Text>
          <TouchableOpacity style={s.ctaTeal} onPress={() => router.push('/(tabs)/reservar')} activeOpacity={0.85}>
            <Text style={s.ctaTealText}>Reservar ahora</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── GALERÍA 6 FOTOS ── */}
      <View style={s.gallerySection}>
        <View style={s.galleryGrid}>
          {[IMG.g1, IMG.g2, IMG.g3, IMG.g4, IMG.g5, IMG.g6].map((uri, i) => (
            <Image key={i} source={{ uri }} style={s.galleryImg} resizeMode="cover" />
          ))}
        </View>
        <TouchableOpacity style={s.ctaTealFull} onPress={() => router.push('/(tabs)/reservar')} activeOpacity={0.85}>
          <Text style={s.ctaTealText}>Reservar ahora</Text>
        </TouchableOpacity>
      </View>

      {/* ── SERVICIOS ── */}
      <View style={s.section}>
        <Text style={s.label}>Nuestros servicios</Text>
        <Text style={s.sectionTitle}>Más que un Corte:{'\n'}un Ritual de Belleza Masculina</Text>
        <Text style={s.sectionDesc}>
          Desde el corte de pelo más clásico hasta el afeitado a navaja tradicional y el cuidado experto de tu barba. Descubre nuestra gama completa de servicios diseñados para ti.
        </Text>
        {SERVICES_FEATURED.map((srv, i) => (
          <View key={i} style={s.serviceCard}>
            <Image source={{ uri: srv.img }} style={s.serviceCardImg} resizeMode="cover" />
            <View style={s.serviceCardOverlay} />
            <View style={s.serviceCardContent}>
              <Text style={s.serviceCardName}>{srv.name}</Text>
              <View style={s.serviceCardBottom}>
                <Text style={s.serviceCardPrice}>{srv.price}€</Text>
                <TouchableOpacity style={s.ctaTealSm} onPress={() => router.push('/(tabs)/reservar')}>
                  <Text style={s.ctaTealSmText}>Pide cita</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* ── BARBEROS (fondo teal) ── */}
      <View style={s.barberosSection}>
        <Text style={s.label}>Nuestros Barberos</Text>
        <Text style={s.barberosSectionTitle}>Conoce a los Maestros{'\n'}de Urban Barber</Text>
        <Text style={s.sectionDesc}>
          Nuestro equipo de barberos es el alma de nuestro salón en Barcelona. Apasionados por la barbería, cada uno aporta su talento y experiencia para garantizarte un servicio de primera y un trato excepcional. Te sentirás como en casa.
        </Text>
        <View style={s.barberosRow}>
          <TouchableOpacity style={s.barberoCard} onPress={() => router.push('/(tabs)/barberia')} activeOpacity={0.9}>
            <Image source={{ uri: IMG.marcos }} style={s.barberoImg} resizeMode="cover" />
            <View style={s.barberoCardBody}>
              <Text style={s.barberoName}>Marcos</Text>
              <Text style={s.barberoRole}>Especialista en Fade y Tendencias</Text>
              <TouchableOpacity style={s.ctaTealSm} onPress={() => router.push('/(tabs)/reservar')}>
                <Text style={s.ctaTealSmText}>Reservar con Marcos</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.barberoCard} onPress={() => router.push('/(tabs)/barberia')} activeOpacity={0.9}>
            <Image source={{ uri: IMG.hugo }} style={s.barberoImg} resizeMode="cover" />
            <View style={s.barberoCardBody}>
              <Text style={s.barberoName}>Hugo</Text>
              <Text style={s.barberoRole}>El experto en clásicos y afeitado</Text>
              <TouchableOpacity style={s.ctaTealSm} onPress={() => router.push('/(tabs)/reservar')}>
                <Text style={s.ctaTealSmText}>Reservar con Hugo</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── BLOG ── */}
      <View style={s.section}>
        <Text style={s.label}>Nuestro blog</Text>
        <Text style={s.sectionTitle}>Últimas Noticias y Consejos{'\n'}de Nuestros Barberos</Text>
        <Text style={s.sectionDesc}>
          No te pierdas nuestros artículos más recientes sobre las últimas tendencias en cortes, el cuidado de tu barba y cabello, y los secretos de nuestros barberos para mantener un look impecable.
        </Text>
        <TouchableOpacity
          style={s.blogCard}
          onPress={() => Linking.openURL('https://example.com/')}
          activeOpacity={0.85}
        >
          <Image source={{ uri: IMG.blog1 }} style={s.blogCardImg} resizeMode="cover" />
          <View style={s.blogCardBody}>
            <Text style={s.blogCardTitle}>Tendencias para una barba sana y saludable</Text>
            <Text style={s.blogCardExcerpt}>Descubre las últimas tendencias y mejores prácticas para mantener tu barba perfectamente cuidada…</Text>
            <Text style={s.blogCardLink}>Leer más →</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.blogCard}
          onPress={() => Linking.openURL('https://example.com/')}
          activeOpacity={0.85}
        >
          <Image source={{ uri: IMG.blog2 }} style={s.blogCardImg} resizeMode="cover" />
          <View style={s.blogCardBody}>
            <Text style={s.blogCardTitle}>5 maneras para cuidar tu barba en verano</Text>
            <Text style={s.blogCardExcerpt}>En verano queremos tener una barba bien cuidada, aquí tienes 5 maneras fáciles y rápidas…</Text>
            <Text style={s.blogCardLink}>Leer más →</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* ── TESTIMONIOS ── */}
      <View style={s.section}>
        <Text style={s.label}>Testimonios</Text>
        <Text style={s.sectionTitle}>Nuestras Reseñas{'\n'}Hablan por Sí Solas</Text>
        <Text style={s.sectionDesc}>
          La mejor prueba de nuestro trabajo son las experiencias de quienes ya confían en nosotros. Lee lo que dicen nuestros clientes y anímate a vivir la experiencia Urban Barber en Barcelona.
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.testimonialsRow}>
          {TESTIMONIALS.map((t, i) => (
            <View key={t.id} style={s.testimonialCard}>
              <Text style={s.testimonialStars}>{'★'.repeat(t.rating)}</Text>
              <Text style={s.testimonialText}>"{t.text}"</Text>
              <View style={s.testimonialFooter}>
                <Image source={{ uri: TIMG[i] }} style={s.testimonialAvatar} resizeMode="cover" />
                <View>
                  <Text style={s.testimonialName}>{t.name}</Text>
                  <Text style={s.testimonialService}>{t.service}</Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* ── FOOTER ── */}
      <View style={s.footer}>
        <Text style={s.footerLogo}>URBAN BARBER</Text>
        <View style={s.footerLinks}>
          {['Términos y Condiciones','Política de Privacidad','Política de Cookies','Aviso legal'].map(l => (
            <TouchableOpacity key={l} onPress={() => Linking.openURL('https://example.com/')}>
              <Text style={s.footerLink}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={() => Linking.openURL('https://www.instagram.com/')}>
          <Text style={s.footerInsta}>@urbanbarber.demo</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },

  hero: { height: 500, position: 'relative' },
  heroBgImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  heroOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.52)' },
  heroContent: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 40 },
  heroLogo: { color: '#FFF', fontSize: 26, fontWeight: '900', letterSpacing: 6, textAlign: 'center', lineHeight: 28, marginBottom: 20 },
  heroSub: { color: Colors.teal, fontSize: 11, fontWeight: '700', letterSpacing: 2, marginBottom: 14, textTransform: 'uppercase' },
  heroTitle: { color: '#FFF', fontSize: 30, fontWeight: '900', textAlign: 'center', lineHeight: 38, marginBottom: 14, letterSpacing: 0.2 },
  heroTagline: { color: 'rgba(255,255,255,0.82)', fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  ctaTeal: { backgroundColor: Colors.teal, paddingHorizontal: 36, paddingVertical: 16, borderRadius: 6 },
  ctaTealText: { color: '#000', fontWeight: '700', fontSize: 16 },
  ctaTealFull: { backgroundColor: Colors.teal, paddingVertical: 16, borderRadius: 6, alignItems: 'center' },
  ctaTealSm: { backgroundColor: Colors.teal, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 6, alignSelf: 'flex-start', marginTop: 10 },
  ctaTealSmText: { color: '#000', fontWeight: '700', fontSize: 13 },

  gallerySection: { backgroundColor: Colors.cream, padding: 16 },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  galleryImg: { width: (width - 44) / 3, height: (width - 44) / 3, borderRadius: 4 },

  section: { backgroundColor: Colors.cream, paddingHorizontal: 20, paddingVertical: 32, borderTopWidth: 1, borderTopColor: Colors.border },
  label: { color: Colors.brownDark, fontSize: 11, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 },
  sectionTitle: { color: Colors.brownDark, fontSize: 26, fontWeight: '900', lineHeight: 33, marginBottom: 12 },
  sectionDesc: { color: Colors.brownMid, fontSize: 14, lineHeight: 22, marginBottom: 22 },

  serviceCard: { height: 200, borderRadius: 8, overflow: 'hidden', marginBottom: 14, position: 'relative' },
  serviceCardImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  serviceCardOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(89,67,47,0.55)' },
  serviceCardContent: { flex: 1, justifyContent: 'flex-end', padding: 18 },
  serviceCardName: { color: '#FFF', fontSize: 18, fontWeight: '900', marginBottom: 10, letterSpacing: 0.5 },
  serviceCardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  serviceCardPrice: { color: Colors.teal, fontSize: 26, fontWeight: '900' },

  barberosSection: { backgroundColor: Colors.teal, paddingHorizontal: 20, paddingVertical: 32 },
  barberosSectionTitle: { color: Colors.brownDark, fontSize: 26, fontWeight: '900', lineHeight: 33, marginBottom: 12 },
  barberosRow: { flexDirection: 'row', gap: 12 },
  barberoCard: { flex: 1, backgroundColor: Colors.white, borderRadius: 8, overflow: 'hidden', elevation: 2, shadowColor: Colors.shadow, shadowOffset: {width:0,height:2}, shadowOpacity:1, shadowRadius:6 },
  barberoImg: { width: '100%', height: 200 },
  barberoCardBody: { padding: 14 },
  barberoName: { color: Colors.brownDark, fontSize: 18, fontWeight: '900', marginBottom: 4 },
  barberoRole: { color: Colors.brownMid, fontSize: 11, lineHeight: 16 },

  blogCard: { backgroundColor: Colors.white, borderRadius: 8, overflow: 'hidden', marginBottom: 14, elevation: 1, shadowColor: Colors.shadow, shadowOffset:{width:0,height:1}, shadowOpacity:1, shadowRadius:4 },
  blogCardImg: { width: '100%', height: 160 },
  blogCardBody: { padding: 16 },
  blogCardTitle: { color: Colors.brownDark, fontSize: 16, fontWeight: '800', marginBottom: 8, lineHeight: 22 },
  blogCardExcerpt: { color: Colors.brownMid, fontSize: 13, lineHeight: 20, marginBottom: 10 },
  blogCardLink: { color: Colors.brownDark, fontWeight: '700', fontSize: 13 },

  testimonialsRow: { paddingTop: 8, paddingRight: 8, gap: 12 },
  testimonialCard: { backgroundColor: Colors.white, borderRadius: 8, padding: 20, width: width * 0.78, elevation: 1, shadowColor: Colors.shadow, shadowOffset:{width:0,height:1}, shadowOpacity:1, shadowRadius:4 },
  testimonialStars: { color: Colors.amber, fontSize: 14, marginBottom: 10, letterSpacing: 2 },
  testimonialText: { color: Colors.brownMid, fontSize: 13, lineHeight: 20, marginBottom: 14, fontStyle: 'italic' },
  testimonialFooter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  testimonialAvatar: { width: 44, height: 44, borderRadius: 22 },
  testimonialName: { color: Colors.brownDark, fontWeight: '700', fontSize: 14 },
  testimonialService: { color: Colors.brownLight, fontSize: 12, marginTop: 2 },

  footer: { backgroundColor: Colors.brownDark, padding: 28, alignItems: 'center', gap: 16 },
  footerLogo: { color: Colors.cream, fontSize: 18, fontWeight: '900', letterSpacing: 4 },
  footerLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  footerLink: { color: 'rgba(233,225,206,0.7)', fontSize: 11 },
  footerInsta: { color: Colors.teal, fontSize: 13, fontWeight: '700' },
});
