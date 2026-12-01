import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { SERVICES, SERVICE_CATEGORIES } from '@/constants/data';

const CAT_DATA: Record<string, { img: string; desc: string }> = {
  'Corte de Pelo': {
    img: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=70&auto=format&fit=crop',
    desc: 'Cortes personalizados para cada estilo, desde el clásico al más moderno.',
  },
  'Barba': {
    img: 'https://images.unsplash.com/photo-1647140655214-e4a2d914971f?w=1200&q=70&auto=format&fit=crop',
    desc: 'Afeitado a navaja, diseño y cuidado experto de tu barba.',
  },
  'Servicios Combinados': {
    img: 'https://images.unsplash.com/photo-1567894340315-735d7c361db0?w=1200&q=70&auto=format&fit=crop',
    desc: 'La experiencia Urban Barber completa: corte + barba + mucho más.',
  },
  'Color y Tratamiento': {
    img: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=70&auto=format&fit=crop',
    desc: 'Color, decoloración y permanente con productos profesionales.',
  },
};

export default function ServiciosScreen() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState(SERVICE_CATEGORIES[0]);
  const filtered = SERVICES.filter(s => s.category === activeCategory);
  const catData = CAT_DATA[activeCategory];

  return (
    <View style={s.container}>
      {/* Tabs */}
      <FlatList
        data={SERVICE_CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={c => c}
        style={s.tabsBar}
        contentContainerStyle={s.tabsContent}
        renderItem={({ item: cat }) => {
          const active = activeCategory === cat;
          return (
            <TouchableOpacity
              style={[s.tab, active && s.tabActive]}
              onPress={() => setActiveCategory(cat)}
              activeOpacity={0.8}
            >
              <Text style={[s.tabText, active && s.tabTextActive]}>{cat}</Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Lista de servicios */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <View style={s.catHeader}>
            <Image source={{ uri: catData.img }} style={s.catHeaderImg} resizeMode="cover" />
            <View style={s.catHeaderOverlay} />
            <View style={s.catHeaderContent}>
              <Text style={s.catHeaderTitle}>{activeCategory.toUpperCase()}</Text>
              <Text style={s.catHeaderDesc}>{catData.desc}</Text>
            </View>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.cardInfo}>
              <Text style={s.cardName}>{item.name}</Text>
            </View>
            <View style={s.cardRight}>
              <Text style={s.cardPrice}>{item.price}€</Text>
              <TouchableOpacity
                style={s.reservarBtn}
                onPress={() => router.push('/(tabs)/reservar')}
                activeOpacity={0.85}
              >
                <Text style={s.reservarBtnText}>Pide cita</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },

  tabsBar: { backgroundColor: Colors.white, flexGrow: 0, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabsContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  tab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: Colors.borderDark, backgroundColor: Colors.white },
  tabActive: { backgroundColor: Colors.teal, borderColor: Colors.teal },
  tabText: { color: Colors.brownMid, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#000', fontWeight: '800' },

  listContent: { paddingBottom: 32 },
  catHeader: { height: 140, position: 'relative', marginBottom: 12 },
  catHeaderImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  catHeaderOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(89,67,47,0.52)' },
  catHeaderContent: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  catHeaderTitle: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  catHeaderDesc: { color: 'rgba(255,255,255,0.82)', fontSize: 12 },

  card: {
    backgroundColor: Colors.white,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 8,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 1,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  cardInfo: { flex: 1, marginRight: 12 },
  cardName: { color: Colors.brownDark, fontSize: 15, fontWeight: '800' },
  cardRight: { alignItems: 'flex-end', gap: 10 },
  cardPrice: { color: Colors.amber, fontSize: 22, fontWeight: '900' },
  reservarBtn: { backgroundColor: Colors.teal, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 6 },
  reservarBtnText: { color: '#000', fontWeight: '700', fontSize: 13 },
});
