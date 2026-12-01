import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ActivityIndicator, KeyboardAvoidingView,
  Platform, ScrollView, Image, StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { signIn, signUp, saveSession } from '@/services/auth';
import { isEmailBanned } from '@/services/banStore';

const HERO = 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=70&auto=format&fit=crop';

type Mode = 'login' | 'register';

export default function AuthScreen() {
  const router = useRouter();
  const [mode, setMode]         = useState<Mode>('login');
  const [email, setEmail]         = useState('');
  const [name, setName]           = useState('');
  const [phone, setPhone]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPass, setShowPass]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!email.trim()) { setError('Introduce tu email'); return; }

    if (mode === 'login' && !password.trim()) { setError('Introduce tu contraseña'); return; }

    setLoading(true);
    try {
      if (await isEmailBanned(email.trim())) {
        setError('Esta cuenta ha sido suspendida. Contacta con la barbería para más información.');
        setLoading(false);
        return;
      }
      if (mode === 'login') {
        await signIn(email.trim());
      } else {
        if (!name.trim()) { setError('Introduce tu nombre'); setLoading(false); return; }
        if (!password.trim()) { setError('Elige una contraseña'); setLoading(false); return; }
        const [firstName, ...rest] = name.trim().split(' ');
        await signUp({
          email:     email.trim(),
          firstName,
          lastName:  rest.join(' '),
          phone:     phone.trim(),
          password:  password.trim(),
        });
      }
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message || 'Algo salió mal. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    await saveSession({
      customerId: 0, email: '', name: 'Invitado',
      phone: '', isKnownClient: false, isAdmin: false,
    });
    router.replace('/(tabs)');
  };

  const handleDemoAdmin = async () => {
    await saveSession({
      customerId: 1, email: 'admin@example.com',
      name: 'Admin Demo', phone: '',
      isKnownClient: true, isAdmin: true,
    });
    router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero image with overlay */}
        <View style={styles.hero}>
          <Image source={{ uri: HERO }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
          <View style={styles.heroOverlay} />
          <View style={styles.logoWrap}>
            <Text style={styles.logoText}>URBAN BARBER</Text>
            <Text style={styles.logoBcn}>BARCELONA</Text>
          </View>
        </View>

        {/* Card */}
        <View style={styles.card}>
          {/* Mode toggle */}
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'login' && styles.modeBtnActive]}
              onPress={() => { setMode('login'); setError(''); }}
              activeOpacity={0.8}
            >
              <Text style={[styles.modeBtnText, mode === 'login' && styles.modeBtnTextActive]}>
                Iniciar sesión
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'register' && styles.modeBtnActive]}
              onPress={() => { setMode('register'); setError(''); }}
              activeOpacity={0.8}
            >
              <Text style={[styles.modeBtnText, mode === 'register' && styles.modeBtnTextActive]}>
                Registrarse
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            {mode === 'login'
              ? 'Accede con tu email para ver el historial y gestionar tus citas.'
              : 'Crea tu cuenta para reservar citas y recibir confirmaciones.'}
          </Text>

          {/* Fields */}
          <View style={styles.fields}>
            <View style={styles.inputWrap}>
              <FontAwesome5 name="envelope" size={14} color={Colors.brownLight} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={Colors.brownLight}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {mode === 'register' && (
              <>
                <View style={styles.inputWrap}>
                  <FontAwesome5 name="user" size={14} color={Colors.brownLight} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Nombre completo"
                    placeholderTextColor={Colors.brownLight}
                    autoCapitalize="words"
                    value={name}
                    onChangeText={setName}
                  />
                </View>
                <View style={styles.inputWrap}>
                  <FontAwesome5 name="phone" size={14} color={Colors.brownLight} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Teléfono (opcional)"
                    placeholderTextColor={Colors.brownLight}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
              </>
            )}

            {/* Contraseña — siempre visible */}
            <View style={styles.inputWrap}>
              <FontAwesome5 name="lock" size={14} color={Colors.brownLight} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={mode === 'login' ? 'Contraseña' : 'Crea una contraseña'}
                placeholderTextColor={Colors.brownLight}
                secureTextEntry={!showPass}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity onPress={() => setShowPass(v => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <FontAwesome5 name={showPass ? 'eye-slash' : 'eye'} size={14} color={Colors.brownLight} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Error */}
          {!!error && (
            <View style={styles.errorBox}>
              <FontAwesome5 name="exclamation-circle" size={13} color="#E53935" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.65 }]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator color="#000" />
              : <Text style={styles.submitBtnText}>
                  {mode === 'login' ? 'ENTRAR' : 'CREAR CUENTA'}
                </Text>
            }
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Guest */}
          <TouchableOpacity style={styles.guestBtn} onPress={handleGuest} activeOpacity={0.8}>
            <Text style={styles.guestBtnText}>Continuar sin cuenta</Text>
          </TouchableOpacity>

          {/* Demo admin — solo para desarrollo */}
          <TouchableOpacity style={styles.demoBtn} onPress={handleDemoAdmin} activeOpacity={0.8}>
            <FontAwesome5 name="tools" size={11} color={Colors.brownLight} />
            <Text style={styles.demoBtnTxt}>Acceso demo panel admin</Text>
          </TouchableOpacity>

          <Text style={styles.legal}>
            Al continuar aceptas que tus datos se usen para gestionar tus reservas.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.cream },
  scroll: { flexGrow: 1 },

  hero: {
    height: Platform.OS === 'android' ? 220 + (StatusBar.currentHeight ?? 0) : 240,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 28,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(89,67,47,0.60)',
  },
  logoWrap: { alignItems: 'center' },
  logoText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 5,
  },
  logoBcn: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.teal,
    letterSpacing: 6,
    marginTop: 2,
  },

  card: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    flex: 1,
    padding: 24,
    paddingBottom: 40,
  },

  modeRow: {
    flexDirection: 'row',
    backgroundColor: Colors.cream,
    borderRadius: 10,
    padding: 4,
    marginBottom: 20,
  },
  modeBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  modeBtnActive: { backgroundColor: Colors.white, elevation: 1, shadowColor: Colors.shadow, shadowOpacity: 1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  modeBtnText:       { fontSize: 14, fontWeight: '700', color: Colors.brownLight },
  modeBtnTextActive: { color: Colors.brownDark },

  subtitle: {
    fontSize: 13,
    color: Colors.brownLight,
    lineHeight: 19,
    marginBottom: 20,
  },

  fields: { gap: 12, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.cream, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1, fontSize: 15, color: Colors.brownDark,
  },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFF5F5', borderRadius: 8, padding: 12,
    marginTop: 8, borderWidth: 1, borderColor: '#FFCDD2',
  },
  errorText: { flex: 1, fontSize: 13, color: '#C62828' },

  submitBtn: {
    backgroundColor: Colors.teal, borderRadius: 10,
    paddingVertical: 16, alignItems: 'center', marginTop: 16,
  },
  submitBtnText: { fontSize: 15, fontWeight: '900', color: '#000', letterSpacing: 1 },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16, gap: 10 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { color: Colors.brownLight, fontSize: 13 },

  guestBtn: {
    borderWidth: 1.5, borderColor: Colors.borderDark, borderRadius: 10,
    paddingVertical: 14, alignItems: 'center',
  },
  guestBtnText: { fontSize: 14, fontWeight: '700', color: Colors.brownMid },

  demoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 10, paddingVertical: 10,
  },
  demoBtnTxt: { fontSize: 12, color: Colors.brownLight, fontWeight: '600' },

  legal: {
    fontSize: 11, color: Colors.brownLight, textAlign: 'center',
    marginTop: 16, lineHeight: 16, paddingHorizontal: 10,
  },
});
