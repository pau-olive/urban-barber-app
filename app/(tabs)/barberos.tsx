import React, { useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import Colors from '@/constants/Colors';

const BARBERS_DATA = [
  {
    id: 'marcos',
    name: 'Marcos',
    role: 'Especialista en Fade y Tendencias',
    bio: 'Con más de 10 años en el oficio, Marcos es el crack de los degradados limpios y los estilos urbanos. Siempre al día con las últimas tendencias, te dejará un look fresco y con mucha actitud.',
    img1: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
    img2: 'https://images.unsplash.com/photo-1622287162716-f311baa1a2b8?w=800&q=70&auto=format&fit=crop',
    skills: ['Fade', 'Skin Fade', 'Tendencias', 'Diseño'],
  },
  {
    id: 'hugo',
    name: 'Hugo',
    role: 'Experto en Clásicos y Afeitado',
    bio: 'Hugo combina la técnica de la barbería clásica con un toque moderno. Le apasiona el detalle y su objetivo es que salgas con el mejor afeitado y una sonrisa.',
    img1: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
    img2: 'https://images.unsplash.com/photo-1596728325488-58c87691e9af?w=800&q=70&auto=format&fit=crop',
    skills: ['Clásico', 'Navaja', 'Barba', 'Tratamientos'],
  },
];

export default function BarberosScreen() {
  const router = useRouter();
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

      {/* Header con foto de fondo */}
      <View style={s.header}>
        <Image
          source={{ uri: 'https://images.unsplash.com/photo-1512690459411-b9245aed614b?w=1200&q=70&auto=format&fit=crop' }}
          style={s.headerBg}
          resizeMode="cover"
        />
        <View style={s.headerOverlay} />
        <View style={s.headerContent}>
          <Text style={s.headerLabel}>Nuestros Barberos</Text>
          <Text style={s.headerTitle}>Los Maestros{'\n'}de Urban Barber</Text>
        </View>
      </View>

      {/* Intro text */}
      <View style={s.introBlock}>
        <Text style={s.introText}>
          Nuestro equipo es el alma de nuestra barbería en Gràcia, Barcelona.
          Apasionados por el oficio, cada uno aporta su talento para garantizarte el mejor resultado.
        </Text>
      </View>

      {/* Cards barberos */}
      {BARBERS_DATA.map(barber => (
        <View key={barber.id} style={s.card}>
          {/* Foto principal */}
          <View style={s.cardImgRow}>
            <Image source={{ uri: barber.img1 }} style={s.cardImg} resizeMode="cover" />
            <Image source={{ uri: barber.img2 }} style={s.cardImg} resizeMode="cover" />
          </View>

          {/* Info */}
          <View style={s.cardBody}>
            <Text style={s.cardName}>{barber.name}</Text>
            <Text style={s.cardRole}>{barber.role}</Text>

            {/* Skills */}
            <View style={s.skillsRow}>
              {barber.skills.map(sk => (
                <View key={sk} style={s.skillChip}>
                  <Text style={s.skillText}>{sk}</Text>
                </View>
              ))}
            </View>

            {/* Bio expandible */}
            <TouchableOpacity
              style={s.bioToggle}
              onPress={() => setExpanded(expanded === barber.id ? null : barber.id)}
              activeOpacity={0.7}
            >
              <Text style={s.bioToggleText}>
                {expanded === barber.id ? 'Ver menos' : 'Conocer más'}
              </Text>
              <FontAwesome5
                name={expanded === barber.id ? 'chevron-up' : 'chevron-down'}
                size={11}
                color={Colors.brownDark}
              />
            </TouchableOpacity>

            {expanded === barber.id && (
              <Text style={s.bioText}>{barber.bio}</Text>
            )}

            {/* CTA */}
            <TouchableOpacity
              style={s.ctaBtn}
              onPress={() => router.push('/(tabs)/reservar')}
              activeOpacity={0.85}
            >
              <Text style={s.ctaBtnText}>PIDE CITA CON {barber.name.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {/* Info tira */}
      <View style={s.infoTira}>
        <View style={s.infoItem}>
          <FontAwesome5 name="map-marker-alt" size={18} color={Colors.brownDark} solid />
          <Text style={s.infoText}>Gràcia, Barcelona</Text>
        </View>
        <View style={s.infoDivider} />
        <View style={s.infoItem}>
          <FontAwesome5 name="clock" size={18} color={Colors.brownDark} solid />
          <Text style={s.infoText}>L–S: 9:30–20:00</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },
  content: { paddingBottom: 40 },

  header: { height: 220, position: 'relative' },
  headerBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(89,67,47,0.55)' },
  headerContent: { flex: 1, justifyContent: 'flex-end', padding: 24 },
  headerLabel: { color: Colors.teal, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 8 },
  headerTitle: { color: '#FFF', fontSize: 28, fontWeight: '900', lineHeight: 35 },

  introBlock: {
    backgroundColor: Colors.white,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  introText: { color: Colors.brownMid, fontSize: 14, lineHeight: 22 },

  card: {
    backgroundColor: Colors.white,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 10,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  cardImgRow: { flexDirection: 'row', height: 180 },
  cardImg: { flex: 1 },

  cardBody: { padding: 20 },
  cardName: { color: Colors.brownDark, fontSize: 24, fontWeight: '900', marginBottom: 4 },
  cardRole: { color: Colors.brownLight, fontSize: 13, marginBottom: 14 },

  skillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  skillChip: {
    backgroundColor: Colors.teal,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  skillText: { color: Colors.brownDark, fontSize: 11, fontWeight: '700' },

  bioToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  bioToggleText: { color: Colors.brownDark, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  bioText: { color: Colors.brownMid, fontSize: 13, lineHeight: 21, marginBottom: 16 },

  ctaBtn: {
    backgroundColor: Colors.teal,
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
  },
  ctaBtnText: { color: '#000', fontWeight: '800', fontSize: 13 },

  infoTira: {
    flexDirection: 'row',
    backgroundColor: Colors.teal,
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { color: Colors.brownDark, fontSize: 13, fontWeight: '700' },
  infoDivider: { width: 1, height: 30, backgroundColor: Colors.borderDark },
});
