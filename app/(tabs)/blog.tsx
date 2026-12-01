import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Image,
} from 'react-native';
import Colors from '@/constants/Colors';
import { BLOG_API_URL } from '@/constants/data';

type Post = {
  id: number;
  title: { rendered: string };
  excerpt: { rendered: string };
  date: string;
  link: string;
};

function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/gi, ' ').replace(/&#[0-9]+;/g, ' ').trim();
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });
}

const HERO_IMG = 'https://images.unsplash.com/photo-1532710093739-9470acff878f?w=1200&q=70&auto=format&fit=crop';

const FALLBACK_POSTS = [
  {
    title: 'Tendencias para una barba sana y saludable',
    excerpt: 'Descubre las últimas tendencias y mejores prácticas para mantener tu barba perfectamente cuidada. Te contamos todos los secretos.',
    link: 'https://example.com/',
    img:  'https://images.unsplash.com/photo-1520338661084-680395057c93?w=1200&q=70&auto=format&fit=crop',
  },
  {
    title: '5 maneras para cuidar tu barba en verano',
    excerpt: 'En verano queremos tener una barba bien cuidada, aquí tienes 5 maneras fáciles y rápidas para hacerlo correctamente.',
    link: 'https://example.com/',
    img:  'https://images.unsplash.com/photo-1532710093739-9470acff878f?w=1200&q=70&auto=format&fit=crop',
  },
  {
    title: 'Cómo tener el mejor look del 2025',
    excerpt: 'Todos los cortes y estilos que van a dominar este año. Nuestros barberos te cuentan cuáles son las apuestas más seguras.',
    link: 'https://example.com/',
    img:  'https://images.unsplash.com/photo-1596728325488-58c87691e9af?w=800&q=70&auto=format&fit=crop',
  },
  {
    title: 'Fades y Degradados: Qué Son y Qué Tipo de Fade Te Queda Mejor',
    excerpt: 'Guía completa para entender los tipos de degradado y elegir el que mejor se adapta a tu forma de cara y estilo.',
    link: 'https://example.com/',
    img:  'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=70&auto=format&fit=crop',
  },
];

export default function BlogScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!BLOG_API_URL) { setLoading(false); return; }
    fetch(BLOG_API_URL)
      .then(r => r.json())
      .then(data => { setPosts(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, []);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

      {/* Hero con foto real */}
      <View style={s.hero}>
        <Image source={{ uri: HERO_IMG }} style={s.heroImg} resizeMode="cover" />
        <View style={s.heroOverlay} />
        <View style={s.heroContent}>
          <Text style={s.heroLabel}>Nuestro Blog</Text>
          <Text style={s.heroTitle}>Tendencias y{'\n'}Consejos</Text>
          <Text style={s.heroSub}>Las últimas tendencias en cortes, el cuidado de tu barba y los secretos de nuestros barberos para mantener un look impecable.</Text>
        </View>
      </View>

      {/* Posts */}
      {loading && (
        <View style={s.centered}>
          <ActivityIndicator size="large" color={Colors.brownDark} />
          <Text style={s.loadingText}>Cargando artículos…</Text>
        </View>
      )}

      {!loading && (error || posts.length === 0) && (
        <>
          {FALLBACK_POSTS.map((p, i) => (
            <TouchableOpacity key={i} style={[s.card, i === 0 && s.cardFeatured]} onPress={() => Linking.openURL(p.link)} activeOpacity={0.85}>
              <Image source={{ uri: p.img }} style={s.cardImg} resizeMode="cover" />
              <View style={s.cardBody}>
                {i === 0 && <View style={s.featuredChip}><Text style={s.featuredChipText}>DESTACADO</Text></View>}
                <Text style={[s.cardTitle, i === 0 && s.cardTitleLg]}>{p.title}</Text>
                <Text style={s.cardExcerpt} numberOfLines={3}>{p.excerpt}</Text>
                <Text style={s.readMore}>Leer más →</Text>
              </View>
            </TouchableOpacity>
          ))}
        </>
      )}

      {!loading && posts.length > 0 && posts.map((post, i) => (
        <TouchableOpacity key={post.id} style={[s.card, i === 0 && s.cardFeatured]} onPress={() => Linking.openURL(post.link)} activeOpacity={0.85}>
          <Image source={{ uri: FALLBACK_POSTS[i % FALLBACK_POSTS.length].img }} style={s.cardImg} resizeMode="cover" />
          <View style={s.cardBody}>
            {i === 0 && <View style={s.featuredChip}><Text style={s.featuredChipText}>DESTACADO</Text></View>}
            <Text style={s.cardDate}>{formatDate(post.date)}</Text>
            <Text style={[s.cardTitle, i === 0 && s.cardTitleLg]} numberOfLines={2}>{stripHtml(post.title.rendered)}</Text>
            <Text style={s.cardExcerpt} numberOfLines={3}>{stripHtml(post.excerpt.rendered)}</Text>
            <Text style={s.readMore}>Leer más →</Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },
  content: { paddingBottom: 40 },

  hero: { height: 240, position: 'relative' },
  heroImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  heroOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(89,67,47,0.55)' },
  heroContent: { flex: 1, justifyContent: 'flex-end', padding: 24 },
  heroLabel: { color: Colors.teal, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 8 },
  heroTitle: { color: '#FFF', fontSize: 30, fontWeight: '900', lineHeight: 38, marginBottom: 8 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, lineHeight: 18 },

  centered: { paddingVertical: 48, alignItems: 'center', gap: 12 },
  loadingText: { color: Colors.brownMid, fontSize: 13 },

  card: { backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 16, borderRadius: 8, overflow: 'hidden', elevation: 1, shadowColor: Colors.shadow, shadowOffset:{width:0,height:1}, shadowOpacity:1, shadowRadius:4 },
  cardFeatured: { borderTopWidth: 3, borderTopColor: Colors.teal },
  cardImg: { width: '100%', height: 160 },
  cardBody: { padding: 18 },
  featuredChip: { backgroundColor: Colors.teal, alignSelf: 'flex-start', borderRadius: 3, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10 },
  featuredChipText: { color: '#000', fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  cardDate: { color: Colors.amber, fontSize: 10, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  cardTitle: { color: Colors.brownDark, fontSize: 16, fontWeight: '800', lineHeight: 23, marginBottom: 8 },
  cardTitleLg: { fontSize: 19, lineHeight: 27 },
  cardExcerpt: { color: Colors.brownMid, fontSize: 13, lineHeight: 20, marginBottom: 12 },
  readMore: { color: Colors.brownDark, fontWeight: '700', fontSize: 13, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 12 },
});
