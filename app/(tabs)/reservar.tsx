import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Image, ScrollView, ActivityIndicator, Alert, StatusBar, Platform,
  TextInput, KeyboardAvoidingView, useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { SERVICES, SERVICE_CATEGORIES } from '@/constants/data';
import { loadSession, saveSession, Session } from '@/services/auth';
import { detectExistingCustomer } from '@/services/api';
import {
  BARBERS,
  getAvailableDatesForBarber,
  getTimeSlotsForDate,
  createBooking,
  TimeSlot,
} from '@/services/api';
import {
  scheduleBookingReminder,
  notifyUserBookingConfirmed,
  notifyAdminNewBooking,
  requestNotificationPermissions,
} from '@/services/notifications';

type Step = 1 | 2 | 3 | 4;

const CAT_IMAGES: Record<string, string> = {
  'Corte de Pelo':       'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=1200&q=70&auto=format&fit=crop',
  'Barba':               'https://images.unsplash.com/photo-1567894340315-735d7c361db0?w=1200&q=70&auto=format&fit=crop',
  'Servicios Combinados':'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=1200&q=70&auto=format&fit=crop',
  'Color y Tratamiento': 'https://images.unsplash.com/photo-1647140655214-e4a2d914971f?w=1200&q=70&auto=format&fit=crop',
};

const MONTH_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DAYS_ES  = ['L','M','X','J','V','S','D'];

const STATUS_BAR_H = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;

export default function ReservarScreen() {
  const params = useLocalSearchParams<{ barberId?: string; serviceId?: string }>();
  const { width: sw, height: sh } = useWindowDimensions();
  const isTablet    = sw >= 768;
  const isLandscape = sw > sh;

  const [step, setStep]                       = useState<Step>(1);
  const [activeCategory, setActiveCategory]   = useState(SERVICE_CATEGORIES[0]);
  const [selectedService, setSelectedService] = useState<typeof SERVICES[0] | null>(null);
  const [selectedBarber, setSelectedBarber]   = useState<string | null>(null);
  const [year, setYear]   = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [availDates, setAvailDates]     = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [timeSlots, setTimeSlots]       = useState<TimeSlot[]>([]);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [payInStore, setPayInStore]     = useState(false);
  const [session, setSession]           = useState<Session | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking]           = useState(false);

  // Step 4 — datos de invitado
  const [guestName,     setGuestName]     = useState('');
  const [guestLastName, setGuestLastName] = useState('');
  const [guestEmail,    setGuestEmail]    = useState('');
  const [guestPhone,    setGuestPhone]    = useState('');

  // Step 4 — formulario de facturación
  const [bPais,        setBPais]        = useState('España');
  const [bDireccion,   setBDireccion]   = useState('');
  const [bApartamento, setBApartamento] = useState('');
  const [bCP,          setBCP]          = useState('');
  const [bPoblacion,   setBPoblacion]   = useState('');
  const [bProvincia,   setBProvincia]   = useState('Barcelona');
  const [bEmail2,      setBEmail2]      = useState('');
  const [saveBilling,  setSaveBilling]  = useState(true);

  // Load saved billing data on mount
  useEffect(() => {
    AsyncStorage.getItem('billingData').then(raw => {
      if (!raw) return;
      try {
        const d = JSON.parse(raw);
        setBPais(d.pais || 'España');
        setBDireccion(d.direccion || '');
        setBApartamento(d.apartamento || '');
        setBCP(d.cp || '');
        setBPoblacion(d.poblacion || '');
        setBProvincia(d.provincia || 'Barcelona');
        setBEmail2(d.email || '');
      } catch {}
    }).catch(() => {});
  }, []);

  const prevBarber       = useRef<string | null>(null);
  const step2ScrollRef   = useRef<ScrollView>(null);
  const hasScrolledOnce  = useRef(false);

  useEffect(() => { loadSession().then(setSession); }, []);

  // "Reservar de nuevo": pre-seleccionar barbero + servicio desde params y saltar a paso 2
  // También auto-rellenar datos de contacto si hay sesión guardada
  useEffect(() => {
    if (!params.barberId || !params.serviceId) return;
    const svc = SERVICES.find(s => s.id === params.serviceId);
    if (svc) {
      setSelectedService(svc);
      setActiveCategory(svc.category);
    }
    // Rellenar campos de contacto con datos de la sesión
    loadSession().then(sess => {
      if (!sess) return;
      if (sess.name) {
        const parts = sess.name.split(' ');
        setGuestName(parts[0] || '');
        setGuestLastName(parts.slice(1).join(' ') || '');
      }
      if (sess.email) setGuestEmail(sess.email);
      if (sess.phone) setGuestPhone(sess.phone);
    }).catch(() => {});
    setSelectedBarber(params.barberId);
    setStep(2);
  }, [params.barberId, params.serviceId]);

  // Cambio de barbero: recalcular días disponibles.
  // Si ya hay fecha seleccionada → mantenerla, solo recargar horas.
  // Si cambia mes/año → resetear fecha.
  useEffect(() => {
    if (!selectedBarber) return;
    const barberJustChanged = prevBarber.current !== null && prevBarber.current !== selectedBarber;
    prevBarber.current = selectedBarber;

    const newAvail = getAvailableDatesForBarber(selectedBarber, year, month);
    setAvailDates(newAvail);

    if (barberJustChanged && selectedDate && newAvail.includes(selectedDate)) {
      // Mantener fecha, solo recargar horas para el nuevo barbero
      setSelectedTime(null);
      setLoadingSlots(true);
      getTimeSlotsForDate(selectedBarber, selectedDate)
        .then(setTimeSlots)
        .finally(() => setLoadingSlots(false));
    } else if (!barberJustChanged) {
      // Cambio de mes/año → resetear
      setSelectedDate(null);
      setTimeSlots([]);
      setSelectedTime(null);
    } else {
      // Barbero cambiado pero la fecha no está disponible con él
      setSelectedDate(null);
      setTimeSlots([]);
      setSelectedTime(null);
    }
  }, [selectedBarber, year, month]);

  const handleSelectDate = async (date: string) => {
    setSelectedDate(date);
    setSelectedTime(null);
    if (!selectedBarber) return;
    setLoadingSlots(true);
    try {
      const slots = await getTimeSlotsForDate(selectedBarber, date);
      setTimeSlots(slots);
    } finally {
      setLoadingSlots(false);
      if (!hasScrolledOnce.current) {
        hasScrolledOnce.current = true;
        setTimeout(() => {
          step2ScrollRef.current?.scrollTo({ y: 300, animated: true });
        }, 150);
        setTimeout(() => {
          step2ScrollRef.current?.scrollToEnd({ animated: true });
        }, 550);
      }
    }
  };

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const handleConfirmPress = () => {
    if (session?.email) {
      // Usuario con cuenta → confirmar directo sin pasar por el formulario
      doConfirmWithSession();
    } else {
      // Invitado → ir a paso 4 para recoger datos
      setStep(4);
    }
  };

  const doConfirmWithSession = async () => {
    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime) return;
    setBooking(true);
    const barberName = BARBERS.find(b => b.id === selectedBarber)?.name || selectedBarber;
    try {
      await createBooking({
        customerEmail: session!.email,
        customerName:  session!.name,
        customerPhone: session!.phone,
        serviceId:     parseInt(selectedService.id),
        barberId:      selectedBarber,
        date:          selectedDate,
        time:          selectedTime,
        payInStore:    payInStore,
      });
      // Asegurarse de tener permisos antes de notificar
      await requestNotificationPermissions().catch(() => {});
      // Notificación inmediata al usuario
      notifyUserBookingConfirmed({ date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      // Recordatorios programados (24h y 1h antes)
      scheduleBookingReminder({ date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      // Notificar al admin de nueva reserva
      notifyAdminNewBooking({ client: session!.name, date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      Alert.alert(
        '¡Reserva confirmada!',
        `Tu cita el ${selectedDate.split('-').reverse().join('/')} a las ${selectedTime} ha sido registrada. Recibirás recordatorios.`,
        [{ text: 'OK', onPress: resetFlow }],
      );
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo crear la reserva.');
    } finally {
      setBooking(false);
    }
  };

  // Confirmar y crear reserva desde paso 4
  const doConfirm = async () => {
    const isGuest = !session?.email;

    // Validar datos de invitado si no hay sesión
    if (isGuest) {
      if (!guestName.trim() || !guestLastName.trim() || !guestEmail.trim()) {
        Alert.alert('Datos requeridos', 'Introduce al menos nombre, apellidos y email.');
        return;
      }
    }

    // Validar datos de facturación
    const billingEmail = bEmail2.trim() || (isGuest ? guestEmail.trim() : session?.email || '');
    if (!bDireccion.trim() || !bCP.trim() || !bPoblacion.trim() || !billingEmail) {
      Alert.alert('Datos requeridos', 'Rellena todos los campos obligatorios (*) de facturación.');
      return;
    }

    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime) return;

    // Guardar datos de facturación si el switch está activado
    if (saveBilling) {
      const data = {
        pais: bPais, direccion: bDireccion, apartamento: bApartamento,
        cp: bCP, poblacion: bPoblacion, provincia: bProvincia, email: billingEmail,
      };
      await AsyncStorage.setItem('billingData', JSON.stringify(data)).catch(() => {});
    }

    let email: string;
    let name: string;
    let phone: string;
    let isKnown: boolean;

    if (isGuest) {
      // Detectar si el invitado existe en BD
      let found = false;
      try {
        const result = await detectExistingCustomer({
          email: guestEmail.trim(),
          phone: guestPhone.trim(),
          firstName: guestName.trim(),
          lastName: guestLastName.trim(),
        });
        found = result.found;
      } catch {}

      const tempSession: Session = {
        customerId: 0,
        email: guestEmail.trim(),
        name: `${guestName.trim()} ${guestLastName.trim()}`,
        phone: guestPhone.trim(),
        isKnownClient: found,
        isAdmin: false,
      };
      await saveSession(tempSession).catch(() => {});
      setSession(tempSession);

      email    = tempSession.email;
      name     = tempSession.name;
      phone    = tempSession.phone;
      isKnown  = found;
    } else {
      email    = session!.email;
      name     = session!.name;
      phone    = session!.phone;
      isKnown  = session!.isKnownClient;
    }

    setBooking(true);
    const barberName = BARBERS.find(b => b.id === selectedBarber)?.name || selectedBarber;
    try {
      await createBooking({
        customerEmail: email || 'guest@example.com',
        customerName:  name  || 'Invitado',
        customerPhone: phone || '',
        serviceId:     parseInt(selectedService.id),
        barberId:      selectedBarber,
        date:          selectedDate,
        time:          selectedTime,
        payInStore:    payInStore,
      });
      await requestNotificationPermissions().catch(() => {});
      // Notificación inmediata al usuario
      notifyUserBookingConfirmed({ date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      // Recordatorios programados
      scheduleBookingReminder({ date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      // Notificar al admin
      notifyAdminNewBooking({ client: name || 'Invitado', date: selectedDate, time: selectedTime, service: selectedService.name, barber: barberName }).catch(() => {});
      Alert.alert(
        '¡Reserva confirmada!',
        `Tu cita el ${selectedDate.split('-').reverse().join('/')} a las ${selectedTime} ha sido registrada. Recibirás recordatorios.`,
        [{ text: 'OK', onPress: resetFlow }],
      );
    } catch (e: any) {
      Alert.alert('Error', e.message || 'No se pudo crear la reserva.');
    } finally {
      setBooking(false);
    }
  };

  const resetFlow = () => {
    setStep(1); setSelectedService(null); setSelectedBarber(null);
    prevBarber.current = null;
    hasScrolledOnce.current = false;
    setSelectedDate(null); setSelectedTime(null); setPayInStore(false);
    setGuestName(''); setGuestLastName(''); setGuestEmail(''); setGuestPhone('');
  };

  // ─── Calendar ────────────────────────────────────────────────
  const renderCalendar = () => {
    const firstDayRaw = new Date(year, month - 1, 1).getDay();
    const firstDayMon = firstDayRaw === 0 ? 6 : firstDayRaw - 1;
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const cells: (number | null)[] = [
      ...Array(firstDayMon).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];

    return (
      <View style={styles.calendar}>
        <View style={styles.calNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.calNavBtn}>
            <FontAwesome5 name="chevron-left" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
          <Text style={styles.calMonth}>{MONTH_ES[month - 1].toUpperCase()} {year}</Text>
          <TouchableOpacity onPress={nextMonth} style={styles.calNavBtn}>
            <FontAwesome5 name="chevron-right" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
        </View>
        <View style={styles.calDayNames}>
          {DAYS_ES.map(d => (
            <View key={d} style={styles.calDayNameCell}>
              <Text style={styles.calDayNameText}>{d}</Text>
            </View>
          ))}
        </View>
        <View style={styles.calGrid}>
          {cells.map((day, idx) => {
            if (day === null) return <View key={`e${idx}`} style={styles.calCell} />;
            const ds   = `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
            const avail = availDates.includes(ds);
            const sel   = selectedDate === ds;
            const past  = new Date(ds) < today;
            return (
              <TouchableOpacity
                key={ds}
                style={[styles.calCell, avail && !past && styles.calCellAvail, sel && styles.calCellSel]}
                onPress={() => avail && !past && handleSelectDate(ds)}
                disabled={!avail || past}
                activeOpacity={0.75}
              >
                <Text style={[
                  styles.calCellText,
                  avail && !past && styles.calCellTextAvail,
                  sel && styles.calCellTextSel,
                  past && styles.calCellTextPast,
                ]}>
                  {day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  // ─── STEP 1: Selección de servicio ───────────────────────────
  if (step === 1) {
    const filtered = SERVICES.filter(s => s.category === activeCategory);
    // En tablet landscape: 2 columnas de servicios
    const numCols = isTablet && isLandscape ? 2 : 1;

    return (
      <View style={styles.container}>
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          numColumns={numCols}
          key={numCols} // fuerza re-render al cambiar orientación
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 8 }}
          ListHeaderComponent={() => (
            <View>
              {/* Cabecera con safe area */}
              <View style={styles.stepHeader}>
                <Text style={styles.stepTitle}>Elige tu servicio</Text>
              </View>

              {/* Tabs categoría */}
              <View style={styles.tabBar}>
                {SERVICE_CATEGORIES.map(cat => {
                  const active = activeCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.tab, active && styles.tabActive]}
                      onPress={() => setActiveCategory(cat)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={2}>{cat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Banner categoría — más pequeño en landscape */}
              <View style={[styles.catBanner, isLandscape && { height: 110 }]}>
                <Image source={{ uri: CAT_IMAGES[activeCategory] }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                <View style={styles.catBannerOverlay} />
                <Text style={styles.catBannerTitle}>{activeCategory.toUpperCase()}</Text>
              </View>
            </View>
          )}
          ListFooterComponent={() => (
            <TouchableOpacity
              style={[styles.nextBtn, !selectedService && styles.nextBtnOff, { margin: 16, marginTop: 12 }]}
              onPress={() => selectedService && setStep(2)}
              disabled={!selectedService}
              activeOpacity={0.85}
            >
              <Text style={styles.nextBtnText}>
                {selectedService ? 'Siguiente' : 'Selecciona un servicio'}
              </Text>
              {selectedService && <FontAwesome5 name="arrow-right" size={13} color="#000" />}
            </TouchableOpacity>
          )}
          renderItem={({ item, index }) => {
            const sel = selectedService?.id === item.id;
            return (
              <TouchableOpacity
                style={[styles.serviceCard, sel && styles.serviceCardSel, index === 0 && { marginTop: 12 }, numCols === 2 && { flex: 1 }]}
                onPress={() => setSelectedService(item)}
                activeOpacity={0.85}
              >
                <Text style={[styles.serviceName, sel && styles.serviceNameSel]}>{item.name}</Text>
                <View style={styles.serviceRight}>
                  <Text style={styles.servicePrice}>{item.price}€</Text>
                  {sel && <FontAwesome5 name="check-circle" size={18} color={Colors.brownDark} style={{ marginLeft: 10 }} />}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  }

  // ─── STEP 2: Barbero + Calendario ────────────────────────────
  if (step === 2) {
    const tabletLand = isTablet && isLandscape;

    const barberColumn = (
      <View style={tabletLand ? styles.step2ColLeft : undefined}>
        <Text style={styles.sectionLabel}>ELIGE TU BARBERO</Text>
        <View style={[styles.barbersRow, tabletLand && { flexDirection: 'column', paddingHorizontal: 0 }]}>
          {BARBERS.map(b => {
            const active = selectedBarber === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.barberCard, active && styles.barberCardActive, tabletLand && styles.barberCardTablet]}
                onPress={() => setSelectedBarber(b.id)}
                activeOpacity={0.85}
              >
                <View style={[styles.barberPhotoWrap, active && styles.barberPhotoWrapActive]}>
                  <Image source={{ uri: b.img }} style={styles.barberPhoto} />
                  {active && (
                    <View style={styles.barberCheck}>
                      <FontAwesome5 name="check" size={9} color="#FFF" />
                    </View>
                  )}
                </View>
                <Text style={[styles.barberName, active && styles.barberNameActive]}>{b.name}</Text>
                <Text style={styles.barberRole} numberOfLines={2}>{b.role}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );

    const calendarColumn = (
      <View style={tabletLand ? styles.step2ColRight : undefined}>
        {selectedBarber ? (
          <>
            <Text style={styles.sectionLabel}>ELIGE UNA FECHA</Text>
            {renderCalendar()}

            {selectedDate && (
              <View style={styles.slotsWrap}>
                <Text style={styles.sectionLabel}>
                  HORAS — {selectedDate.split('-').reverse().join('/')}
                </Text>
                {loadingSlots ? (
                  <ActivityIndicator color={Colors.brownDark} style={{ marginVertical: 20 }} />
                ) : timeSlots.filter(t => t.available).length === 0 ? (
                  <Text style={styles.noSlots}>Sin horas disponibles este día.</Text>
                ) : (
                  <View style={styles.slotsGrid}>
                    {timeSlots.filter(t => t.available).map(slot => {
                      const sel = selectedTime === slot.time;
                      return (
                        <TouchableOpacity
                          key={slot.time}
                          style={[styles.slotChip, sel && styles.slotChipSel]}
                          onPress={() => setSelectedTime(slot.time)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.slotText, sel && styles.slotTextSel]}>{slot.time}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity
              style={[styles.nextBtn, (!selectedDate || !selectedTime) && styles.nextBtnOff, { margin: 16, marginTop: 16 }]}
              onPress={() => selectedDate && selectedTime && setStep(3)}
              disabled={!selectedDate || !selectedTime}
              activeOpacity={0.85}
            >
              <Text style={styles.nextBtnText}>Confirmar selección</Text>
              <FontAwesome5 name="arrow-right" size={13} color="#000" />
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.hintBox}>
            <FontAwesome5 name="hand-point-up" size={28} color={Colors.teal} />
            <Text style={styles.hintText}>Selecciona un barbero para ver el calendario</Text>
          </View>
        )}
      </View>
    );

    return (
      <ScrollView
        ref={step2ScrollRef}
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View style={styles.stepHeader}>
          <TouchableOpacity onPress={() => { resetFlow(); }} style={styles.backRow}>
            <FontAwesome5 name="arrow-left" size={12} color="#FFF" />
            <Text style={styles.backText}>Cambiar servicio</Text>
          </TouchableOpacity>
          <Text style={styles.stepTitle}>Barbero y fecha</Text>
          {selectedService && (
            <Text style={styles.stepSub}>{selectedService.name}  ·  {selectedService.price}€</Text>
          )}
        </View>

        {tabletLand ? (
          <View style={styles.step2Row}>
            {barberColumn}
            {calendarColumn}
          </View>
        ) : (
          <>
            {barberColumn}
            {calendarColumn}
          </>
        )}
      </ScrollView>
    );
  }

  // ─── STEP 3: Confirmación ────────────────────────────────────
  const barberData = BARBERS.find(b => b.id === selectedBarber);
  const fmtDate    = selectedDate ? selectedDate.split('-').reverse().join('/') : '';
  const isKnown    = session?.isKnownClient ?? false;

  if (step === 3) {
    return (
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        <View style={styles.stepHeader}>
          <TouchableOpacity onPress={() => setStep(2)} style={styles.backRow}>
            <FontAwesome5 name="arrow-left" size={12} color="#FFF" />
            <Text style={styles.backText}>Volver</Text>
          </TouchableOpacity>
          <Text style={styles.stepTitle}>Confirmar reserva</Text>
        </View>

        {/* Tarjeta resumen — foto a la izquierda, info a la derecha */}
        <View style={styles.summaryCard}>
          <Image
            source={{ uri: barberData?.img }}
            style={styles.summaryPhoto}
            resizeMode="cover"
          />
          <View style={styles.summaryInfo}>
            <Text style={styles.summaryBarber}>{barberData?.name}</Text>
            <Text style={styles.summaryService}>{selectedService?.name}</Text>
            <View style={styles.summaryMeta}>
              <FontAwesome5 name="calendar-alt" size={11} color={Colors.brownLight} />
              <Text style={styles.summaryMetaText}>{fmtDate}</Text>
            </View>
            <View style={styles.summaryMeta}>
              <FontAwesome5 name="clock" size={11} color={Colors.brownLight} />
              <Text style={styles.summaryMetaText}>{selectedTime}</Text>
            </View>
            <Text style={styles.summaryPrice}>{selectedService?.price}€</Text>
          </View>
        </View>

        {/* Info cliente */}
        <View style={styles.clientCard}>
          <FontAwesome5
            name={session?.email ? 'user-check' : 'user'}
            size={16}
            color={session?.email ? Colors.teal : Colors.amber}
            style={{ marginRight: 12 }}
          />
          <View style={{ flex: 1 }}>
            {session?.email ? (
              <>
                <Text style={styles.clientName}>{session.name}</Text>
                <Text style={styles.clientEmail}>{session.email}</Text>
              </>
            ) : (
              <Text style={styles.clientEmail}>Introduce tus datos en el siguiente paso</Text>
            )}
          </View>
        </View>

        {/* Pago en tienda — siempre visible en paso 3 */}
        <View style={styles.payCard}>
          <View style={styles.payCardLeft}>
            <FontAwesome5 name="store" size={16} color={Colors.brownDark} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.payTitle}>Pagar en tienda</Text>
              <Text style={styles.payDesc}>Abona directamente en la barbería el día de tu cita.</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.toggle, payInStore && styles.toggleOn]}
            onPress={() => setPayInStore(v => !v)}
            activeOpacity={0.85}
          >
            <View style={[styles.toggleThumb, payInStore && styles.toggleThumbOn]} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.confirmBtn, booking && { opacity: 0.65 }]}
          onPress={handleConfirmPress}
          disabled={booking}
          activeOpacity={0.85}
        >
          {booking
            ? <ActivityIndicator color="#000" />
            : <>
                <FontAwesome5 name="check-circle" size={16} color="#000" style={{ marginRight: 10 }} />
                <Text style={styles.confirmBtnText}>RESERVAR CITA</Text>
              </>
          }
        </TouchableOpacity>

        <Text style={styles.confirmNote}>Recibirás recordatorios por notificación.</Text>
      </ScrollView>
    );
  }

  // ─── STEP 4: Datos de contacto + Facturación ─────────────────
  const isGuest = !session?.email;
  const billingEmailDefault = !isGuest ? (session?.email || '') : guestEmail;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        <View style={styles.stepHeader}>
          <TouchableOpacity onPress={() => setStep(3)} style={styles.backRow}>
            <FontAwesome5 name="arrow-left" size={12} color="#FFF" />
            <Text style={styles.backText}>Volver</Text>
          </TouchableOpacity>
          <Text style={styles.stepTitle}>Datos de contacto</Text>
        </View>

        {/* Datos de invitado — solo si no hay sesión */}
        {isGuest && (
          <View style={styles.step4Section}>
            <Text style={styles.step4SectionTitle}>DATOS PERSONALES</Text>

            <Text style={styles.step4Label}>Nombre *</Text>
            <TextInput
              style={styles.step4Input}
              placeholder="Nombre"
              placeholderTextColor={Colors.brownLight}
              value={guestName}
              onChangeText={setGuestName}
              autoCapitalize="words"
            />
            <Text style={styles.step4Label}>Apellidos *</Text>
            <TextInput
              style={styles.step4Input}
              placeholder="Apellidos"
              placeholderTextColor={Colors.brownLight}
              value={guestLastName}
              onChangeText={setGuestLastName}
              autoCapitalize="words"
            />
            <Text style={styles.step4Label}>Email *</Text>
            <TextInput
              style={styles.step4Input}
              placeholder="tu@email.com"
              placeholderTextColor={Colors.brownLight}
              value={guestEmail}
              onChangeText={text => {
                setGuestEmail(text);
                // Sincronizar con email de facturación si aún no se ha cambiado manualmente
                if (!bEmail2) setBEmail2(text);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Text style={styles.step4Label}>Teléfono (opcional)</Text>
            <TextInput
              style={styles.step4Input}
              placeholder="+34 930 000 000"
              placeholderTextColor={Colors.brownLight}
              value={guestPhone}
              onChangeText={setGuestPhone}
              keyboardType="phone-pad"
            />
          </View>
        )}

        {/* Facturación */}
        <View style={styles.step4Section}>
          <Text style={styles.step4SectionTitle}>DETALLES DE FACTURACIÓN</Text>

          <Text style={styles.step4Label}>País / Región</Text>
          <TextInput
            style={styles.step4Input}
            placeholder="España"
            placeholderTextColor={Colors.brownLight}
            value={bPais}
            onChangeText={setBPais}
          />
          <Text style={styles.step4Label}>Dirección *</Text>
          <TextInput
            style={styles.step4Input}
            placeholder="Calle y número"
            placeholderTextColor={Colors.brownLight}
            value={bDireccion}
            onChangeText={setBDireccion}
          />
          <Text style={styles.step4Label}>Apartamento (opcional)</Text>
          <TextInput
            style={styles.step4Input}
            placeholder="Piso, puerta…"
            placeholderTextColor={Colors.brownLight}
            value={bApartamento}
            onChangeText={setBApartamento}
          />

          <View style={styles.step4Row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.step4Label}>CP *</Text>
              <TextInput
                style={styles.step4Input}
                placeholder="08001"
                placeholderTextColor={Colors.brownLight}
                value={bCP}
                onChangeText={setBCP}
                keyboardType="numeric"
              />
            </View>
            <View style={{ flex: 2, marginLeft: 10 }}>
              <Text style={styles.step4Label}>Población *</Text>
              <TextInput
                style={styles.step4Input}
                placeholder="Barcelona"
                placeholderTextColor={Colors.brownLight}
                value={bPoblacion}
                onChangeText={setBPoblacion}
              />
            </View>
          </View>

          <Text style={styles.step4Label}>Provincia</Text>
          <TextInput
            style={styles.step4Input}
            placeholder="Barcelona"
            placeholderTextColor={Colors.brownLight}
            value={bProvincia}
            onChangeText={setBProvincia}
          />
          <Text style={styles.step4Label}>Email facturación *</Text>
          <TextInput
            style={styles.step4Input}
            placeholder="tu@email.com"
            placeholderTextColor={Colors.brownLight}
            value={bEmail2 || billingEmailDefault}
            onChangeText={setBEmail2}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {/* Switch guardar para la próxima vez */}
          <View style={styles.step4SaveRow}>
            <Text style={styles.step4SaveTxt}>Guardar para la próxima vez</Text>
            <TouchableOpacity
              style={[styles.toggle, saveBilling && styles.toggleOn]}
              onPress={() => setSaveBilling(v => !v)}
              activeOpacity={0.85}
            >
              <View style={[styles.toggleThumb, saveBilling && styles.toggleThumbOn]} />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.confirmBtn, { marginHorizontal: 16, marginTop: 8 }, booking && { opacity: 0.65 }]}
          onPress={doConfirm}
          disabled={booking}
          activeOpacity={0.85}
        >
          {booking
            ? <ActivityIndicator color="#000" />
            : <>
                <FontAwesome5 name="check-circle" size={16} color="#000" style={{ marginRight: 10 }} />
                <Text style={styles.confirmBtnText}>CONFIRMAR Y RESERVAR</Text>
              </>
          }
        </TouchableOpacity>

        <Text style={styles.confirmNote}>Recibirás recordatorios por notificación.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.cream },

  stepHeader: {
    backgroundColor: Colors.headerDark,
    paddingHorizontal: 20,
    paddingTop: STATUS_BAR_H + 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  stepTitle: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.3 },
  stepSub:   { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  backRow:   { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 6 },
  backText:  { fontSize: 13, color: '#FFFFFF', fontWeight: '700' },

  tabBar:    { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 8, paddingVertical: 8, gap: 6 },
  tab: {
    flex: 1, paddingHorizontal: 4, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.borderDark, backgroundColor: Colors.white,
    alignItems: 'center', justifyContent: 'center',
  },
  tabActive:     { backgroundColor: Colors.teal, borderColor: Colors.teal },
  tabText:       { color: Colors.brownMid, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  tabTextActive: { color: '#000', fontWeight: '800' },

  catBanner: { height: 160, justifyContent: 'flex-end', padding: 16 },
  catBannerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(89,67,47,0.50)' },
  catBannerTitle: { color: '#FFF', fontSize: 14, fontWeight: '900', letterSpacing: 2 },

  // Tarjetas servicio — sin radios, estilo limpio
  serviceCard: {
    backgroundColor: Colors.white,
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 10, paddingHorizontal: 18, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderLeftWidth: 3, borderLeftColor: 'transparent',
    elevation: 1,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3,
  },
  serviceCardSel: { borderLeftColor: Colors.brownDark, backgroundColor: '#FAF7F2' },
  serviceName:    { flex: 1, fontSize: 15, fontWeight: '700', color: Colors.brownMid },
  serviceNameSel: { color: Colors.brownDark, fontWeight: '800' },
  serviceRight:   { flexDirection: 'row', alignItems: 'center' },
  servicePrice:   { fontSize: 18, fontWeight: '900', color: Colors.amber },

  // Botón siguiente
  nextBtn: {
    backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  nextBtnOff:  { opacity: 0.4 },
  nextBtnText: { fontSize: 15, fontWeight: '800', color: '#000', letterSpacing: 0.3 },

  sectionLabel: {
    fontSize: 10, fontWeight: '800', color: Colors.brownLight,
    letterSpacing: 2, marginHorizontal: 16, marginTop: 20, marginBottom: 10,
  },

  barbersRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 12, flexWrap: 'wrap' },
  barberCard: {
    flex: 1, backgroundColor: Colors.white, borderRadius: 12, padding: 14,
    alignItems: 'center', borderWidth: 2, borderColor: 'transparent',
    elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3,
  },
  barberCardTablet: { flex: 0, flexDirection: 'row', alignItems: 'center', width: '100%', paddingHorizontal: 16, gap: 14 },
  barberCardActive:     { borderColor: Colors.brownDark, backgroundColor: '#FAF7F2' },
  barberPhotoWrap:      { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: Colors.border, overflow: 'hidden', marginBottom: 10 },
  barberPhotoWrapActive:{ borderColor: Colors.brownDark },
  barberPhoto:  { width: '100%', height: '100%' },
  barberCheck:  { position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.brownDark, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Colors.white },
  barberName:       { fontSize: 16, fontWeight: '800', color: Colors.brownMid, marginBottom: 4 },
  barberNameActive: { color: Colors.brownDark },
  barberRole:       { fontSize: 11, color: Colors.brownLight, textAlign: 'center', lineHeight: 15 },

  calendar: {
    backgroundColor: Colors.white, marginHorizontal: 16, borderRadius: 12, padding: 16,
    elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3,
  },
  calNav:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  calNavBtn:      { padding: 8 },
  calMonth:       { fontSize: 14, fontWeight: '800', color: Colors.brownDark, letterSpacing: 1 },
  calDayNames:    { flexDirection: 'row', marginBottom: 8 },
  calDayNameCell: { flex: 1, alignItems: 'center' },
  calDayNameText: { fontSize: 11, fontWeight: '700', color: Colors.brownLight },
  calGrid:        { flexDirection: 'row', flexWrap: 'wrap' },
  calCell:          { width: `${100/7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 6, marginVertical: 2 },
  calCellAvail:     { backgroundColor: Colors.teal },
  calCellSel:       { backgroundColor: Colors.brownDark },
  calCellText:      { fontSize: 13, color: Colors.borderDark },
  calCellTextAvail: { color: Colors.brownDark, fontWeight: '700' },
  calCellTextSel:   { color: '#FFF', fontWeight: '800' },
  calCellTextPast:  { color: Colors.borderDark, opacity: 0.4 },

  slotsWrap:  { marginTop: 4 },
  noSlots:    { textAlign: 'center', color: Colors.brownLight, fontSize: 13, paddingVertical: 20, marginHorizontal: 16 },
  slotsGrid:  { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 8 },
  slotChip:   { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: Colors.white, borderWidth: 1.5, borderColor: Colors.border },
  slotChipSel:{ backgroundColor: Colors.brownDark, borderColor: Colors.brownDark },
  slotText:   { fontSize: 13, fontWeight: '700', color: Colors.brownMid },
  slotTextSel:{ color: '#FFF' },

  hintBox:  { alignItems: 'center', paddingVertical: 40, gap: 12 },
  hintText: { fontSize: 14, color: Colors.brownLight, textAlign: 'center', paddingHorizontal: 40 },

  step2Row:      { flexDirection: 'row', alignItems: 'flex-start' },
  step2ColLeft:  { width: 240, borderRightWidth: 1, borderRightColor: Colors.border },
  step2ColRight: { flex: 1 },

  summaryCard: {
    backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 16, borderRadius: 12,
    overflow: 'hidden', flexDirection: 'row', alignItems: 'stretch',
    elevation: 2, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 6,
  },
  summaryPhoto:   { width: 120, minHeight: 160, alignSelf: 'stretch' },
  summaryInfo:    { flex: 1, padding: 16, gap: 6 },
  summaryBarber:  { fontSize: 18, fontWeight: '900', color: Colors.brownDark },
  summaryService: { fontSize: 14, color: Colors.brownMid, fontWeight: '600' },
  summaryMeta:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryMetaText:{ fontSize: 13, color: Colors.brownLight },
  summaryPrice:   { fontSize: 22, fontWeight: '900', color: Colors.amber, marginTop: 4 },

  clientCard:  { backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 12, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  clientName:  { fontSize: 14, fontWeight: '700', color: Colors.brownDark },
  clientEmail: { fontSize: 12, color: Colors.brownLight },

  payCard:     { backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 12, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: Colors.border },
  payCardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  payTitle:    { fontSize: 14, fontWeight: '700', color: Colors.brownDark, marginBottom: 2 },
  payDesc:     { fontSize: 11, color: Colors.brownLight, lineHeight: 16 },
  toggle:      { width: 48, height: 28, borderRadius: 14, backgroundColor: Colors.border, padding: 3, justifyContent: 'center', marginLeft: 12 },
  toggleOn:    { backgroundColor: Colors.teal },
  toggleThumb:    { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.white, elevation: 2, alignSelf: 'flex-start' },
  toggleThumbOn:  { alignSelf: 'flex-end' },

  confirmBtn:     { backgroundColor: Colors.teal, marginHorizontal: 16, marginTop: 20, borderRadius: 10, paddingVertical: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 16, fontWeight: '900', color: '#000', letterSpacing: 1 },
  confirmNote:    { textAlign: 'center', color: Colors.brownLight, fontSize: 12, marginTop: 12, paddingHorizontal: 32 },

  // Step 4 styles
  step4Section: {
    backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 16,
    borderRadius: 12, padding: 16, borderWidth: 1, borderColor: Colors.border,
  },
  step4SectionTitle: {
    fontSize: 10, fontWeight: '800', color: Colors.brownLight,
    letterSpacing: 2, marginBottom: 12,
  },
  step4Label: {
    fontSize: 12, fontWeight: '700', color: Colors.brownMid,
    marginBottom: 4, marginTop: 10,
  },
  step4Input: {
    backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13,
    borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark,
  },
  step4Row: {
    flexDirection: 'row', alignItems: 'flex-start', marginTop: 0,
  },
  step4SaveRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 16, marginBottom: 4,
  },
  step4SaveTxt: {
    fontSize: 14, fontWeight: '600', color: Colors.brownDark,
  },

  // Legacy styles kept for compatibility
  billingLabel: { fontSize: 12, fontWeight: '700', color: Colors.brownMid, marginBottom: 4, marginTop: 10 },
  saveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 8 },
  saveTxt: { fontSize: 14, fontWeight: '600', color: Colors.brownDark },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  modalCard: {
    backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, gap: 12,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: Colors.brownDark },
  modalSub:   { fontSize: 13, color: Colors.brownLight, marginTop: -4 },
  modalInput: {
    backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13,
    borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark,
  },
  modalConfirm:    { backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  modalConfirmTxt: { fontSize: 15, fontWeight: '900', color: '#000', letterSpacing: 0.5 },
  cardOnlyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#E3F2FD', marginHorizontal: 16, marginTop: 12,
    borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#BBDEFB',
  },
  cardOnlyText: { flex: 1, fontSize: 13, color: '#1565C0', fontWeight: '600' },
  billingRow: {
    backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 12, borderRadius: 10,
    padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: Colors.border,
  },
  billingLeft:  { flexDirection: 'row', alignItems: 'center', flex: 1 },
  billingTitle: { fontSize: 14, fontWeight: '700', color: Colors.brownDark, marginBottom: 2 },
  billingSub:   { fontSize: 11, color: Colors.brownLight, flexShrink: 1 },
  billingModalCard: {
    backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 24, maxHeight: '90%',
  },
});
