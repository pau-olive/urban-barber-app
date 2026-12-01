import React from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import Colors from '@/constants/Colors';

const IMG = {
  heroBg:  'https://images.unsplash.com/photo-1534297635766-a262cdcb8ee4?w=1200&q=70&auto=format&fit=crop',
  local:   'https://images.unsplash.com/photo-1592647420148-bfcc177e2117?w=1200&q=70&auto=format&fit=crop',
  shop1:   'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=1200&q=70&auto=format&fit=crop',
  shop2:   'https://images.unsplash.com/photo-1493256338651-d82f7acb2b38?w=1200&q=70&auto=format&fit=crop',
  shop3:   'https://images.unsplash.com/photo-1517832606299-7ae9b720a186?w=1200&q=70&auto=format&fit=crop',
  shop4:   'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=1200&q=70&auto=format&fit=crop',
  shop5:   'https://images.unsplash.com/photo-1634449571010-02389ed0f9b0?w=1200&q=70&auto=format&fit=crop',
  barber1a:  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
  barber1b:  'https://images.unsplash.com/photo-1622287162716-f311baa1a2b8?w=800&q=70&auto=format&fit=crop',
  barber2a:'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
  barber2b:'https://images.unsplash.com/photo-1596728325488-58c87691e9af?w=800&q=70&auto=format&fit=crop',
  contactoBg: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=1200&q=70&auto=format&fit=crop',
};

const HORARIO = [
  { dia: 'LUNES',      hora: '10:00 - 20:00' },
  { dia: 'MARTES',     hora: '10:00 - 20:00' },
  { dia: 'MIÉRCOLES',  hora: '10:00 - 20:00' },
  { dia: 'JUEVES',     hora: '10:00 - 20:00' },
  { dia: 'VIERNES',    hora: '10:00 - 20:00' },
  { dia: 'SÁBADO',     hora: '10:00 - 18:00' },
  { dia: 'DOMINGO',    hora: 'Cerrado' },
];

const BARBERS = [
  {
    name: 'Marcos',
    role: 'Especialista en Fade y Tendencias',
    bio: 'Con más de 10 años en el oficio, Marcos es el crack de los degradados limpios y los estilos urbanos. Siempre al día con las últimas tendencias, te dejará un look fresco y con mucha actitud.',
    img1: IMG.barber1a,
    img2: IMG.barber1b,
  },
  {
    name: 'Hugo',
    role: 'El experto en clásicos y afeitado',
    bio: 'Hugo combina la técnica de la barbería clásica con un toque moderno. Le apasiona el detalle y su objetivo es que salgas con el mejor afeitado y una sonrisa.',
    img1: IMG.barber2a,
    img2: IMG.barber2b,
  },
];

export default function BarberiaScreen() {
  const router = useRouter();

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

      {/* ── HERO: Tradición, Estilo y Maestría ── */}
      <View style={s.hero}>
        <Image source={{ uri: IMG.heroBg }} style={s.heroBg} resizeMode="cover" />
        <View style={s.heroOverlay} />
        <View style={s.heroContent}>
          <Text style={s.heroLabel}>Nuestra barbería</Text>
          <Text style={s.heroTitle}>Tradición, Estilo{'\n'}y Maestría</Text>
          <Text style={s.heroSub}>Descubre la historia y la pasión detrás de Urban Barber, tu santuario del cuidado masculino en Barcelona.</Text>
        </View>
      </View>

      {/* ── HISTORIA ── */}
      <View style={s.section}>
        <Text style={s.label}>Nuestra Historia y Filosofía</Text>
        <Text style={s.sectionTitle}>Raíces en la Tradición,{'\n'}Visión de Futuro</Text>
        <Text style={s.bodyText}>
          Todo empezó con una silla vieja, unas tijeras y muchas ganas de cambiar la rutina.
        </Text>
        <Text style={s.bodyText}>
          En el corazón de Gràcia (Barcelona) abrimos Urban Barber, una barbería diferente: sin prisas, sin poses, solo buen rollo, técnica y estilo. Queríamos crear un espacio donde cada cliente se sintiera parte de algo auténtico.
        </Text>
        <Text style={s.bodyText}>
          Urban Barber nació con una idea clara: recuperar el espíritu de la barbería de barrio, pero con una estética actual y un ambiente moderno. Aquí no se trata solo de un corte, sino de una experiencia.
        </Text>
        <Text style={s.bodyText}>
          Creemos en la artesanía y el detalle. Cada corte, afeitado o arreglo de barba es una obra personalizada. Nuestro compromiso es ofrecerte un servicio de alta calidad, con productos profesionales y el tiempo que mereces.
        </Text>
        <Text style={[s.bodyText, { fontWeight: '700', color: Colors.brownDark }]}>
          Aquí, cada cliente forma parte de nuestra familia.
        </Text>

        {/* Foto del local */}
        <Image source={{ uri: IMG.local }} style={s.localImg} resizeMode="cover" />
      </View>

      {/* ── GALERÍA DEL LOCAL ── */}
      <View style={s.gallerySection}>
        <Text style={s.label}>Nuestro Espacio</Text>
        <View style={s.galleryGrid}>
          {[IMG.shop1, IMG.shop2, IMG.shop3, IMG.shop4, IMG.shop5].map((uri, i) => (
            <Image key={i} source={{ uri }} style={[s.galleryImg, i === 0 && s.galleryImgWide]} resizeMode="cover" />
          ))}
        </View>
      </View>

      {/* ── BARBEROS (fondo teal) ── */}
      <View style={s.barberosSection}>
        <Text style={s.label}>Nuestros Barberos</Text>
        <Text style={s.barberosSectionTitle}>Conoce a los Maestros{'\n'}de Urban Barber</Text>
        <Text style={s.bodyText}>
          Nuestro equipo de barberos en Barcelona es el alma de Urban Barber. Apasionados por el oficio y por el estilo, mezclamos técnica, creatividad y actitud para que cada cliente viva una experiencia única.
        </Text>
        <Text style={[s.bodyText, { fontWeight: '700', color: Colors.brownDark, marginBottom: 24 }]}>
          Creemos en el detalle, en el trato cercano y en hacerte sentir como en casa.
        </Text>
        {BARBERS.map(b => (
          <View key={b.name} style={s.barberoCard}>
            <View style={s.barberoImgRow}>
              <Image source={{ uri: b.img1 }} style={s.barberoImg} resizeMode="cover" />
              <Image source={{ uri: b.img2 }} style={s.barberoImg} resizeMode="cover" />
            </View>
            <View style={s.barberoBody}>
              <Text style={s.barberoName}>{b.name}</Text>
              <Text style={s.barberoRole}>{b.role}</Text>
              <Text style={s.barberoBio}>{b.bio}</Text>
              <TouchableOpacity style={s.ctaBtn} onPress={() => router.push('/(tabs)/reservar')} activeOpacity={0.85}>
                <Text style={s.ctaBtnText}>Reservar con {b.name}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>

      {/* ── CONTACTO ── */}
      <View style={s.contactoHero}>
        <Image source={{ uri: IMG.contactoBg }} style={s.contactoHeroBg} resizeMode="cover" />
        <View style={s.heroOverlay} />
        <View style={s.contactoHeroContent}>
          <Text style={s.contactoLabel}>Contacto</Text>
          <Text style={s.contactoTitle}>Estamos Listos{'\n'}para Recibirte</Text>
        </View>
      </View>

      <View style={s.contactoBody}>
        {/* Info de contacto */}
        <View style={s.contactoCard}>
          <Text style={s.contactoCardTitle}>Información de contacto</Text>
          <TouchableOpacity style={s.contactoRow} onPress={() => Linking.openURL('tel:+34930000000')}>
            <FontAwesome5 name="phone" size={16} color={Colors.brownDark} solid />
            <Text style={s.contactoInfo}>+34 930 000 000</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.contactoRow} onPress={() => Linking.openURL('mailto:hola@example.com')}>
            <FontAwesome5 name="envelope" size={16} color={Colors.brownDark} solid />
            <Text style={s.contactoInfo}>hola@example.com</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.contactoRow} onPress={() => Linking.openURL('https://maps.google.com/?q=Gracia,Barcelona')}>
            <FontAwesome5 name="map-marker-alt" size={16} color={Colors.brownDark} solid />
            <Text style={s.contactoInfo}>Calle de Ejemplo, 1, 08012, Barcelona</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.contactoRow} onPress={() => Linking.openURL('https://www.instagram.com/')}>
            <FontAwesome5 name="instagram" size={16} color={Colors.brownDark} solid />
            <Text style={s.contactoInfo}>@urbanbarber.demo</Text>
          </TouchableOpacity>
        </View>

        {/* Horario */}
        <View style={s.horarioCard}>
          <Text style={s.contactoCardTitle}>Nuestro horario</Text>
          {HORARIO.map(h => (
            <View key={h.dia} style={s.horarioRow}>
              <Text style={s.horarioDia}>{h.dia}</Text>
              <Text style={[s.horarioHora, h.hora === 'Cerrado' && s.horarioCerrado]}>{h.hora}</Text>
            </View>
          ))}
        </View>

        {/* CTA reserva */}
        <TouchableOpacity style={s.ctaBtnFull} onPress={() => router.push('/(tabs)/reservar')} activeOpacity={0.85}>
          <Text style={s.ctaBtnText}>Reservar ahora</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },
  content: { paddingBottom: 40 },

  hero: { height: 280, position: 'relative' },
  heroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  heroOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(89,67,47,0.58)' },
  heroContent: { flex: 1, justifyContent: 'flex-end', padding: 24 },
  heroLabel: { color: Colors.teal, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 8 },
  heroTitle: { color: '#FFF', fontSize: 32, fontWeight: '900', lineHeight: 40, marginBottom: 10 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 13, lineHeight: 20 },

  section: { paddingHorizontal: 20, paddingVertical: 32, borderBottomWidth: 1, borderBottomColor: Colors.border },
  label: { color: Colors.brownDark, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 10 },
  sectionTitle: { color: Colors.brownDark, fontSize: 26, fontWeight: '900', lineHeight: 33, marginBottom: 16 },
  bodyText: { color: Colors.brownMid, fontSize: 14, lineHeight: 23, marginBottom: 14 },
  localImg: { width: '100%', height: 220, borderRadius: 8, marginTop: 8 },

  gallerySection: { paddingHorizontal: 20, paddingVertical: 28, borderBottomWidth: 1, borderBottomColor: Colors.border },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  galleryImg: { width: '47%', height: 130, borderRadius: 6 },
  galleryImgWide: { width: '100%', height: 200, marginBottom: 2 },

  barberosSection: { backgroundColor: Colors.teal, paddingHorizontal: 20, paddingVertical: 32 },
  barberosSectionTitle: { color: Colors.brownDark, fontSize: 26, fontWeight: '900', lineHeight: 33, marginBottom: 12 },
  barberoCard: { backgroundColor: Colors.white, borderRadius: 10, overflow: 'hidden', marginBottom: 20, elevation: 2, shadowColor: Colors.shadow, shadowOffset:{width:0,height:2}, shadowOpacity:1, shadowRadius:8 },
  barberoImgRow: { flexDirection: 'row', height: 200 },
  barberoImg: { flex: 1 },
  barberoBody: { padding: 20 },
  barberoName: { color: Colors.brownDark, fontSize: 22, fontWeight: '900', marginBottom: 4 },
  barberoRole: { color: Colors.brownLight, fontSize: 13, marginBottom: 12 },
  barberoBio: { color: Colors.brownMid, fontSize: 13, lineHeight: 21, marginBottom: 16 },
  ctaBtn: { backgroundColor: Colors.teal, paddingVertical: 13, paddingHorizontal: 20, borderRadius: 6, alignSelf: 'flex-start' },
  ctaBtnFull: { backgroundColor: Colors.teal, paddingVertical: 16, borderRadius: 6, alignItems: 'center', marginHorizontal: 20, marginTop: 20 },
  ctaBtnText: { color: '#000', fontWeight: '700', fontSize: 15 },

  contactoHero: { height: 200, position: 'relative' },
  contactoHeroBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  contactoHeroContent: { flex: 1, justifyContent: 'flex-end', padding: 24 },
  contactoLabel: { color: Colors.teal, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 8 },
  contactoTitle: { color: '#FFF', fontSize: 28, fontWeight: '900', lineHeight: 36 },

  contactoBody: { paddingVertical: 24 },
  contactoCard: { marginHorizontal: 20, backgroundColor: Colors.white, borderRadius: 10, padding: 20, marginBottom: 16, elevation: 1, shadowColor: Colors.shadow, shadowOffset:{width:0,height:1}, shadowOpacity:1, shadowRadius:4 },
  contactoCardTitle: { color: Colors.brownDark, fontSize: 16, fontWeight: '900', marginBottom: 16, textTransform: 'uppercase', letterSpacing: 1 },
  contactoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  contactoInfo: { color: Colors.brownMid, fontSize: 14, flex: 1 },

  horarioCard: { marginHorizontal: 20, backgroundColor: Colors.white, borderRadius: 10, padding: 20, marginBottom: 4, elevation: 1, shadowColor: Colors.shadow, shadowOffset:{width:0,height:1}, shadowOpacity:1, shadowRadius:4 },
  horarioRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  horarioDia: { color: Colors.brownDark, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  horarioHora: { color: Colors.brownMid, fontSize: 13 },
  horarioCerrado: { color: Colors.amber, fontWeight: '700' },
});
