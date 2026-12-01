import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Dimensions, Alert, Linking, Image, TextInput,
  KeyboardAvoidingView, Platform, Modal, FlatList,
  useWindowDimensions, StatusBar,
} from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { clearSession, loadSession, Session } from '@/services/auth';
import {
  TODAY_APPOINTMENTS, TODAY_STATS, WEEK_STATS,
  CLIENTS, WEEK_SCHEDULE, Appointment,
} from '@/constants/barberData';
import { SERVICES as INITIAL_SERVICES, SERVICE_CATEGORIES, BARBERS as INITIAL_BARBERS } from '@/constants/data';
import * as ImagePicker from 'expo-image-picker';
import {
  notifyAdminNewBooking, notifyAdminBookingCancelled,
  notifyAdminBookingConfirmed, notifyAdminBookingDelayed,
  notifyUserBookingCancelled, notifyUserBookingDelayed,
  scheduleAdminDailyDigest,
} from '@/services/notifications';
import { useNotifStore, useUnreadCount, markAllRead, clearNotifs, pushNotif } from '@/services/notifStore';
import { banEmail, unbanEmail, isEmailBanned, useBannedEmails } from '@/services/banStore';

// width/height obtenidos dinámicamente dentro de cada componente con useWindowDimensions

const BARBER_IMGS: Record<string, string> = {
  Marcos:   'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
  Hugo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
};

function initials(n: string) {
  return n.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();
}

function statusCfg(s: Appointment['status']) {
  switch (s) {
    case 'done':      return { color: '#2D7A4F', bg: '#E8F5EE', label: 'COMPLETADA', icon: 'check-circle' };
    case 'confirmed': return { color: Colors.brownDark, bg: Colors.teal + '55', label: 'CONFIRMADA', icon: 'calendar-check' };
    case 'pending':   return { color: '#8A6B3A', bg: Colors.amber + '33', label: 'PENDIENTE', icon: 'clock' };
    case 'cancelled': return { color: '#A33', bg: '#FDECEA', label: 'CANCELADA', icon: 'times-circle' };
    case 'delayed':   return { color: '#6A1B9A', bg: '#F3E5F5', label: 'APLAZADA', icon: 'clock' };
    default:          return { color: Colors.brownLight, bg: Colors.cream, label: 'DESCONOCIDA', icon: 'question-circle' };
  }
}

// ─────────────────────────────────────────────────────────────
// VISTA CLIENTE — "Mis Citas"
// ─────────────────────────────────────────────────────────────
type BookingStatus = 'done' | 'confirmed' | 'pending' | 'cancelled' | 'delayed';

const STATUS_CFG: Record<BookingStatus, { label: string; color: string; bg: string }> = {
  done:      { label: 'Terminada',    color: '#2D7A4F', bg: '#E8F5EE' },
  confirmed: { label: 'Confirmada',   color: Colors.brownDark, bg: Colors.teal + '55' },
  pending:   { label: 'Por confirmar',color: '#8A6B3A', bg: Colors.amber + '33' },
  cancelled: { label: 'Cancelada',    color: '#B71C1C', bg: '#FDECEA' },
  delayed:   { label: 'Aplazada',     color: '#4A148C', bg: '#F3E5F5' },
};

const MOCK_MY_BOOKINGS: {
  id: string; day: string; month: string; time: string;
  barber: string; barberId: string; service: string; serviceId: string; status: BookingStatus;
}[] = [
  { id: '1', day: '09', month: 'Mayo',  time: '12:00', barber: 'Marcos',   barberId: 'marcos',   service: 'Corte a Medida',          serviceId: '1',  status: 'done' },
  { id: '2', day: '22', month: 'Abr',   time: '10:30', barber: 'Hugo', barberId: 'hugo', service: 'Urban Barber Experience', serviceId: '8',  status: 'confirmed' },
  { id: '3', day: '05', month: 'Abr',   time: '16:00', barber: 'Marcos',   barberId: 'marcos',   service: 'Corte y Arreglo Express', serviceId: '9',  status: 'pending' },
  { id: '4', day: '18', month: 'Mar',   time: '11:00', barber: 'Hugo', barberId: 'hugo', service: 'Corte Clásico',           serviceId: '2',  status: 'delayed' },
];

function ClientPanel({ session, onLogout, router }: { session: Session; onLogout: () => void; router: any }) {
  const [bookings, setBookings] = useState(MOCK_MY_BOOKINGS);
  const [notifOpen,     setNotifOpen]     = useState(false);
  const [cancelModal,   setCancelModal]   = useState(false);
  const [cancelId,      setCancelId]      = useState<string | null>(null);
  const [cancelReason,  setCancelReason]  = useState('');
  const userNotifs  = useNotifStore('user');
  const userUnread  = useUnreadCount('user');

  function openCancelModal(id: string) {
    setCancelId(id);
    setCancelReason('');
    setCancelModal(true);
  }

  function confirmCancel() {
    if (!cancelId) return;
    const b = bookings.find(x => x.id === cancelId);
    setBookings(prev => prev.map(x => x.id === cancelId ? { ...x, status: 'cancelled' as BookingStatus } : x));
    if (b) {
      const today = new Date().toISOString().slice(0, 10);
      notifyAdminBookingCancelled({
        client: session.name || 'Cliente',
        date: today, time: b.time, service: b.service, barber: b.barber,
        reason: cancelReason,
      }).catch(() => {});
    }
    setCancelModal(false);
  }

  const NOTIF_ICON: Record<string, string> = {
    new_booking: 'calendar-plus', confirmed: 'calendar-check',
    cancelled: 'calendar-times', delayed: 'clock', done: 'check-circle',
  };
  const NOTIF_COLOR: Record<string, string> = {
    new_booking: Colors.teal, confirmed: '#2D7A4F',
    cancelled: '#C62828', delayed: '#7B1FA2', done: Colors.brownDark,
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      {/* Header */}
      <View style={cs.header}>
        <View>
          <Text style={cs.headerSub}>MIS CITAS</Text>
          <Text style={cs.headerName}>{session.name || 'Bienvenido'}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={cs.logoutBtn} onPress={() => { setNotifOpen(true); markAllRead('user'); }} activeOpacity={0.8}>
            <FontAwesome5 name="bell" size={14} color="#fff" />
            {userUnread > 0 && (
              <View style={cs.notifDot}><Text style={cs.notifDotTxt}>{userUnread > 9 ? '9+' : userUnread}</Text></View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={cs.logoutBtn} onPress={onLogout} activeOpacity={0.8}>
            <FontAwesome5 name="sign-out-alt" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={cs.sectionLbl}>HISTORIAL DE CITAS</Text>

        {bookings.length === 0 ? (
          <View style={cs.empty}>
            <FontAwesome5 name="calendar-times" size={36} color={Colors.border} />
            <Text style={cs.emptyTxt}>Todavía no tienes reservas</Text>
            <Text style={cs.emptySub}>Tu historial de citas aparecerá aquí</Text>
          </View>
        ) : (
          bookings.map(b => {
            const st = STATUS_CFG[b.status];
            const canCancel = b.status === 'confirmed' || b.status === 'pending';
            return (
              <View key={b.id} style={cs.bookingCard}>
                <Image source={{ uri: BARBER_IMGS[b.barber] }} style={cs.barberThumb} />
                <View style={cs.bookingBody}>
                  <View style={cs.dateBlock}>
                    <Text style={cs.dateDay}>{b.day}</Text>
                    <Text style={cs.dateMonth}>{b.month}</Text>
                    <Text style={cs.dateTime}>{b.time}</Text>
                  </View>
                  <View style={cs.bookingInfo}>
                    <Text style={cs.bookingService}>{b.service}</Text>
                    <Text style={cs.bookingBarber}>con {b.barber}</Text>
                    <View style={[cs.statusChip, { backgroundColor: st.bg }]}>
                      <Text style={[cs.statusTxt, { color: st.color }]}>{st.label}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      <TouchableOpacity
                        style={cs.rebookBtn}
                        onPress={() => router.push({
                          pathname: '/(tabs)/reservar',
                          params: { barberId: b.barberId, serviceId: b.serviceId },
                        })}
                        activeOpacity={0.85}
                      >
                        <FontAwesome5 name="redo" size={10} color={Colors.brownDark} />
                        <Text style={cs.rebookBtnTxt}>Reservar de nuevo</Text>
                      </TouchableOpacity>
                      {canCancel && (
                        <TouchableOpacity
                          style={cs.cancelBtn}
                          onPress={() => openCancelModal(b.id)}
                          activeOpacity={0.85}
                        >
                          <FontAwesome5 name="times" size={10} color="#C62828" />
                          <Text style={cs.cancelBtnTxt}>Cancelar</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal cancelar cita (cliente) */}
      <Modal visible={cancelModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} activeOpacity={1} onPress={() => setCancelModal(false)} />
          <View style={{ backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <FontAwesome5 name="times-circle" size={18} color="#C62828" />
              <Text style={{ fontSize: 17, fontWeight: '900', color: '#C62828' }}>Cancelar cita</Text>
            </View>
            <Text style={{ fontSize: 12, color: Colors.brownLight, marginBottom: 4 }}>Se avisará automáticamente a la barbería.</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Motivo (opcional)</Text>
            <TextInput
              style={{ backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark, minHeight: 80, textAlignVertical: 'top' }}
              placeholder="Ej: tengo un imprevisto, cambio de planes…"
              placeholderTextColor={Colors.brownLight}
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity style={{ flex: 1, paddingVertical: 14, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' }} onPress={() => setCancelModal(false)} activeOpacity={0.8}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.brownMid }}>Volver</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#C62828', borderRadius: 10, paddingVertical: 14 }} onPress={confirmCancel} activeOpacity={0.85}>
                <FontAwesome5 name="times" size={13} color="#fff" />
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>Confirmar cancelación</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Panel de notificaciones (usuario) */}
      <Modal visible={notifOpen} transparent animationType="slide">
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} activeOpacity={1} onPress={() => setNotifOpen(false)} />
        <View style={cs.notifSheet}>
          {/* Header estilo Urban Barber */}
          <View style={cs.notifHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: Colors.amber + '25', borderWidth: 1, borderColor: Colors.amber + '50', alignItems: 'center', justifyContent: 'center' }}>
                <FontAwesome5 name="bell" size={15} color={Colors.amber} />
              </View>
              <View>
                <Text style={{ fontSize: 9, fontWeight: '800', color: Colors.amber, letterSpacing: 2, textTransform: 'uppercase' }}>MIS CITAS</Text>
                <Text style={{ fontSize: 17, fontWeight: '900', color: '#fff' }}>Notificaciones</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => clearNotifs('user')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.4)' }}>Borrar todo</Text>
            </TouchableOpacity>
          </View>
          {userNotifs.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 36, gap: 10 }}>
              <FontAwesome5 name="bell-slash" size={30} color="rgba(255,255,255,0.2)" />
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>Sin notificaciones</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {userNotifs.map(n => {
                const color = ({ confirmed: Colors.teal, cancelled: '#EF5350', delayed: Colors.amber, new_booking: Colors.teal, done: Colors.teal } as any)[n.type] || Colors.amber;
                const icon  = ({ confirmed: 'calendar-check', cancelled: 'calendar-times', delayed: 'clock', new_booking: 'calendar-plus', done: 'check-circle' } as any)[n.type] || 'bell';
                return (
                  <View key={n.id} style={[cs.notifRow, !n.read && cs.notifRowUnread]}>
                    <View style={[cs.notifIcon, { backgroundColor: color + '25' }]}>
                      <FontAwesome5 name={icon} size={13} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={cs.notifTitle}>{n.title}</Text>
                      <Text style={cs.notifBody}>{n.body}</Text>
                      <Text style={cs.notifTs}>{new Date(n.ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · {new Date(n.ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const cs = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 36,
    paddingBottom: 14,
    backgroundColor: Colors.headerDark, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  headerSub:  { fontSize: 9, fontWeight: '800', color: 'rgba(255,255,255,0.7)', letterSpacing: 2, marginBottom: 3 },
  headerName: { fontSize: 18, fontWeight: '900', color: '#fff' },
  logoutBtn:  { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },

  sectionLbl: { fontSize: 10, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2, marginHorizontal: 20, marginTop: 20, marginBottom: 10 },

  empty:    { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyTxt: { fontSize: 16, fontWeight: '700', color: Colors.brownMid },
  emptySub: { fontSize: 13, color: Colors.brownLight },

  bookingCard: {
    flexDirection: 'row', backgroundColor: Colors.white,
    marginHorizontal: 16, marginBottom: 10, borderRadius: 14,
    overflow: 'hidden', elevation: 2,
    shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 4,
  },
  barberThumb: { width: 80, height: '100%' as any },
  bookingBody: { flex: 1, flexDirection: 'row', padding: 12, gap: 10 },
  dateBlock:  { alignItems: 'center', justifyContent: 'flex-start', paddingTop: 2, minWidth: 36 },
  dateDay:    { fontSize: 22, fontWeight: '900', color: Colors.brownDark, lineHeight: 24 },
  dateMonth:  { fontSize: 11, fontWeight: '700', color: Colors.brownLight, textTransform: 'uppercase', letterSpacing: 0.5 },
  dateTime:   { fontSize: 12, fontWeight: '800', color: Colors.brownMid, marginTop: 4 },
  bookingInfo:    { flex: 1 },
  bookingService: { fontSize: 13, fontWeight: '800', color: Colors.brownDark, marginBottom: 2 },
  bookingBarber:  { fontSize: 11, color: Colors.brownLight, marginBottom: 6 },
  statusChip: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 8 },
  statusTxt:  { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  rebookBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1.5, borderColor: Colors.brownDark },
  rebookBtnTxt: { color: Colors.brownDark, fontSize: 10, fontWeight: '800' },
  cancelBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1.5, borderColor: '#FFCDD2', backgroundColor: '#FFF5F5' },
  cancelBtnTxt: { color: '#C62828', fontSize: 10, fontWeight: '800' },

  notifDot:     { position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Colors.amber, borderWidth: 1.5, borderColor: Colors.headerDark, alignItems: 'center', justifyContent: 'center' },
  notifDotTxt:  { fontSize: 8, fontWeight: '900', color: '#000' },
  notifSheet:   { backgroundColor: Colors.headerDark, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, maxHeight: '72%' },
  notifHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  notifRow:     { flexDirection: 'row', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)', alignItems: 'flex-start' },
  notifRowUnread: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, paddingHorizontal: 8 },
  notifIcon:    { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  notifTitle:   { fontSize: 13, fontWeight: '800', color: '#fff', marginBottom: 2 },
  notifBody:    { fontSize: 12, color: 'rgba(255,255,255,0.65)', lineHeight: 17, marginBottom: 4 },
  notifTs:      { fontSize: 10, color: Colors.amber, fontWeight: '700', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// PANEL ADMIN
// ─────────────────────────────────────────────────────────────

const ADMIN_TABS = ['AGENDA', 'CLIENTES', 'CALENDARIO', 'STATS', 'BLOG', 'OBJETIVOS', 'MODIFICACIONES'] as const;
type AdminTab = typeof ADMIN_TABS[number];
const BARBER_FILTERS = ['Todos', 'Marcos', 'Hugo'] as const;
type BarberFilter = typeof BARBER_FILTERS[number];

// ── Stat card ────────────────────────────────────────────────
function StatCard({ icon, value, label, sub, accent }: {
  icon: string; value: string; label: string; sub?: string; accent?: string;
}) {
  const color = accent || Colors.brownDark;
  return (
    <View style={[sc.root, { borderTopColor: color }]}>
      <FontAwesome5 name={icon} size={13} color={color} solid style={{ marginBottom: 8 }} />
      <Text style={sc.value}>{value}</Text>
      <Text style={sc.label}>{label}</Text>
      {sub ? <Text style={[sc.sub, { color }]}>{sub}</Text> : null}
    </View>
  );
}
const sc = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.white, borderRadius: 8, padding: 14, borderTopWidth: 3, marginHorizontal: 4, elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3 },
  value: { color: Colors.brownDark, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  label: { color: Colors.brownMid, fontSize: 9, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 3 },
  sub:   { fontSize: 11, fontWeight: '700', marginTop: 2 },
});

// ── Fila de cita ─────────────────────────────────────────────
function AppointmentRow({ appt, onCall, onDone, onDelay, onConfirm, onCancel }: {
  appt: Appointment; onCall: () => void; onDone: () => void; onDelay: () => void; onConfirm: () => void; onCancel: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const st = statusCfg(appt.status);
  const isActive = appt.status !== 'done' && appt.status !== 'cancelled';

  return (
    <View style={ar.row}>
      {/* Línea de tiempo */}
      <View style={ar.timeCol}>
        <Text style={ar.time}>{appt.time}</Text>
        <Text style={ar.dur}>{appt.duration}min</Text>
        <View style={[ar.dot, { backgroundColor: st.color }]} />
        <View style={ar.line} />
      </View>

      {/* Tarjeta — tap para expandir */}
      <TouchableOpacity
        style={[ar.card, { borderLeftColor: st.color }]}
        onPress={() => setExpanded(v => !v)}
        activeOpacity={0.92}
      >
        {/* Cabecera siempre visible */}
        <View style={ar.cardTop}>
          <View style={ar.avatar}><Text style={ar.avatarTxt}>{initials(appt.clientName)}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={ar.name}>{appt.clientName}</Text>
            <Text style={ar.service}>{appt.service}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <View style={[ar.badge, { backgroundColor: st.bg }]}>
              <Text style={[ar.badgeTxt, { color: st.color }]}>{st.label}</Text>
            </View>
            <FontAwesome5
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={9} color={Colors.brownLight}
            />
          </View>
        </View>

        {/* Meta siempre visible: barbero · precio · duración */}
        <View style={ar.metaRow}>
          <FontAwesome5 name="cut" size={9} color={Colors.brownLight} />
          <Text style={ar.metaTxt}>{appt.barber}</Text>
          <View style={ar.sep} />
          <FontAwesome5 name="clock" size={9} color={Colors.brownLight} />
          <Text style={ar.metaTxt}>{appt.duration} min</Text>
          <View style={ar.sep} />
          <Text style={ar.metaPrice}>{appt.price}€</Text>
        </View>

        {/* Panel expandido — long-press */}
        {expanded && (
          <View style={ar.expandPanel}>
            {/* Info detallada */}
            <View style={ar.infoGrid}>
              <View style={ar.infoItem}>
                <FontAwesome5 name="cut" size={11} color={Colors.brownLight} />
                <View>
                  <Text style={ar.infoLabel}>SERVICIO</Text>
                  <Text style={ar.infoVal}>{appt.service}</Text>
                </View>
              </View>
              <View style={ar.infoItem}>
                <FontAwesome5 name="user-tie" size={11} color={Colors.brownLight} />
                <View>
                  <Text style={ar.infoLabel}>BARBERO</Text>
                  <Text style={ar.infoVal}>{appt.barber}</Text>
                </View>
              </View>
              <View style={ar.infoItem}>
                <FontAwesome5 name="hourglass-half" size={11} color={Colors.brownLight} />
                <View>
                  <Text style={ar.infoLabel}>DURACIÓN</Text>
                  <Text style={ar.infoVal}>{appt.duration} min</Text>
                </View>
              </View>
              <View style={ar.infoItem}>
                <FontAwesome5 name="euro-sign" size={11} color={Colors.brownLight} />
                <View>
                  <Text style={ar.infoLabel}>PRECIO</Text>
                  <Text style={ar.infoVal}>{appt.price}€</Text>
                </View>
              </View>
            </View>

            {/* Teléfono */}
            <TouchableOpacity style={ar.phoneRow} onPress={onCall} activeOpacity={0.8}>
              <FontAwesome5 name="phone" size={12} color={Colors.brownDark} />
              <Text style={ar.phoneTxt}>{appt.phone}</Text>
              <Text style={ar.phoneCall}>Llamar</Text>
            </TouchableOpacity>

            {/* Botones de acción — todos visibles */}
            <View style={ar.actionGrid}>
              <TouchableOpacity style={ar.actionBtn} onPress={onCall} activeOpacity={0.8}>
                <FontAwesome5 name="phone" size={13} color={Colors.brownDark} />
                <Text style={ar.actionBtnTxt}>Llamar</Text>
              </TouchableOpacity>
              {isActive && appt.status === 'pending' && (
                <TouchableOpacity style={[ar.actionBtn, ar.actionBtnGreen]} onPress={() => { onConfirm(); setExpanded(false); }} activeOpacity={0.8}>
                  <FontAwesome5 name="calendar-check" size={13} color="#fff" />
                  <Text style={[ar.actionBtnTxt, { color: '#fff' }]}>Confirmar</Text>
                </TouchableOpacity>
              )}
              {isActive && (
                <TouchableOpacity style={[ar.actionBtn, ar.actionBtnPurple]} onPress={() => { onDelay(); setExpanded(false); }} activeOpacity={0.8}>
                  <FontAwesome5 name="clock" size={13} color="#7B1FA2" />
                  <Text style={[ar.actionBtnTxt, { color: '#7B1FA2' }]}>Aplazar</Text>
                </TouchableOpacity>
              )}
              {isActive && (
                <TouchableOpacity style={[ar.actionBtn, ar.actionBtnDone]} onPress={() => { onDone(); setExpanded(false); }} activeOpacity={0.8}>
                  <FontAwesome5 name="check" size={13} color="#1B5E20" />
                  <Text style={[ar.actionBtnTxt, { color: '#1B5E20' }]}>Completar</Text>
                </TouchableOpacity>
              )}
              {isActive && (
                <TouchableOpacity style={[ar.actionBtn, ar.actionBtnRed]} onPress={() => { onCancel(); setExpanded(false); }} activeOpacity={0.8}>
                  <FontAwesome5 name="times" size={13} color="#C62828" />
                  <Text style={[ar.actionBtnTxt, { color: '#C62828' }]}>Cancelar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}
const ar = StyleSheet.create({
  row:     { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 4 },
  timeCol: { width: 50, alignItems: 'center', paddingTop: 12 },
  time:    { color: Colors.brownDark, fontSize: 12, fontWeight: '800' },
  dur:     { color: Colors.brownLight, fontSize: 9, fontWeight: '600', marginTop: 2, marginBottom: 6 },
  dot:     { width: 9, height: 9, borderRadius: 5 },
  line:    { width: 1, flex: 1, backgroundColor: Colors.border, minHeight: 20 },

  card: {
    flex: 1, backgroundColor: Colors.white, borderRadius: 10, padding: 13,
    marginLeft: 10, marginBottom: 10, borderLeftWidth: 3,
    elevation: 2, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 4,
  },
  cardTop:  { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  avatar:   { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarTxt:{ color: Colors.brownDark, fontSize: 12, fontWeight: '800' },
  name:     { color: Colors.brownDark, fontSize: 13, fontWeight: '700', marginBottom: 2 },
  service:  { color: Colors.brownLight, fontSize: 11 },
  badge:    { borderRadius: 4, paddingHorizontal: 7, paddingVertical: 3 },
  badgeTxt: { fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },

  metaRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8 },
  metaTxt:   { color: Colors.brownMid, fontSize: 11, fontWeight: '600' },
  metaPrice: { color: Colors.amber, fontSize: 12, fontWeight: '900', marginLeft: 'auto' },
  sep:       { width: 3, height: 3, borderRadius: 1.5, backgroundColor: Colors.borderDark },

  // Panel expandido
  expandPanel: { marginTop: 12, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 12 },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  infoItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '46%' },
  infoLabel:{ fontSize: 8, fontWeight: '800', color: Colors.brownLight, letterSpacing: 1.2, marginBottom: 1 },
  infoVal:  { fontSize: 12, fontWeight: '700', color: Colors.brownDark },

  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.cream, borderRadius: 8, padding: 10, marginBottom: 12 },
  phoneTxt: { flex: 1, fontSize: 13, color: Colors.brownDark, fontWeight: '600' },
  phoneCall:{ fontSize: 11, fontWeight: '800', color: Colors.brownDark },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8,
    borderWidth: 1.5, borderColor: Colors.borderDark, backgroundColor: Colors.white,
  },
  actionBtnTxt:    { fontSize: 12, fontWeight: '700', color: Colors.brownDark },
  actionBtnGreen:  { borderColor: '#A5D6A7', backgroundColor: '#E8F5E9' },
  actionBtnPurple: { borderColor: '#CE93D8', backgroundColor: '#F3E5F5' },
  actionBtnDone:   { borderColor: '#C8E6C9', backgroundColor: '#F1F8E9' },
  actionBtnRed:    { borderColor: '#FFCDD2', backgroundColor: '#FFF5F5' },

  // Estilos inline antiguos mantenidos para compatibilidad
  btnOutline: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: Colors.brownDark, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },
  btnFill:    { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  btnDelay:   { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: '#CE93D8', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3E5F5' },
  btnConfirm: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#2D7A4F', alignItems: 'center', justifyContent: 'center' },
  btnCancel:  { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: '#FFCDD2', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF5F5' },
});

// ── Fila cliente ─────────────────────────────────────────────
function ClientRow({ client, onPress }: { client: typeof CLIENTS[0]; onPress: () => void }) {
  return (
    <TouchableOpacity style={clr.row} onPress={onPress} activeOpacity={0.75}>
      <View style={clr.avatar}><Text style={clr.avatarTxt}>{initials(client.name)}</Text></View>
      <View style={clr.info}>
        <Text style={clr.name}>{client.name}</Text>
        <Text style={clr.service}>{client.favoriteService}</Text>
        <Text style={clr.meta}>{client.totalVisits} visitas · {client.lastVisit.slice(5).replace('-', '/')}</Text>
      </View>
      <Text style={clr.spent}>{client.totalSpent}€</Text>
      <FontAwesome5 name="chevron-right" size={11} color={Colors.brownLight} style={{ marginLeft: 8 }} />
    </TouchableOpacity>
  );
}
const clr = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar:  { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarTxt: { color: Colors.brownDark, fontSize: 13, fontWeight: '800' },
  info:    { flex: 1 },
  name:    { color: Colors.brownDark, fontSize: 13, fontWeight: '700', marginBottom: 2 },
  service: { color: Colors.brownMid, fontSize: 11, marginBottom: 1 },
  meta:    { color: Colors.brownLight, fontSize: 10, fontWeight: '600' },
  spent:   { color: Colors.amber, fontSize: 17, fontWeight: '900' },
  rowBanned: { backgroundColor: '#FFF5F5' },
});

// ── Client Detail Overlay ─────────────────────────────────────
function ClientDetail({ client, onClose }: { client: typeof CLIENTS[0]; onClose: () => void }) {
  const clientAppts = TODAY_APPOINTMENTS.filter(a => a.clientName === client.name);
  const avgPerVisit = client.totalVisits > 0 ? Math.round(client.totalSpent / client.totalVisits) : 0;
  const [banned, setBanned] = useState(false);

  useEffect(() => {
    isEmailBanned(client.email).then(setBanned);
  }, [client.email]);

  function toggleBan() {
    Alert.alert(
      banned ? 'Desbanear cliente' : 'Banear cliente',
      banned
        ? `¿Permitir de nuevo el acceso a ${client.name}?`
        : `¿Bloquear el acceso de ${client.name}? No podrá iniciar sesión.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: banned ? 'Desbanear' : 'Banear',
          style: banned ? 'default' : 'destructive',
          onPress: async () => {
            if (banned) {
              await unbanEmail(client.email);
              setBanned(false);
            } else {
              await banEmail(client.email);
              setBanned(true);
            }
          },
        },
      ]
    );
  }

  return (
    <View style={cd.overlay}>
      {/* Header */}
      <View style={cd.header}>
        <TouchableOpacity style={cd.backBtn} onPress={onClose} activeOpacity={0.8}>
          <FontAwesome5 name="arrow-left" size={14} color="#fff" />
        </TouchableOpacity>
        <View style={[cd.avatar, banned && { backgroundColor: '#B71C1C' }]}>
          <Text style={cd.avatarTxt}>{initials(client.name)}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={cd.clientName}>{client.name}</Text>
          <Text style={cd.clientSub}>{banned ? 'CUENTA BANEADA' : 'Cliente'}</Text>
        </View>
        <TouchableOpacity style={[cd.banBtn, banned && cd.banBtnActive]} onPress={toggleBan} activeOpacity={0.8}>
          <FontAwesome5 name={banned ? 'user-check' : 'user-slash'} size={12} color={banned ? '#fff' : '#B71C1C'} />
          <Text style={[cd.banBtnTxt, banned && { color: '#fff' }]}>{banned ? 'Desbanear' : 'Banear'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Stats row */}
        <View style={cd.statsRow}>
          <View style={cd.statItem}>
            <Text style={cd.statVal}>{client.totalVisits}</Text>
            <Text style={cd.statLbl}>VISITAS</Text>
          </View>
          <View style={cd.statDivider} />
          <View style={cd.statItem}>
            <Text style={cd.statVal}>{client.totalSpent}€</Text>
            <Text style={cd.statLbl}>TOTAL</Text>
          </View>
          <View style={cd.statDivider} />
          <View style={cd.statItem}>
            <Text style={cd.statVal}>{avgPerVisit}€</Text>
            <Text style={cd.statLbl}>MEDIA</Text>
          </View>
        </View>

        {/* Info cards */}
        <View style={cd.infoSection}>
          <View style={cd.infoRow}>
            <FontAwesome5 name="cut" size={12} color={Colors.brownLight} />
            <Text style={cd.infoLabel}>Servicio favorito</Text>
            <Text style={cd.infoValue}>{client.favoriteService}</Text>
          </View>
          <View style={cd.infoRow}>
            <FontAwesome5 name="calendar-check" size={12} color={Colors.brownLight} />
            <Text style={cd.infoLabel}>Última visita</Text>
            <Text style={cd.infoValue}>{client.lastVisit.split('-').reverse().join('/')}</Text>
          </View>
        </View>

        {/* Appointment history */}
        <View style={cd.sectionHead}>
          <Text style={cd.sectionTitle}>HISTORIAL DE CITAS</Text>
        </View>
        {clientAppts.length === 0 ? (
          <View style={cd.emptyHistory}>
            <Text style={cd.emptyHistoryTxt}>Sin citas registradas hoy</Text>
          </View>
        ) : (
          clientAppts.map(appt => {
            const st = statusCfg(appt.status);
            return (
              <View key={appt.id} style={[cd.apptRow, { borderLeftColor: st.color }]}>
                <View style={{ flex: 1 }}>
                  <Text style={cd.apptService}>{appt.service}</Text>
                  <Text style={cd.apptMeta}>{appt.time} · {appt.barber}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={cd.apptPrice}>{appt.price}€</Text>
                  <View style={[cd.apptBadge, { backgroundColor: st.bg }]}>
                    <Text style={[cd.apptBadgeTxt, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
const cd = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: Colors.cream, zIndex: 100 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 36, paddingBottom: 20, backgroundColor: Colors.headerDark },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: Colors.brownDark, fontSize: 16, fontWeight: '900' },
  clientName: { fontSize: 18, fontWeight: '900', color: '#fff' },
  clientSub: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  statsRow: { flexDirection: 'row', backgroundColor: Colors.white, padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  statItem: { flex: 1, alignItems: 'center' },
  statVal:  { fontSize: 24, fontWeight: '900', color: Colors.brownDark },
  statLbl:  { fontSize: 9, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2, marginTop: 3 },
  statDivider: { width: 1, backgroundColor: Colors.border, marginHorizontal: 8 },
  infoSection: { backgroundColor: Colors.white, marginTop: 12, marginHorizontal: 16, borderRadius: 12, padding: 16, gap: 14, borderWidth: 1, borderColor: Colors.border },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoLabel: { flex: 1, fontSize: 13, color: Colors.brownLight },
  infoValue: { fontSize: 13, fontWeight: '700', color: Colors.brownDark },
  sectionHead: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  sectionTitle: { fontSize: 10, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2 },
  emptyHistory: { marginHorizontal: 16, padding: 20, backgroundColor: Colors.white, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  emptyHistoryTxt: { color: Colors.brownLight, fontSize: 13 },
  apptRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, backgroundColor: Colors.white, borderRadius: 10, padding: 14, borderLeftWidth: 3, borderWidth: 1, borderColor: Colors.border },
  apptService: { fontSize: 13, fontWeight: '700', color: Colors.brownDark, marginBottom: 3 },
  apptMeta: { fontSize: 11, color: Colors.brownLight },
  apptPrice: { fontSize: 15, fontWeight: '900', color: Colors.amber },
  apptBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 },
  apptBadgeTxt: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },

  banBtn:       { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: '#FFCDD2', backgroundColor: 'rgba(183,28,28,0.12)' },
  banBtnActive: { backgroundColor: '#B71C1C', borderColor: '#B71C1C' },
  banBtnTxt:    { fontSize: 11, fontWeight: '800', color: '#B71C1C' },
});

// ─────────────────────────────────────────────────────────────
// CALENDARIO ADMIN — with Day/Week/Month/Year views
// ─────────────────────────────────────────────────────────────
type CalEvent = { id: string; date: string; time: string; endTime: string; client: string; barber: string; service: string; status: 'pending' | 'confirmed' | 'done' };
type CalView = 'dia' | 'semana' | 'mes' | 'año';

const CAL_STATUS_COLOR: Record<string, string> = {
  pending: Colors.amber,
  confirmed: '#2D7A4F',
  done: Colors.brownLight,
};

const MONTH_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DAYS_ES  = ['L','M','X','J','V','S','D'];

function AdminCalendar() {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  // Orientación real: landscape sólo cuando width > height
  const isLandscape = screenWidth > screenHeight;
  // En tablets anchos limitar a 900px para que no se estire demasiado
  const effectiveW = Math.min(screenWidth, 900);
  const calCell = Math.floor((effectiveW - 32) / 7);

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

  const [calView, setCalView] = useState<CalView>('mes');
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [events, setEvents] = useState<CalEvent[]>([
    { id: '1', date: '2026-05-10', time: '10:00', endTime: '10:45', client: 'Adrián Gil',   barber: 'Marcos',   service: 'Corte a Medida',          status: 'confirmed' },
    { id: '2', date: '2026-05-10', time: '11:30', endTime: '12:30', client: 'Iván Romero',   barber: 'Hugo', service: 'Urban Barber Experience',  status: 'pending'   },
    { id: '3', date: '2026-05-12', time: '10:00', endTime: '10:30', client: 'Leo Lara',  barber: 'Marcos',   service: 'Corte Clásico',            status: 'pending'   },
    { id: '4', date: '2026-05-14', time: '16:00', endTime: '17:00', client: 'Nil Prats',   barber: 'Hugo', service: 'Ritual de Barba',          status: 'confirmed' },
  ]);
  const [modal, setModal] = useState(false);
  const [newTime,    setNewTime]    = useState('');
  const [newEndTime, setNewEndTime] = useState('');
  const [newClient,  setNewClient]  = useState('');
  const [newBarber,  setNewBarber]  = useState<'Marcos' | 'Hugo'>('Marcos');
  const [newService, setNewService] = useState('');
  const [newSvcOpen, setNewSvcOpen] = useState(false);
  const [calBarberFilter, setCalBarberFilter] = useState<'Todos' | 'Marcos' | 'Hugo'>('Todos');
  const [calCancelModal,  setCalCancelModal]  = useState(false);
  const [calCancelId,     setCalCancelId]     = useState<string | null>(null);
  const [calCancelReason, setCalCancelReason] = useState('');
  const [calDelayModal,   setCalDelayModal]   = useState(false);
  const [calDelayId,      setCalDelayId]      = useState<string | null>(null);
  const [calDelayDate,    setCalDelayDate]    = useState('');
  const [calDelayTime,    setCalDelayTime]    = useState('');
  const [eventDetailModal, setEventDetailModal] = useState(false);
  const [eventDetailId,    setEventDetailId]    = useState<string | null>(null);

  const prevMonth = () => { if (month === 1) { setMonth(12); setYear(y => y-1); } else setMonth(m => m-1); };
  const nextMonth = () => { if (month === 12) { setMonth(1); setYear(y => y+1); } else setMonth(m => m+1); };

  const firstDayRaw = new Date(year, month - 1, 1).getDay();
  const firstDayMon = firstDayRaw === 0 ? 6 : firstDayRaw - 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDayMon).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const dayStr = (d: number) => `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

  const addEvent = () => {
    if (!selectedDate || !newTime || !newClient) return;
    const svcName = newService || 'Corte';
    const ev: CalEvent = {
      id: Date.now().toString(),
      date: selectedDate, time: newTime, endTime: newEndTime || '',
      client: newClient, barber: newBarber, service: svcName,
      status: 'pending',
    };
    setEvents(prev => [...prev, ev]);
    notifyAdminNewBooking({ client: newClient, date: selectedDate, time: newTime, service: svcName, barber: newBarber }).catch(() => {});
    scheduleAdminDailyDigest({ date: selectedDate, totalAppts: events.filter(e => e.date === selectedDate).length + 1 }).catch(() => {});
    setNewTime(''); setNewEndTime(''); setNewClient(''); setNewService(''); setNewSvcOpen(false);
    setModal(false);
  };

  const deleteEvent = (id: string) => {
    setCalCancelId(id);
    setCalCancelReason('');
    setCalCancelModal(true);
  };

  const confirmCalCancel = () => {
    if (!calCancelId) return;
    const ev = events.find(e => e.id === calCancelId);
    setEvents(prev => prev.filter(e => e.id !== calCancelId));
    if (ev) {
      notifyAdminBookingCancelled({ client: ev.client, date: ev.date, time: ev.time, service: ev.service, barber: ev.barber, reason: calCancelReason }).catch(() => {});
      notifyUserBookingCancelled({ date: ev.date, time: ev.time, service: ev.service }).catch(() => {});
    }
    setCalCancelModal(false);
  };

  const confirmCalDelay = () => {
    if (!calDelayId || !calDelayDate.trim()) return;
    const ev = events.find(e => e.id === calDelayId);
    const newT = calDelayTime || ev?.time || '';
    setEvents(prev => prev.map(e => e.id === calDelayId
      ? { ...e, date: calDelayDate, time: newT, status: 'confirmed' as const }
      : e
    ));
    if (ev) {
      notifyAdminBookingDelayed({ client: ev.client, oldTime: ev.time, newDate: calDelayDate, newTime: newT, service: ev.service }).catch(() => {});
      notifyUserBookingDelayed({ oldDate: ev.date, oldTime: ev.time, newDate: calDelayDate, newTime: newT, service: ev.service }).catch(() => {});
    }
    setCalDelayModal(false);
  };

  const confirmEvent = (id: string) => {
    const ev = events.find(e => e.id === id);
    setEvents(prev => prev.map(e => e.id === id ? { ...e, status: 'confirmed' as const } : e));
    if (ev) notifyAdminBookingConfirmed({ client: ev.client, time: ev.time, service: ev.service, barber: ev.barber }).catch(() => {});
  };

  // Week helpers
  const getWeekDates = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDay();
    const mon = new Date(d);
    mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    return Array.from({ length: 7 }, (_, i) => {
      const dd = new Date(mon);
      dd.setDate(mon.getDate() + i);
      return `${dd.getFullYear()}-${String(dd.getMonth()+1).padStart(2,'0')}-${String(dd.getDate()).padStart(2,'0')}`;
    });
  };

  const weekDates = getWeekDates(selectedDate);

  // Prev/next day
  const changeDay = (delta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  };

  const formatDisplayDate = (ds: string) => {
    const [y, m, d] = ds.split('-');
    return `${d}/${m}/${y}`;
  };

  const EventRowItem = ({ ev }: { ev: CalEvent }) => {
    const borderColor = CAL_STATUS_COLOR[ev.status] || Colors.brownLight;
    const isActive = ev.status !== 'done';
    return (
      <View style={[cal.eventRow, { borderLeftColor: borderColor }]}>
        {/* Tiempo + punto estado */}
        <View style={cal.eventTime}>
          <Text style={cal.eventTimeTxt}>{ev.time}</Text>
          {ev.endTime ? <Text style={cal.eventTimeEnd}>{ev.endTime}</Text> : null}
          <View style={[cal.statusDot, { backgroundColor: borderColor }]} />
        </View>
        {/* Info */}
        <View style={cal.eventInfo}>
          <Text style={cal.eventClient}>{ev.client}</Text>
          <Text style={cal.eventMeta}>{ev.service}  ·  {ev.barber}</Text>
          {/* Botones de acción — siempre visibles con etiqueta */}
          <View style={cal.eventBtnRow}>
            {ev.status === 'pending' && (
              <TouchableOpacity style={[cal.evBtn, cal.evBtnGreen]} onPress={() => confirmEvent(ev.id)} activeOpacity={0.8}>
                <FontAwesome5 name="check" size={9} color="#fff" />
                <Text style={[cal.evBtnTxt, { color: '#fff' }]}>Confirmar</Text>
              </TouchableOpacity>
            )}
            {isActive && (
              <TouchableOpacity style={[cal.evBtn, cal.evBtnPurple]} onPress={() => { setCalDelayId(ev.id); setCalDelayDate(''); setCalDelayTime(ev.time); setCalDelayModal(true); }} activeOpacity={0.8}>
                <FontAwesome5 name="clock" size={9} color="#7B1FA2" />
                <Text style={[cal.evBtnTxt, { color: '#7B1FA2' }]}>Aplazar</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={cal.evBtn} onPress={() => Linking.openURL(`tel:`)} activeOpacity={0.8}>
              <FontAwesome5 name="phone" size={9} color={Colors.brownDark} />
              <Text style={cal.evBtnTxt}>Llamar</Text>
            </TouchableOpacity>
            {isActive && (
              <TouchableOpacity style={[cal.evBtn, cal.evBtnRed]} onPress={() => deleteEvent(ev.id)} activeOpacity={0.8}>
                <FontAwesome5 name="times" size={9} color="#C62828" />
                <Text style={[cal.evBtnTxt, { color: '#C62828' }]}>Cancelar</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Filtered events by barber
  const visibleEvents = calBarberFilter === 'Todos' ? events : events.filter(e => e.barber === calBarberFilter);

  // View pill switcher + barber filter + add button
  const ViewPills = () => (
    <View style={cal.topBar}>
      <View style={cal.viewPillRow}>
        {(['dia', 'semana', 'mes', 'año'] as CalView[]).map(v => (
          <TouchableOpacity
            key={v}
            style={[cal.viewPill, calView === v && cal.viewPillActive]}
            onPress={() => setCalView(v)}
            activeOpacity={0.8}
          >
            <Text style={[cal.viewPillTxt, calView === v && cal.viewPillTxtActive]}>
              {v === 'dia' ? 'DÍA' : v === 'semana' ? 'SEMANA' : v === 'mes' ? 'MES' : 'AÑO'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={cal.calToolbar}>
        <View style={cal.calBarberRow}>
          {(['Todos', 'Marcos', 'Hugo'] as const).map(b => (
            <TouchableOpacity
              key={b}
              style={[cal.calBarberChip, calBarberFilter === b && cal.calBarberChipActive]}
              onPress={() => setCalBarberFilter(b)}
              activeOpacity={0.8}
            >
              {b !== 'Todos' && <Image source={{ uri: BARBER_IMGS[b] }} style={cal.calBarberImg} />}
              <Text style={[cal.calBarberTxt, calBarberFilter === b && cal.calBarberTxtActive]}>{b}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={cal.addBtnTop} onPress={() => setModal(true)} activeOpacity={0.85}>
          <FontAwesome5 name="plus" size={11} color="#fff" />
          <Text style={cal.addBtnTopTxt}>Añadir cita</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ── Shared time-grid helper ──────────────────────────────────
  // cols: array of date strings to display; timeColW: px for hour column
  const TimeGrid = ({ cols, timeColW }: { cols: string[]; timeColW: number }) => {
    const GRID_START = 8;
    const GRID_END   = 21;
    const HOUR_H     = 60;
    const gridH      = (GRID_END - GRID_START) * HOUR_H;
    const hours      = Array.from({ length: GRID_END - GRID_START }, (_, i) => GRID_START + i);
    const colW       = (effectiveW - timeColW - 1) / cols.length;

    const toMins  = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
    const evTop   = (t: string) => ((toMins(t) - GRID_START * 60) / 60) * HOUR_H;
    const evH     = (t: string, et: string) => ((et ? Math.max(toMins(et) - toMins(t), 20) : 45) / 60) * HOUR_H;

    return (
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row' }}>
          {/* Hour labels */}
          <View style={{ width: timeColW, borderRightWidth: 1, borderRightColor: Colors.border }}>
            {hours.map(h => (
              <View key={h} style={{ height: HOUR_H, justifyContent: 'flex-start', alignItems: 'flex-end', paddingRight: 6, paddingTop: 3, borderTopWidth: 1, borderTopColor: Colors.border + '55' }}>
                <Text style={cal.wgHourTxt}>{String(h).padStart(2,'0')}:00</Text>
              </View>
            ))}
          </View>

          {/* Day columns */}
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {cols.map((ds) => {
              const dayEvts = visibleEvents.filter(e => e.date === ds);
              return (
                <View key={ds} style={{ width: colW, height: gridH, borderRightWidth: 1, borderRightColor: Colors.border + '55', position: 'relative' }}>
                  {hours.map(h => (
                    <TouchableOpacity
                      key={h}
                      style={{ position: 'absolute', top: (h - GRID_START) * HOUR_H, left: 0, right: 0, height: HOUR_H, borderTopWidth: 1, borderTopColor: Colors.border + '40' }}
                      activeOpacity={0.25}
                      onPress={() => {
                        setSelectedDate(ds);
                        setNewTime(`${String(h).padStart(2,'0')}:00`);
                        setNewEndTime(`${String(h + 1).padStart(2,'0')}:00`);
                        setModal(true);
                      }}
                    />
                  ))}
                  {dayEvts.map(ev => {
                    const top    = evTop(ev.time);
                    const height = evH(ev.time, ev.endTime);
                    const color  = CAL_STATUS_COLOR[ev.status] || Colors.brownDark;
                    if (top < 0 || top > gridH) return null;
                    return (
                      <TouchableOpacity
                        key={ev.id}
                        style={[cal.wgEvent, { top, height, backgroundColor: color + '28', borderLeftColor: color, width: colW - 6, left: 2 }]}
                        activeOpacity={0.8}
                        onPress={() => { setEventDetailId(ev.id); setEventDetailModal(true); }}
                      >
                        <Text style={[cal.wgEvtTime, { color }]}>{ev.time}</Text>
                        <Text style={cal.wgEvtClient} numberOfLines={1}>{ev.client}</Text>
                        {height > 42 && <Text style={cal.wgEvtSvc} numberOfLines={1}>{ev.service}</Text>}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    );
  };

  // DÍA view — time-grid con 1 columna
  const DayView = () => (
    <View style={{ flex: 1 }}>
      <View style={cal.dayNavRow}>
        <TouchableOpacity onPress={() => changeDay(-1)} style={cal.navBtn}>
          <FontAwesome5 name="chevron-left" size={13} color={Colors.brownDark} />
        </TouchableOpacity>
        <Text style={cal.navTitle}>{formatDisplayDate(selectedDate)}</Text>
        <TouchableOpacity onPress={() => changeDay(1)} style={cal.navBtn}>
          <FontAwesome5 name="chevron-right" size={13} color={Colors.brownDark} />
        </TouchableOpacity>
      </View>
      <TimeGrid cols={[selectedDate]} timeColW={48} />
    </View>
  );

  // SEMANA view — time-grid, 5 cols portrait / 7 landscape
  const WeekView = () => {
    const TIME_COL_W = 48;
    // isLandscape ya calculado en el scope de AdminCalendar (width > height)
    const visibleDays = isLandscape ? weekDates : weekDates.slice(0, 5);
    const colW = (effectiveW - TIME_COL_W - 1) / visibleDays.length;

    return (
      <View style={{ flex: 1 }}>
        {/* Nav */}
        <View style={cal.navRow}>
          <TouchableOpacity onPress={() => changeDay(-7)} style={cal.navBtn}>
            <FontAwesome5 name="chevron-left" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
          <Text style={cal.navTitle}>
            {formatDisplayDate(visibleDays[0])} – {formatDisplayDate(visibleDays[visibleDays.length - 1])}
          </Text>
          <TouchableOpacity onPress={() => changeDay(7)} style={cal.navBtn}>
            <FontAwesome5 name="chevron-right" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
        </View>

        {/* Day headers */}
        <View style={[cal.weekHeaderRow, { paddingLeft: TIME_COL_W }]}>
          {visibleDays.map((ds, i) => {
            const isToday = ds === todayStr;
            const dayNum  = ds.split('-')[2];
            const dayIdx  = isLandscape ? i : i;
            return (
              <TouchableOpacity
                key={ds}
                style={[{ width: colW, alignItems: 'center', paddingVertical: 5, borderRadius: 8 }, isToday && { backgroundColor: Colors.brownDark }]}
                onPress={() => { setSelectedDate(ds); setCalView('dia'); }}
                activeOpacity={0.75}
              >
                <Text style={[cal.weekHeaderDay, isToday && { color: '#fff' }]}>{DAYS_ES[dayIdx]}</Text>
                <Text style={[cal.weekHeaderNum, isToday && { color: '#fff' }]}>{dayNum}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TimeGrid cols={visibleDays} timeColW={TIME_COL_W} />
      </View>
    );
  };

  // MES view (existing)
  const MonthView = () => (
    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 0 }}>
      <View style={cal.navRow}>
        <TouchableOpacity onPress={prevMonth} style={cal.navBtn}>
          <FontAwesome5 name="chevron-left" size={13} color={Colors.brownDark} />
        </TouchableOpacity>
        <Text style={cal.navTitle}>{MONTH_ES[month-1].toUpperCase()} {year}</Text>
        <TouchableOpacity onPress={nextMonth} style={cal.navBtn}>
          <FontAwesome5 name="chevron-right" size={13} color={Colors.brownDark} />
        </TouchableOpacity>
      </View>
      <View style={cal.dayNames}>
        {DAYS_ES.map(d => <Text key={d} style={[cal.dayName, { width: calCell }]}>{d}</Text>)}
      </View>
      <View style={cal.grid}>
        {cells.map((day, idx) => {
          if (day === null) return <View key={`e${idx}`} style={[cal.cell, { width: calCell, height: calCell + 4 }]} />;
          const ds        = dayStr(day);
          const dayEvts   = visibleEvents.filter(e => e.date === ds);
          const hasPending   = dayEvts.some(e => e.status === 'pending');
          const hasConfirmed = dayEvts.some(e => e.status === 'confirmed');
          const isToday = ds === todayStr;
          const isSel   = selectedDate === ds;
          return (
            <TouchableOpacity
              key={ds}
              style={[cal.cell, { width: calCell, height: calCell + 4 }, isToday && cal.cellToday, isSel && cal.cellSel]}
              onPress={() => setSelectedDate(isSel ? todayStr : ds)}
              activeOpacity={0.75}
            >
              <Text style={[cal.cellNum, isToday && cal.cellNumToday, isSel && cal.cellNumSel]}>{day}</Text>
              {(hasPending || hasConfirmed) && (
                <View style={cal.dotsRow}>
                  {hasPending   && <View style={[cal.dot, { backgroundColor: isSel ? '#FFF' : Colors.amber }]} />}
                  {hasConfirmed && <View style={[cal.dot, { backgroundColor: isSel ? '#FFF' : '#2D7A4F' }]} />}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      {selectedDate && (
        <View style={cal.daySection}>
          <Text style={cal.daySectionTitle}>{selectedDate.split('-').reverse().join('/')} · {visibleEvents.filter(e => e.date === selectedDate).length} cita{visibleEvents.filter(e => e.date === selectedDate).length !== 1 ? 's' : ''}</Text>
          {visibleEvents.filter(e => e.date === selectedDate).length === 0 ? (
            <View style={cal.emptyDay}><Text style={cal.emptyDayTxt}>Sin citas este día</Text></View>
          ) : (
            visibleEvents.filter(e => e.date === selectedDate).sort((a,b) => a.time.localeCompare(b.time)).map(ev => (
              <EventRowItem key={ev.id} ev={ev} />
            ))
          )}
        </View>
      )}
    </ScrollView>
  );

  // AÑO view
  const YearView = () => {
    const cols = isLandscape ? 4 : 3;
    const eventCountByMonth = MONTH_ES.map((_, mi) => {
      const m = String(mi + 1).padStart(2, '0');
      return visibleEvents.filter(e => e.date.startsWith(`${year}-${m}`)).length;
    });
    const rows: number[][] = [];
    for (let i = 0; i < 12; i += cols) rows.push(MONTH_ES.slice(i, i + cols).map((_, k) => i + k));
    return (
      <ScrollView style={{ flex: 1, backgroundColor: Colors.cream }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={cal.navRow}>
          <TouchableOpacity onPress={() => setYear(y => y-1)} style={cal.navBtn}>
            <FontAwesome5 name="chevron-left" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
          <Text style={cal.navTitle}>{year}</Text>
          <TouchableOpacity onPress={() => setYear(y => y+1)} style={cal.navBtn}>
            <FontAwesome5 name="chevron-right" size={13} color={Colors.brownDark} />
          </TouchableOpacity>
        </View>
        <View style={{ paddingHorizontal: 16, paddingTop: 16, gap: 10 }}>
          {rows.map((row, ri) => (
            <View key={ri} style={{ flexDirection: 'row', gap: 10 }}>
              {row.map(mi => (
                <TouchableOpacity
                  key={mi}
                  style={[cal.yearTile, { flex: 1 }]}
                  onPress={() => { setMonth(mi + 1); setCalView('mes'); }}
                  activeOpacity={0.75}
                >
                  <Text style={cal.yearTileMonth}>{MONTH_ES[mi].slice(0, 3).toUpperCase()}</Text>
                  <Text style={cal.yearTileCount}>{eventCountByMonth[mi]}</Text>
                  <Text style={cal.yearTileSub}>citas</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    );
  };

  return (
    <View style={{ flex: 1, alignItems: screenWidth > 900 ? 'center' : undefined }}>
      <View style={{ width: '100%', maxWidth: 900, flex: 1 }}>
      <ViewPills />
      {calView === 'dia'    && <DayView />}
      {calView === 'semana' && <WeekView />}
      {calView === 'mes'    && <MonthView />}
      {calView === 'año'    && <YearView />}

      {/* Modal — Detalle/edición de evento del calendario */}
      {(() => {
        const ev = events.find(e => e.id === eventDetailId);
        const stColor = ev ? (CAL_STATUS_COLOR[ev.status] || Colors.brownDark) : Colors.brownDark;
        const statusLabel: Record<string, string> = { pending: 'PENDIENTE', confirmed: 'CONFIRMADA', cancelled: 'CANCELADA', done: 'COMPLETADA' };
        const isActive = ev && (ev.status === 'pending' || ev.status === 'confirmed');
        return (
          <Modal visible={eventDetailModal} transparent animationType="slide">
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
              <TouchableOpacity style={cal.modalOverlay} activeOpacity={1} onPress={() => setEventDetailModal(false)} />
              <View style={{ backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28 }}>
                {/* Header strip */}
                <View style={{ backgroundColor: stColor + '18', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: Colors.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <FontAwesome5 name="calendar-check" size={15} color={stColor} />
                      <Text style={{ fontSize: 18, fontWeight: '900', color: Colors.brownDark }}>{ev?.client ?? ''}</Text>
                    </View>
                    <View style={{ backgroundColor: stColor + '28', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: stColor, letterSpacing: 1 }}>{ev ? statusLabel[ev.status] : ''}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, color: Colors.brownMid, marginTop: 2 }}>{ev?.service ?? ''}</Text>
                </View>
                {/* Info rows */}
                <View style={{ padding: 20, gap: 14 }}>
                  {/* Horario */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: Colors.teal + '22', alignItems: 'center', justifyContent: 'center' }}>
                      <FontAwesome5 name="clock" size={14} color={Colors.teal} />
                    </View>
                    <View>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Horario</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: Colors.brownDark, marginTop: 1 }}>
                        {ev?.time ?? ''}{ev?.endTime ? ` → ${ev.endTime}` : ''}
                      </Text>
                    </View>
                  </View>
                  {/* Barbero */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: Colors.amber + '22', alignItems: 'center', justifyContent: 'center' }}>
                      <FontAwesome5 name="cut" size={14} color={Colors.amber} />
                    </View>
                    <View>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Barbero</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: Colors.brownDark, marginTop: 1 }}>{ev?.barber ?? ''}</Text>
                    </View>
                  </View>
                  {/* Fecha */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: Colors.brownDark + '12', alignItems: 'center', justifyContent: 'center' }}>
                      <FontAwesome5 name="calendar-alt" size={14} color={Colors.brownDark} />
                    </View>
                    <View>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Fecha</Text>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: Colors.brownDark, marginTop: 1 }}>{ev?.date.split('-').reverse().join('/') ?? ''}</Text>
                    </View>
                  </View>
                </View>
                {/* Action buttons */}
                <View style={{ paddingHorizontal: 20, gap: 10 }}>
                  {isActive && ev?.status === 'pending' && (
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#1B5E20', borderRadius: 12, paddingVertical: 14 }}
                      onPress={() => { confirmEvent(ev!.id); setEventDetailModal(false); }}
                      activeOpacity={0.85}
                    >
                      <FontAwesome5 name="check" size={13} color="#fff" />
                      <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>Confirmar cita</Text>
                    </TouchableOpacity>
                  )}
                  {isActive && (
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#7B1FA2', borderRadius: 12, paddingVertical: 14 }}
                      onPress={() => {
                        setEventDetailModal(false);
                        setCalDelayId(ev!.id);
                        setCalDelayDate('');
                        setCalDelayTime(ev!.time);
                        setCalDelayModal(true);
                      }}
                      activeOpacity={0.85}
                    >
                      <FontAwesome5 name="clock" size={13} color="#fff" />
                      <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>Aplazar cita</Text>
                    </TouchableOpacity>
                  )}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 13, borderWidth: 1.5, borderColor: Colors.brownDark }}
                      onPress={() => { setEventDetailModal(false); Linking.openURL('tel:'); }}
                      activeOpacity={0.8}
                    >
                      <FontAwesome5 name="phone" size={12} color={Colors.brownDark} />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: Colors.brownDark }}>Llamar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingVertical: 13, borderWidth: 1.5, borderColor: '#FFCDD2', backgroundColor: '#FFF5F5' }}
                      onPress={() => { setEventDetailModal(false); deleteEvent(ev!.id); }}
                      activeOpacity={0.8}
                    >
                      <FontAwesome5 name="times" size={12} color="#C62828" />
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#C62828' }}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        );
      })()}

      {/* Modal nueva cita */}
      <Modal visible={modal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={cal.modalOverlay} activeOpacity={1} onPress={() => { setModal(false); setNewSvcOpen(false); }} />
          <ScrollView style={cal.modalCard} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            <Text style={cal.modalTitle}>Nueva cita · {selectedDate?.split('-').reverse().join('/')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 0 }}>
              <TextInput style={[cal.mInput, { flex: 1 }]} placeholder="Inicio (ej. 10:30)" placeholderTextColor={Colors.brownLight}
                value={newTime} onChangeText={setNewTime} />
              <TextInput style={[cal.mInput, { flex: 1 }]} placeholder="Fin (ej. 11:15)" placeholderTextColor={Colors.brownLight}
                value={newEndTime} onChangeText={setNewEndTime} />
            </View>
            <TextInput style={cal.mInput} placeholder="Nombre del cliente" placeholderTextColor={Colors.brownLight}
              value={newClient} onChangeText={setNewClient} />

            {/* Servicio — desplegable */}
            <TouchableOpacity
              style={[cal.mInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              onPress={() => setNewSvcOpen(v => !v)}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 15, color: newService ? Colors.brownDark : Colors.brownLight }}>
                {newService || 'Selecciona un servicio'}
              </Text>
              <FontAwesome5 name={newSvcOpen ? 'chevron-up' : 'chevron-down'} size={11} color={Colors.brownMid} />
            </TouchableOpacity>
            {newSvcOpen && (
              <ScrollView style={cal.svcDropMenu} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {INITIAL_SERVICES.map(svc => (
                  <TouchableOpacity
                    key={svc.id}
                    style={[cal.svcDropItem, newService === svc.name && cal.svcDropItemActive]}
                    onPress={() => { setNewService(svc.name); setNewSvcOpen(false); }}
                    activeOpacity={0.8}
                  >
                    <Text style={[cal.svcDropTxt, newService === svc.name && cal.svcDropTxtActive]} numberOfLines={1}>{svc.name}</Text>
                    <Text style={[cal.svcDropPrice, newService === svc.name && { color: '#fff' }]}>{svc.price}€</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={cal.barberPicker}>
              {(['Marcos', 'Hugo'] as const).map(b => (
                <TouchableOpacity key={b} style={[cal.barberChip, newBarber === b && cal.barberChipActive]} onPress={() => setNewBarber(b)} activeOpacity={0.8}>
                  <Image source={{ uri: BARBER_IMGS[b] }} style={cal.barberChipImg} />
                  <Text style={[cal.barberChipTxt, newBarber === b && cal.barberChipTxtActive]}>{b}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={cal.mConfirm} onPress={addEvent} activeOpacity={0.85}>
              <Text style={cal.mConfirmTxt}>AÑADIR AL CALENDARIO</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal — Aplazar cita del calendario */}
      <Modal visible={calDelayModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={cal.modalOverlay} activeOpacity={1} onPress={() => setCalDelayModal(false)} />
          <View style={{ backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <FontAwesome5 name="clock" size={17} color="#7B1FA2" />
              <Text style={{ fontSize: 17, fontWeight: '900', color: '#7B1FA2' }}>Aplazar cita</Text>
            </View>
            <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Nueva fecha (YYYY-MM-DD)</Text>
            <TextInput
              style={{ backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark }}
              placeholder="2026-05-20"
              placeholderTextColor={Colors.brownLight}
              value={calDelayDate}
              onChangeText={setCalDelayDate}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
            />
            <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Nueva hora</Text>
            <TextInput
              style={{ backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark }}
              placeholder="10:00"
              placeholderTextColor={Colors.brownLight}
              value={calDelayTime}
              onChangeText={setCalDelayTime}
              keyboardType="numbers-and-punctuation"
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity style={{ flex: 1, paddingVertical: 14, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' }} onPress={() => setCalDelayModal(false)} activeOpacity={0.8}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.brownMid }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#7B1FA2', borderRadius: 10, paddingVertical: 14 }} onPress={confirmCalDelay} activeOpacity={0.85}>
                <FontAwesome5 name="clock" size={13} color="#fff" />
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>Aplazar cita</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal — Cancelar cita del calendario */}
      <Modal visible={calCancelModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={cal.modalOverlay} activeOpacity={1} onPress={() => setCalCancelModal(false)} />
          <View style={{ backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <FontAwesome5 name="times-circle" size={18} color="#C62828" />
              <Text style={{ fontSize: 17, fontWeight: '900', color: '#C62828' }}>Cancelar cita</Text>
            </View>
            <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' }}>Motivo de cancelación</Text>
            <TextInput
              style={{ backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark, minHeight: 90, textAlignVertical: 'top' }}
              placeholder="Ej: el cliente no se presentó, cambio de horario…"
              placeholderTextColor={Colors.brownLight}
              value={calCancelReason}
              onChangeText={setCalCancelReason}
              multiline
              autoCapitalize="sentences"
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity style={{ flex: 1, paddingVertical: 14, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' }} onPress={() => setCalCancelModal(false)} activeOpacity={0.8}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.brownMid }}>Volver</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#C62828', borderRadius: 10, paddingVertical: 14 }} onPress={confirmCalCancel} activeOpacity={0.85}>
                <FontAwesome5 name="times" size={13} color="#fff" />
                <Text style={{ fontSize: 14, fontWeight: '900', color: '#fff' }}>Cancelar cita</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      </View>
    </View>
  );
}

const cal = StyleSheet.create({
  topBar: { backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  viewPillRow: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 10, paddingBottom: 6, gap: 8, justifyContent: 'center' },
  viewPill: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 16, backgroundColor: Colors.cream },
  viewPillActive: { backgroundColor: Colors.brownDark },
  viewPillTxt: { fontSize: 11, fontWeight: '800', color: Colors.brownMid, letterSpacing: 1 },
  viewPillTxtActive: { color: '#fff' },
  calToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 10, gap: 8, flexWrap: 'wrap' },
  calBarberRow: { flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap' },
  calBarberChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 14, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.border, gap: 5 },
  calBarberChipActive: { backgroundColor: Colors.brownDark, borderColor: Colors.brownDark },
  calBarberImg: { width: 18, height: 18, borderRadius: 9 },
  calBarberTxt: { fontSize: 11, fontWeight: '700', color: Colors.brownMid },
  calBarberTxtActive: { color: '#fff' },
  addBtnTop: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.brownDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, gap: 5 },
  addBtnTopTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },

  navRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  navBtn:  { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  navTitle: { fontSize: 14, fontWeight: '900', color: Colors.brownDark, letterSpacing: 1 },
  dayNavRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },

  dayNames: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: Colors.white },
  dayName:  { textAlign: 'center', fontSize: 10, fontWeight: '700', color: Colors.brownLight },
  grid:     { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, backgroundColor: Colors.white, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  cell:     { alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginVertical: 2 },
  cellToday: { backgroundColor: Colors.teal + '55' },
  cellSel:   { backgroundColor: Colors.brownDark },
  cellNum:      { fontSize: 13, color: Colors.brownMid, fontWeight: '600' },
  cellNumToday: { color: Colors.brownDark, fontWeight: '900' },
  cellNumSel:   { color: Colors.white, fontWeight: '900' },
  dotsRow: { flexDirection: 'row', gap: 3, marginTop: 2 },
  dot:     { width: 5, height: 5, borderRadius: 3 },

  weekHeaderRow: { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 8, paddingHorizontal: 4 },
  weekHeaderCell: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 8 },
  weekHeaderCellToday: { backgroundColor: Colors.brownDark },
  weekHeaderDay: { fontSize: 9, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1 },
  weekHeaderDayToday: { color: '#fff' },
  weekHeaderNum: { fontSize: 14, fontWeight: '900', color: Colors.brownDark, marginTop: 2 },
  weekHeaderNumToday: { color: '#fff' },
  weekEvtDate: { fontSize: 10, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, marginBottom: 4, marginTop: 4 },

  yearTile: { backgroundColor: Colors.white, borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  yearTileMonth: { fontSize: 11, fontWeight: '900', color: Colors.brownDark, letterSpacing: 1, marginBottom: 6 },
  yearTileCount: { fontSize: 24, fontWeight: '900', color: Colors.amber },
  yearTileSub:   { fontSize: 9, color: Colors.brownLight, fontWeight: '600', marginTop: 2 },

  daySection:     { margin: 16 },
  daySectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  daySectionTitle: { fontSize: 15, fontWeight: '800', color: Colors.brownDark },
  addBtn:  { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.brownDark, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  addBtnTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  emptyDay:    { padding: 20, alignItems: 'center', backgroundColor: Colors.white, borderRadius: 10, borderWidth: 1, borderColor: Colors.border },
  emptyDayTxt: { color: Colors.brownLight, fontSize: 13 },
  eventRow:   { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.white, borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 3, overflow: 'hidden' },
  eventTime:  { width: 54, marginRight: 12, alignItems: 'center', gap: 2 },
  eventTimeTxt: { fontSize: 13, fontWeight: '800', color: Colors.brownDark },
  eventTimeEnd: { fontSize: 10, fontWeight: '600', color: Colors.brownLight },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  eventInfo:  { flex: 1 },
  eventClient: { fontSize: 13, fontWeight: '700', color: Colors.brownDark, marginBottom: 2 },
  eventMeta:   { fontSize: 11, color: Colors.brownLight },
  eventActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  confirmBtn:  { width: 26, height: 26, borderRadius: 13, backgroundColor: '#2D7A4F', alignItems: 'center', justifyContent: 'center' },
  callBtn:     { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: Colors.brownDark, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },
  delayBtn:    { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#CE93D8', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },
  deleteBtn:   { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#FFCDD2', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },

  eventBtnRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  evBtn:        { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.cream },
  evBtnTxt:     { fontSize: 10, fontWeight: '800', color: Colors.brownDark },
  evBtnGreen:   { borderColor: '#A5D6A7', backgroundColor: '#2D7A4F' },
  evBtnPurple:  { borderColor: '#CE93D8', backgroundColor: '#F3E5F5' },
  evBtnRed:     { borderColor: '#FFCDD2', backgroundColor: '#FFF5F5' },

  svcDropMenu:      { backgroundColor: Colors.white, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden', marginTop: -2, maxHeight: 220 },
  svcDropItem:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: Colors.border },
  svcDropItemActive:{ backgroundColor: Colors.brownDark },
  svcDropTxt:       { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.brownDark },
  svcDropTxtActive: { color: '#fff' },
  svcDropPrice:     { fontSize: 13, fontWeight: '800', color: Colors.amber, marginLeft: 8 },

  wgHourTxt:   { fontSize: 9, fontWeight: '700', color: Colors.brownLight, letterSpacing: 0.5 },
  wgEvent:     { position: 'absolute', borderLeftWidth: 3, borderRadius: 4, padding: 3, overflow: 'hidden' },
  wgEvtTime:   { fontSize: 9, fontWeight: '800' },
  wgEvtClient: { fontSize: 10, fontWeight: '700', color: Colors.brownDark },
  wgEvtSvc:    { fontSize: 9, color: Colors.brownLight },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalCard: {
    backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: Platform.OS === 'ios' ? 36 : 20, gap: 10,
    maxHeight: '85%',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: Colors.brownDark, marginBottom: 4 },
  mInput: {
    backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13,
    borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark,
  },
  barberPicker: { flexDirection: 'row', gap: 10 },
  barberChip:   { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.border, gap: 8 },
  barberChipActive: { borderColor: Colors.brownDark, backgroundColor: '#FAF7F2' },
  barberChipImg:    { width: 30, height: 30, borderRadius: 15 },
  barberChipTxt:    { fontSize: 13, fontWeight: '700', color: Colors.brownMid },
  barberChipTxtActive: { color: Colors.brownDark },
  mConfirm:    { backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  mConfirmTxt: { fontSize: 14, fontWeight: '900', color: '#000', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// BLOG ADMIN
// ─────────────────────────────────────────────────────────────
type BlogPost = { id: string; title: string; body: string; imageUrl: string; date: string; published: boolean };

function BlogAdmin() {
  const [posts, setPosts] = useState<BlogPost[]>([
    { id: '1', title: 'Tendencias de corte primavera 2026', body: 'Este año los fades limpios...', imageUrl: 'https://images.unsplash.com/photo-1520338661084-680395057c93?w=1200&q=70&auto=format&fit=crop', date: '05 May 2026', published: true },
    { id: '2', title: 'Cómo mantener tu barba en verano', body: 'El calor afecta al folículo...', imageUrl: 'https://images.unsplash.com/photo-1532710093739-9470acff878f?w=1200&q=70&auto=format&fit=crop', date: '28 Abr 2026', published: true },
    { id: '3', title: 'Cómo tener el mejor look del 2025', body: 'Descubre los cortes y estilos que marcarán tendencia este año...', imageUrl: 'https://images.unsplash.com/photo-1596728325488-58c87691e9af?w=800&q=70&auto=format&fit=crop', date: '15 Mar 2025', published: true },
  ]);
  const [mode, setMode] = useState<'list' | 'new' | 'edit'>('list');
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [title, setTitle]   = useState('');
  const [body, setBody]     = useState('');
  const [imgUrl, setImgUrl] = useState('');

  const openNew = () => { setTitle(''); setBody(''); setImgUrl(''); setEditing(null); setMode('new'); };
  const openEdit = (p: BlogPost) => { setTitle(p.title); setBody(p.body); setImgUrl(p.imageUrl); setEditing(p); setMode('edit'); };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso necesario', 'Necesitamos acceso a tu galería para subir imágenes.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        setImgUrl(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  const save = () => {
    if (!title.trim()) return;
    const today = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    if (mode === 'new') {
      setPosts(prev => [{ id: Date.now().toString(), title, body, imageUrl: imgUrl, date: today, published: true }, ...prev]);
    } else if (editing) {
      setPosts(prev => prev.map(p => p.id === editing.id ? { ...p, title, body, imageUrl: imgUrl } : p));
    }
    setMode('list');
  };

  const deletePost = (id: string) => {
    Alert.alert('Eliminar post', '¿Eliminar este artículo del blog?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => setPosts(prev => prev.filter(p => p.id !== id)) },
    ]);
  };

  const toggle = (id: string) => setPosts(prev => prev.map(p => p.id === id ? { ...p, published: !p.published } : p));

  if (mode === 'new' || mode === 'edit') {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Cabecera fija con Volver */}
        <View style={bl.editorBar}>
          <TouchableOpacity onPress={() => setMode('list')} style={bl.backBtn} activeOpacity={0.8}>
            <FontAwesome5 name="arrow-left" size={12} color={Colors.brownDark} />
            <Text style={bl.backTxt}>Volver</Text>
          </TouchableOpacity>
          <Text style={bl.editorTitle}>{mode === 'new' ? 'Nuevo post' : 'Editar post'}</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {/* Imagen */}
          <TouchableOpacity style={bl.imgPicker} onPress={pickImage} activeOpacity={0.85}>
            {imgUrl ? (
              <Image source={{ uri: imgUrl }} style={bl.imgPickerImg} resizeMode="cover" />
            ) : (
              <View style={bl.imgPickerEmpty}>
                <FontAwesome5 name="camera" size={26} color={Colors.borderDark} />
                <Text style={bl.imgPickerEmptyTxt}>Toca para subir foto</Text>
              </View>
            )}
            <View style={bl.imgPickerBadge}>
              <FontAwesome5 name="camera" size={11} color="#fff" />
              <Text style={bl.imgPickerBadgeTxt}>{imgUrl ? 'Cambiar' : 'Subir'}</Text>
            </View>
          </TouchableOpacity>

          {/* URL manual como alternativa */}
          <TextInput
            style={[bl.input, { marginTop: 8, marginBottom: 14 }]}
            placeholder="O pega una URL de imagen"
            placeholderTextColor={Colors.brownLight}
            value={imgUrl}
            onChangeText={setImgUrl}
            autoCapitalize="none"
          />

          <TextInput
            style={[bl.input, { marginBottom: 12 }]}
            placeholder="Título del artículo *"
            placeholderTextColor={Colors.brownLight}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={[bl.input, bl.textarea]}
            placeholder="Escribe el contenido del artículo..."
            placeholderTextColor={Colors.brownLight}
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={8}
            textAlignVertical="top"
          />
          <TouchableOpacity style={[bl.saveBtn, { marginTop: 14 }]} onPress={save} activeOpacity={0.85}>
            <FontAwesome5 name="check" size={14} color="#000" />
            <Text style={bl.saveBtnTxt}>{mode === 'new' ? 'PUBLICAR' : 'GUARDAR CAMBIOS'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={bl.listHead}>
          <Text style={bl.listTitle}>ARTÍCULOS DEL BLOG</Text>
          <TouchableOpacity style={bl.newBtn} onPress={openNew} activeOpacity={0.85}>
            <FontAwesome5 name="plus" size={11} color="#fff" />
            <Text style={bl.newBtnTxt}>Nuevo</Text>
          </TouchableOpacity>
        </View>
        {posts.map(p => (
          <View key={p.id} style={bl.card}>
            {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={bl.cardImg} resizeMode="cover" /> : null}
            <View style={bl.cardBody}>
              <Text style={bl.cardTitle} numberOfLines={2}>{p.title}</Text>
              <Text style={bl.cardDate}>{p.date}</Text>
              <Text style={bl.cardBody2} numberOfLines={2}>{p.body}</Text>
            </View>
            <View style={bl.cardActions}>
              <TouchableOpacity style={[bl.pubChip, !p.published && bl.pubChipOff]} onPress={() => toggle(p.id)} activeOpacity={0.8}>
                <Text style={[bl.pubChipTxt, !p.published && bl.pubChipTxtOff]}>{p.published ? 'Publicado' : 'Borrador'}</Text>
              </TouchableOpacity>
              <View style={bl.cardBtns}>
                <TouchableOpacity style={bl.editBtn} onPress={() => openEdit(p)} activeOpacity={0.8}>
                  <FontAwesome5 name="pen" size={11} color={Colors.brownDark} />
                </TouchableOpacity>
                <TouchableOpacity style={bl.delBtn} onPress={() => deletePost(p.id)} activeOpacity={0.8}>
                  <FontAwesome5 name="trash" size={11} color="#E53935" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const bl = StyleSheet.create({
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  listTitle: { fontSize: 11, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2 },
  newBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.brownDark, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  newBtnTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  card: { backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 12, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  cardImg: { width: '100%', height: 120 },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: Colors.brownDark, marginBottom: 4 },
  cardDate:  { fontSize: 11, color: Colors.brownLight, marginBottom: 6 },
  cardBody2: { fontSize: 12, color: Colors.brownMid, lineHeight: 18 },
  cardActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 14 },
  pubChip:     { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: Colors.teal + '55', borderRadius: 6 },
  pubChipOff:  { backgroundColor: Colors.cream },
  pubChipTxt:  { fontSize: 10, fontWeight: '800', color: Colors.brownDark },
  pubChipTxtOff: { color: Colors.brownLight },
  cardBtns: { flexDirection: 'row', gap: 8 },
  editBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: Colors.borderDark, alignItems: 'center', justifyContent: 'center' },
  delBtn:  { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: '#FFCDD2', alignItems: 'center', justifyContent: 'center' },
  editorBar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backTxt:  { fontSize: 13, fontWeight: '700', color: Colors.brownDark },
  editorTitle: { fontSize: 17, fontWeight: '900', color: Colors.brownDark, flex: 1 },
  previewImg: { width: '100%', height: 160, borderRadius: 10 },
  imgPicker: { width: '100%', height: 180, borderRadius: 12, overflow: 'hidden', backgroundColor: Colors.cream, borderWidth: 1.5, borderColor: Colors.border, borderStyle: 'dashed', position: 'relative' },
  imgPickerImg: { width: '100%', height: '100%' },
  imgPickerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  imgPickerEmptyTxt: { fontSize: 13, color: Colors.borderDark, fontWeight: '600' },
  imgPickerBadge: { position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Colors.brownDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  imgPickerBadgeTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  input: { backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 14, color: Colors.brownDark },
  textarea: { minHeight: 160, paddingTop: 13 },
  saveBtn: { backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 4 },
  saveBtnTxt: { fontSize: 14, fontWeight: '900', color: '#000', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// OBJETIVOS ADMIN — with edit functionality
// ─────────────────────────────────────────────────────────────
type Goal = { id: string; title: string; current: number; target: number; unit: string; color: string };

function GoalsAdmin() {
  const [goals, setGoals] = useState<Goal[]>([
    { id: '1', title: 'Ingresos mensuales',       current: 4200, target: 6000, unit: '€',         color: Colors.amber },
    { id: '2', title: 'Citas este mes',            current: 98,   target: 150,  unit: 'citas',     color: Colors.brownDark },
    { id: '3', title: 'Nuevos clientes',           current: 12,   target: 30,   unit: 'clientes',  color: '#2D7A4F' },
    { id: '4', title: 'Valoración media',          current: 49,   target: 50,   unit: '/5',        color: '#1565C0' },
    { id: '5', title: 'Clientes frecuentes (≥20)', current: 3,    target: 10,   unit: 'clientes',  color: Colors.amber },
  ]);
  const [modal, setModal]       = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [newTitle, setNewTitle]   = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newUnit, setNewUnit]     = useState('');
  const [newCurrent, setNewCurrent] = useState('');

  const openNew = () => {
    setEditingGoal(null);
    setNewTitle(''); setNewTarget(''); setNewUnit(''); setNewCurrent('');
    setModal(true);
  };

  const openEdit = (g: Goal) => {
    setEditingGoal(g);
    setNewTitle(g.title); setNewTarget(String(g.target)); setNewUnit(g.unit); setNewCurrent(String(g.current));
    setModal(true);
  };

  const saveGoal = () => {
    if (!newTitle || !newTarget) return;
    if (editingGoal) {
      setGoals(prev => prev.map(g => g.id === editingGoal.id ? {
        ...g, title: newTitle, target: parseFloat(newTarget), unit: newUnit || g.unit,
        current: newCurrent !== '' ? parseFloat(newCurrent) : g.current,
      } : g));
    } else {
      setGoals(prev => [...prev, {
        id: Date.now().toString(), title: newTitle,
        current: newCurrent !== '' ? parseFloat(newCurrent) : 0,
        target: parseFloat(newTarget), unit: newUnit || '', color: Colors.brownDark,
      }]);
    }
    setNewTitle(''); setNewTarget(''); setNewUnit(''); setNewCurrent('');
    setModal(false);
  };

  const deleteGoal = (id: string) => {
    Alert.alert('Eliminar objetivo', '¿Eliminar este objetivo?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => setGoals(prev => prev.filter(g => g.id !== id)) },
    ]);
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }} style={{ flex: 1 }}>
      <View style={go.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <FontAwesome5 name="bullseye" size={14} color={Colors.brownDark} />
          <Text style={go.headerTitle}>OBJETIVOS DEL NEGOCIO</Text>
        </View>
        <TouchableOpacity style={go.addBtn} onPress={openNew} activeOpacity={0.85}>
          <FontAwesome5 name="plus" size={11} color="#fff" />
          <Text style={go.addBtnTxt}>Nuevo</Text>
        </TouchableOpacity>
      </View>

      {goals.map(g => {
        const pct = Math.min(g.current / g.target, 1);
        const display = g.id === '4' ? `${(g.current / 10).toFixed(1)}` : `${g.current}`;
        return (
          <View key={g.id} style={go.card}>
            <View style={go.cardTop}>
              <View style={[go.colorDot, { backgroundColor: g.color }]} />
              <Text style={go.cardTitle}>{g.title}</Text>
              <TouchableOpacity onPress={() => openEdit(g)} style={{ padding: 6 }} activeOpacity={0.7}>
                <FontAwesome5 name="pencil-alt" size={12} color={Colors.brownMid} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deleteGoal(g.id)} style={{ padding: 6 }} activeOpacity={0.7}>
                <FontAwesome5 name="times" size={12} color={Colors.borderDark} />
              </TouchableOpacity>
            </View>
            <View style={go.progress}>
              <View style={[go.progressFill, { width: `${pct * 100}%` as any, backgroundColor: g.color }]} />
            </View>
            <View style={go.cardFoot}>
              <Text style={go.current}>{display}{g.unit}</Text>
              <Text style={go.target}>/ {g.target}{g.unit}</Text>
              <Text style={[go.pct, { color: g.color }]}>{Math.round(pct * 100)}%</Text>
            </View>
          </View>
        );
      })}

      <Modal visible={modal} transparent animationType="slide">
        <TouchableOpacity style={go.overlay} activeOpacity={1} onPress={() => setModal(false)} />
        <View style={go.modalCard}>
          <Text style={go.modalTitle}>{editingGoal ? 'Editar objetivo' : 'Nuevo objetivo'}</Text>
          <TextInput style={go.mInput} placeholder="Nombre del objetivo" placeholderTextColor={Colors.brownLight} value={newTitle} onChangeText={setNewTitle} />
          <TextInput style={go.mInput} placeholder="Meta (número)" placeholderTextColor={Colors.brownLight} value={newTarget} onChangeText={setNewTarget} keyboardType="numeric" />
          <TextInput style={go.mInput} placeholder="Unidad (€, citas, clientes...)" placeholderTextColor={Colors.brownLight} value={newUnit} onChangeText={setNewUnit} />
          <TextInput style={go.mInput} placeholder="Progreso actual (número)" placeholderTextColor={Colors.brownLight} value={newCurrent} onChangeText={setNewCurrent} keyboardType="numeric" />
          <TouchableOpacity style={go.mSave} onPress={saveGoal} activeOpacity={0.85}>
            <Text style={go.mSaveTxt}>{editingGoal ? 'GUARDAR CAMBIOS' : 'CREAR OBJETIVO'}</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScrollView>
  );
}

const go = StyleSheet.create({
  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 11, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2 },
  addBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.brownDark, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnTxt: { color: '#fff', fontSize: 12, fontWeight: '800' },
  card: { backgroundColor: Colors.white, marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: Colors.border },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: Colors.brownDark },
  progress: { height: 8, backgroundColor: Colors.cream, borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  progressFill: { height: '100%', borderRadius: 4 },
  cardFoot: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  current: { fontSize: 22, fontWeight: '900', color: Colors.brownDark },
  target:  { fontSize: 13, color: Colors.brownLight, flex: 1 },
  pct:     { fontSize: 16, fontWeight: '900' },
  overlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalCard: { backgroundColor: Colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24, gap: 12 },
  modalTitle: { fontSize: 16, fontWeight: '900', color: Colors.brownDark, marginBottom: 4 },
  mInput: { backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark },
  mSave:  { backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  mSaveTxt: { fontSize: 14, fontWeight: '900', color: '#000', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// STATS ADMIN — period comparisons, per-barber, monthly chart
// ─────────────────────────────────────────────────────────────
type StatsPeriod = 'semana' | 'mes';

const STATS_DATA: Record<StatsPeriod, { revenue: number; revPrev: number; appts: number; apptsPrev: number; marcos: { citas: number; rev: number }; hugo: { citas: number; rev: number } }> = {
  semana: { revenue: 1240, revPrev: 1106, appts: 42, apptsPrev: 38, marcos: { citas: 22, rev: 660 }, hugo: { citas: 20, rev: 580 } },
  mes:    { revenue: 4850, revPrev: 4320, appts: 162, apptsPrev: 148, marcos: { citas: 84, rev: 2520 }, hugo: { citas: 78, rev: 2330 } },
};

const MONTHLY_BARS = [
  { label: 'Dic', value: 980 },
  { label: 'Ene', value: 1100 },
  { label: 'Feb', value: 1050 },
  { label: 'Mar', value: 1180 },
  { label: 'Abr', value: 1090 },
  { label: 'May', value: 1240 },
];

function pctChange(curr: number, prev: number) {
  const diff = Math.round(((curr - prev) / prev) * 100);
  return diff >= 0 ? `▲${diff}%` : `▼${Math.abs(diff)}%`;
}

function StatsTab() {
  const [period, setPeriod] = useState<StatsPeriod>('semana');
  const d = STATS_DATA[period];
  const maxBar = Math.max(...MONTHLY_BARS.map(b => b.value));
  const periodLabel = period === 'semana' ? 'semana anterior' : 'mes anterior';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Period selector */}
        <View style={st.periodRow}>
          {(['semana', 'mes'] as StatsPeriod[]).map(p => (
            <TouchableOpacity key={p} style={[st.periodPill, period === p && st.periodPillActive]} onPress={() => setPeriod(p)} activeOpacity={0.8}>
              <Text style={[st.periodPillTxt, period === p && st.periodPillTxtActive]}>
                {p === 'semana' ? 'SEMANA' : 'MES'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Revenue comparison */}
        <View style={st.compCard}>
          <Text style={st.compLabel}>INGRESOS</Text>
          <Text style={st.compMain}>{d.revenue}€ <Text style={st.compPrev}>vs {d.revPrev}€</Text></Text>
          <Text style={[st.compChange, { color: d.revenue >= d.revPrev ? '#2D7A4F' : '#B71C1C' }]}>{pctChange(d.revenue, d.revPrev)} vs {periodLabel}</Text>
        </View>

        {/* Appointments comparison */}
        <View style={st.compCard}>
          <Text style={st.compLabel}>CITAS</Text>
          <Text style={st.compMain}>{d.appts} <Text style={st.compPrev}>vs {d.apptsPrev}</Text></Text>
          <Text style={[st.compChange, { color: d.appts >= d.apptsPrev ? '#2D7A4F' : '#B71C1C' }]}>{pctChange(d.appts, d.apptsPrev)} vs {periodLabel}</Text>
        </View>

        {/* Per-barber breakdown */}
        <Text style={st.sectionTitle}>POR BARBERO</Text>
        <View style={st.barberRow}>
          {[
            { name: 'Marcos', img: BARBER_IMGS['Marcos'], data: d.marcos },
            { name: 'Hugo', img: BARBER_IMGS['Hugo'], data: d.hugo },
          ].map(b => (
            <View key={b.name} style={st.barberCard}>
              <Image source={{ uri: b.img }} style={st.barberImg} />
              <Text style={st.barberName}>{b.name}</Text>
              <Text style={st.barberCitas}>{b.data.citas} citas</Text>
              <Text style={st.barberRev}>{b.data.rev}€</Text>
            </View>
          ))}
        </View>

        {/* Services */}
        <Text style={st.sectionTitle}>SERVICIOS MÁS PEDIDOS</Text>
        {[
          { name: 'Urban Barber Experience', count: 14, pct: 0.85 },
          { name: 'Corte a Medida',          count: 11, pct: 0.67 },
          { name: 'Corte y Arreglo Express', count: 9,  pct: 0.54 },
          { name: 'Corte Clásico',           count: 8,  pct: 0.48 },
          { name: 'Ritual de Barba',         count: 6,  pct: 0.36 },
        ].map(srv => (
          <View key={srv.name} style={s.srvRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.srvName}>{srv.name}</Text>
              <View style={s.srvTrack}><View style={[s.srvFill, { width: `${srv.pct*100}%` as any }]} /></View>
            </View>
            <Text style={s.srvCount}>{srv.count}×</Text>
          </View>
        ))}

        {/* Monthly bar chart */}
        <Text style={st.sectionTitle}>INGRESOS MENSUALES</Text>
        <View style={st.barChart}>
          {MONTHLY_BARS.map(b => {
            const pct = b.value / maxBar;
            return (
              <View key={b.label} style={st.barCol}>
                <Text style={st.barValue}>{b.value}€</Text>
                <View style={st.barTrack}>
                  <View style={[st.barFill, { height: `${pct * 100}%` as any }]} />
                </View>
                <Text style={st.barLabel}>{b.label}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  periodRow: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  periodPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: Colors.cream },
  periodPillActive: { backgroundColor: Colors.brownDark },
  periodPillTxt: { fontSize: 10, fontWeight: '800', color: Colors.brownMid, letterSpacing: 1 },
  periodPillTxtActive: { color: '#fff' },
  compCard: { backgroundColor: Colors.white, borderRadius: 10, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  compLabel: { fontSize: 9, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2, marginBottom: 6 },
  compMain: { fontSize: 22, fontWeight: '900', color: Colors.brownDark },
  compPrev: { fontSize: 16, fontWeight: '600', color: Colors.brownLight },
  compChange: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  sectionTitle: { fontSize: 10, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2, marginTop: 16, marginBottom: 10 },
  barberRow: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  barberCard: { flex: 1, backgroundColor: Colors.white, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  barberImg: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: Colors.teal, marginBottom: 8 },
  barberName: { fontSize: 13, fontWeight: '800', color: Colors.brownDark, marginBottom: 4 },
  barberCitas: { fontSize: 11, color: Colors.brownLight, marginBottom: 4 },
  barberRev: { fontSize: 18, fontWeight: '900', color: Colors.amber },
  barChart: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: Colors.white, borderRadius: 10, padding: 16, borderWidth: 1, borderColor: Colors.border, height: 160, gap: 4 },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barValue: { fontSize: 8, fontWeight: '700', color: Colors.brownLight, marginBottom: 4, textAlign: 'center' },
  barTrack: { width: '70%', backgroundColor: Colors.cream, borderRadius: 4, overflow: 'hidden', flex: 1, justifyContent: 'flex-end' },
  barFill: { width: '100%', backgroundColor: Colors.teal, borderRadius: 4 },
  barLabel: { fontSize: 9, fontWeight: '800', color: Colors.brownMid, marginTop: 4, letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// MODIFICACIONES ADMIN — peluqueros y precios
// ─────────────────────────────────────────────────────────────
type EditableBarber = { id: string; name: string; role: string; bio: string; img: string };
type EditableService = { id: string; name: string; price: number; category: string };

const DEFAULT_BARBER_IMGS: Record<string, string> = {
  marcos:   'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&q=70&auto=format&fit=crop',
  hugo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=70&auto=format&fit=crop',
};

function ModificacionesAdmin() {
  const [section, setSection] = useState<'peluqueros' | 'precios'>('peluqueros');

  // ── Peluqueros ──────────────────────────────────────────────
  const [barbers, setBarbers] = useState<EditableBarber[]>(
    INITIAL_BARBERS.map(b => ({ ...b, img: DEFAULT_BARBER_IMGS[b.id] || '' }))
  );
  const [barberModal, setBarberModal] = useState(false);
  const [editingBarber, setEditingBarber] = useState<EditableBarber | null>(null);
  const [bName, setBName] = useState('');
  const [bRole, setBRole] = useState('');
  const [bBio,  setBBio]  = useState('');
  const [bImg,  setBImg]  = useState('');

  const openNewBarber = () => {
    setEditingBarber(null);
    setBName(''); setBRole(''); setBBio(''); setBImg('');
    setBarberModal(true);
  };
  const openEditBarber = (b: EditableBarber) => {
    setEditingBarber(b);
    setBName(b.name); setBRole(b.role); setBBio(b.bio); setBImg(b.img);
    setBarberModal(true);
  };
  const saveBarber = () => {
    if (!bName.trim()) return;
    if (editingBarber) {
      setBarbers(prev => prev.map(b => b.id === editingBarber.id ? { ...b, name: bName, role: bRole, bio: bBio, img: bImg } : b));
    } else {
      setBarbers(prev => [...prev, { id: Date.now().toString(), name: bName, role: bRole, bio: bBio, img: bImg }]);
    }
    setBarberModal(false);
  };
  const deleteBarber = (id: string) => {
    Alert.alert('Eliminar peluquero', '¿Eliminar este peluquero?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => setBarbers(prev => prev.filter(b => b.id !== id)) },
    ]);
  };

  // ── Precios ─────────────────────────────────────────────────
  const [services, setServices] = useState<EditableService[]>(INITIAL_SERVICES.map(s => ({ ...s })));
  const [priceModal, setPriceModal] = useState(false);
  const [editingSvc, setEditingSvc] = useState<EditableService | null>(null);
  const [svcName,  setSvcName]  = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcCat,   setSvcCat]   = useState('');

  const openEditSvc = (svc: EditableService) => {
    setEditingSvc(svc);
    setSvcName(svc.name); setSvcPrice(String(svc.price)); setSvcCat(svc.category);
    setPriceModal(true);
  };
  const openNewSvc = () => {
    setEditingSvc(null);
    setSvcName(''); setSvcPrice(''); setSvcCat(SERVICE_CATEGORIES[0]);
    setPriceModal(true);
  };
  const saveSvc = () => {
    if (!svcName.trim() || !svcPrice) return;
    const price = parseFloat(svcPrice);
    if (isNaN(price)) return;
    if (editingSvc) {
      setServices(prev => prev.map(s => s.id === editingSvc.id ? { ...s, name: svcName, price, category: svcCat } : s));
    } else {
      setServices(prev => [...prev, { id: Date.now().toString(), name: svcName, price, category: svcCat }]);
    }
    setPriceModal(false);
  };
  const deleteSvc = (id: string) => {
    Alert.alert('Eliminar servicio', '¿Eliminar este servicio?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => setServices(prev => prev.filter(s => s.id !== id)) },
    ]);
  };

  const groupedServices = SERVICE_CATEGORIES.map(cat => ({
    cat,
    items: services.filter(s => s.category === cat),
  }));

  return (
    <View style={{ flex: 1 }}>
      {/* Sección pills */}
      <View style={mod.sectionPills}>
        <TouchableOpacity style={[mod.sPill, section === 'peluqueros' && mod.sPillActive]} onPress={() => setSection('peluqueros')} activeOpacity={0.8}>
          <FontAwesome5 name="cut" size={11} color={section === 'peluqueros' ? '#fff' : Colors.brownMid} />
          <Text style={[mod.sPillTxt, section === 'peluqueros' && mod.sPillTxtActive]}>Peluqueros</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[mod.sPill, section === 'precios' && mod.sPillActive]} onPress={() => setSection('precios')} activeOpacity={0.8}>
          <FontAwesome5 name="tag" size={11} color={section === 'precios' ? '#fff' : Colors.brownMid} />
          <Text style={[mod.sPillTxt, section === 'precios' && mod.sPillTxtActive]}>Precios</Text>
        </TouchableOpacity>
      </View>

      {/* ── PELUQUEROS ── */}
      {section === 'peluqueros' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <TouchableOpacity style={[mod.addRowBtn, { marginBottom: 16 }]} onPress={openNewBarber} activeOpacity={0.85}>
            <FontAwesome5 name="plus" size={12} color="#fff" />
            <Text style={mod.addRowBtnTxt}>Añadir peluquero</Text>
          </TouchableOpacity>
          {barbers.map(b => (
            <View key={b.id} style={[mod.barberCard, { marginBottom: 12 }]}>
              {b.img ? <Image source={{ uri: b.img }} style={mod.barberCardImg} resizeMode="cover" /> : (
                <View style={[mod.barberCardImg, { backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: Colors.brownDark }}>{initials(b.name)}</Text>
                </View>
              )}
              <View style={mod.barberCardInfo}>
                <Text style={mod.barberCardName}>{b.name}</Text>
                <Text style={mod.barberCardRole} numberOfLines={1}>{b.role}</Text>
                <Text style={mod.barberCardBio} numberOfLines={3}>{b.bio}</Text>
              </View>
              <View style={mod.barberCardBtns}>
                <TouchableOpacity style={mod.editIconBtn} onPress={() => openEditBarber(b)} activeOpacity={0.8}>
                  <FontAwesome5 name="pen" size={11} color={Colors.brownDark} />
                </TouchableOpacity>
                <TouchableOpacity style={mod.delIconBtn} onPress={() => deleteBarber(b.id)} activeOpacity={0.8}>
                  <FontAwesome5 name="trash" size={11} color="#E53935" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── PRECIOS ── */}
      {section === 'precios' && (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <TouchableOpacity style={[mod.addRowBtn, { margin: 16, marginBottom: 8 }]} onPress={openNewSvc} activeOpacity={0.85}>
            <FontAwesome5 name="plus" size={12} color="#fff" />
            <Text style={mod.addRowBtnTxt}>Añadir servicio</Text>
          </TouchableOpacity>
          {groupedServices.map(({ cat, items }) => items.length === 0 ? null : (
            <View key={cat}>
              <View style={mod.catHeader}>
                <Text style={mod.catHeaderTxt}>{cat.toUpperCase()}</Text>
              </View>
              {items.map(svc => (
                <View key={svc.id} style={mod.svcRow}>
                  <Text style={mod.svcName} numberOfLines={1}>{svc.name}</Text>
                  <Text style={mod.svcPrice}>{svc.price}€</Text>
                  <TouchableOpacity style={mod.editIconBtn} onPress={() => openEditSvc(svc)} activeOpacity={0.8}>
                    <FontAwesome5 name="pen" size={11} color={Colors.brownDark} />
                  </TouchableOpacity>
                  <TouchableOpacity style={mod.delIconBtn} onPress={() => deleteSvc(svc.id)} activeOpacity={0.8}>
                    <FontAwesome5 name="trash" size={11} color="#E53935" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}

      {/* Modal peluquero */}
      <Modal visible={barberModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={mod.overlay} activeOpacity={1} onPress={() => setBarberModal(false)} />
          <ScrollView style={mod.modalSheet} contentContainerStyle={{ padding: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <Text style={[mod.modalTitle, { marginBottom: 14 }]}>{editingBarber ? 'Editar peluquero' : 'Nuevo peluquero'}</Text>
            {bImg ? <Image source={{ uri: bImg }} style={[mod.previewImg, { marginBottom: 12 }]} resizeMode="cover" /> : null}
            <TextInput style={[mod.mInput, { marginBottom: 10 }]} placeholder="URL foto" placeholderTextColor={Colors.brownLight} value={bImg} onChangeText={setBImg} autoCapitalize="none" />
            <TextInput style={[mod.mInput, { marginBottom: 10 }]} placeholder="Nombre *" placeholderTextColor={Colors.brownLight} value={bName} onChangeText={setBName} />
            <TextInput style={[mod.mInput, { marginBottom: 10 }]} placeholder="Especialidad" placeholderTextColor={Colors.brownLight} value={bRole} onChangeText={setBRole} />
            <TextInput style={[mod.mInput, { minHeight: 80, textAlignVertical: 'top', paddingTop: 12, marginBottom: 14 }]} placeholder="Descripción" placeholderTextColor={Colors.brownLight} value={bBio} onChangeText={setBBio} multiline />
            <TouchableOpacity style={mod.saveBtn} onPress={saveBarber} activeOpacity={0.85}>
              <Text style={mod.saveBtnTxt}>{editingBarber ? 'GUARDAR CAMBIOS' : 'AÑADIR PELUQUERO'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal servicio/precio */}
      <Modal visible={priceModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={mod.overlay} activeOpacity={1} onPress={() => setPriceModal(false)} />
          <View style={mod.modalSheet}>
            <View style={{ padding: 24, paddingBottom: 32 }}>
              <Text style={[mod.modalTitle, { marginBottom: 14 }]}>{editingSvc ? 'Editar servicio' : 'Nuevo servicio'}</Text>
              <TextInput style={[mod.mInput, { marginBottom: 10 }]} placeholder="Nombre del servicio *" placeholderTextColor={Colors.brownLight} value={svcName} onChangeText={setSvcName} />
              <TextInput style={[mod.mInput, { marginBottom: 14 }]} placeholder="Precio (€) *" placeholderTextColor={Colors.brownLight} value={svcPrice} onChangeText={setSvcPrice} keyboardType="decimal-pad" />
              <Text style={[mod.catLabel, { marginBottom: 8 }]}>Categoría</Text>
              <View style={[mod.catPills, { marginBottom: 16 }]}>
                {SERVICE_CATEGORIES.map(cat => (
                  <TouchableOpacity key={cat} style={[mod.catPill, svcCat === cat && mod.catPillActive]} onPress={() => setSvcCat(cat)} activeOpacity={0.8}>
                    <Text style={[mod.catPillTxt, svcCat === cat && mod.catPillTxtActive]} numberOfLines={2}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={mod.saveBtn} onPress={saveSvc} activeOpacity={0.85}>
                <Text style={mod.saveBtnTxt}>{editingSvc ? 'GUARDAR CAMBIOS' : 'AÑADIR SERVICIO'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const mod = StyleSheet.create({
  sectionPills: { flexDirection: 'row', gap: 10, padding: 14, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 10, borderRadius: 10, backgroundColor: Colors.cream, borderWidth: 1.5, borderColor: Colors.border },
  sPillActive: { backgroundColor: Colors.brownDark, borderColor: Colors.brownDark },
  sPillTxt: { fontSize: 13, fontWeight: '800', color: Colors.brownMid },
  sPillTxtActive: { color: '#fff' },

  addRowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.brownDark, borderRadius: 10, paddingVertical: 13 },
  addRowBtnTxt: { fontSize: 13, fontWeight: '800', color: '#fff' },

  barberCard: { flexDirection: 'row', backgroundColor: Colors.white, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border, elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3 },
  barberCardImg: { width: 80, height: 100 },
  barberCardInfo: { flex: 1, padding: 12, gap: 3 },
  barberCardName: { fontSize: 15, fontWeight: '900', color: Colors.brownDark },
  barberCardRole: { fontSize: 11, color: '#2E7D82', fontWeight: '700' },
  barberCardBio:  { fontSize: 11, color: Colors.brownLight, lineHeight: 16 },
  barberCardBtns: { justifyContent: 'center', gap: 8, paddingRight: 12 },

  catHeader: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: Colors.cream, borderBottomWidth: 1, borderBottomColor: Colors.border },
  catHeaderTxt: { fontSize: 10, fontWeight: '800', color: Colors.brownLight, letterSpacing: 2 },
  svcRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: Colors.border, backgroundColor: Colors.white, gap: 10 },
  svcName: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.brownDark },
  svcPrice: { fontSize: 16, fontWeight: '900', color: Colors.amber, minWidth: 44, textAlign: 'right' },
  editIconBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: Colors.borderDark, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },
  delIconBtn:  { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: '#FFCDD2', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.white },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalSheet: { backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '85%' },
  modalTitle: { fontSize: 18, fontWeight: '900', color: Colors.brownDark, marginBottom: 4 },
  previewImg: { width: '100%', height: 140, borderRadius: 10 },
  mInput: { backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark },
  catLabel: { fontSize: 12, fontWeight: '700', color: Colors.brownMid },
  catPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.border },
  catPillActive: { backgroundColor: Colors.brownDark, borderColor: Colors.brownDark },
  catPillTxt: { fontSize: 11, fontWeight: '700', color: Colors.brownMid },
  catPillTxtActive: { color: '#fff' },
  saveBtn: { backgroundColor: Colors.teal, borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  saveBtnTxt: { fontSize: 14, fontWeight: '900', color: '#000', letterSpacing: 0.5 },
});

// ─────────────────────────────────────────────────────────────
// CLIENTES TAB — con filtro desplegable
// ─────────────────────────────────────────────────────────────
type ClientSort = 'mas_gasto' | 'menos_gasto' | 'vienen_mas' | 'vienen_menos' | 'servicio' | 'nombre';

const SORT_OPTIONS: { key: ClientSort; label: string; icon: string }[] = [
  { key: 'mas_gasto',    label: 'Más gastos',    icon: 'sort-amount-down' },
  { key: 'menos_gasto',  label: 'Menos gastos',  icon: 'sort-amount-up' },
  { key: 'vienen_mas',   label: 'Vienen más',    icon: 'user-check' },
  { key: 'vienen_menos', label: 'Vienen menos',  icon: 'user-clock' },
  { key: 'servicio',     label: 'Por servicio',  icon: 'cut' },
  { key: 'nombre',       label: 'Por nombre',    icon: 'sort-alpha-down' },
];

const SORT_LABELS: Record<ClientSort, string> = {
  mas_gasto:    'POR MÁS GASTO',
  menos_gasto:  'POR MENOS GASTO',
  vienen_mas:   'VIENEN MÁS',
  vienen_menos: 'VIENEN MENOS',
  servicio:     'POR SERVICIO',
  nombre:       'POR NOMBRE',
};

function ClientesTab({ clients, onSelectClient }: { clients: typeof CLIENTS; onSelectClient: (c: typeof CLIENTS[0]) => void }) {
  const [sort, setSort]         = useState<ClientSort>('mas_gasto');
  const [dropdown, setDropdown] = useState(false);
  const [search, setSearch]     = useState('');
  const bannedSet = useBannedEmails();

  const filtered = sort === 'nombre' && search.trim()
    ? clients.filter(c => c.name.toLowerCase().includes(search.trim().toLowerCase()))
    : clients;

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'mas_gasto':    return b.totalSpent - a.totalSpent;
      case 'menos_gasto':  return a.totalSpent - b.totalSpent;
      case 'vienen_mas':   return b.totalVisits - a.totalVisits;
      case 'vienen_menos': return a.totalVisits - b.totalVisits;
      case 'servicio':     return a.favoriteService.localeCompare(b.favoriteService);
      case 'nombre':       return a.name.localeCompare(b.name);
      default: return 0;
    }
  });

  const currentLabel = SORT_OPTIONS.find(o => o.key === sort)?.label ?? '';

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.clientsHead}>
          {[
            { v: clients.length.toString(), l: 'CLIENTES' },
            { v: clients.filter(c => c.totalVisits >= 10).length.toString(), l: 'FRECUENTES' },
            { v: WEEK_STATS.newClients.toString(), l: 'NUEVOS/SEM' },
          ].map((item, i, arr) => (
            <React.Fragment key={item.l}>
              <View style={s.clientsStat}>
                <Text style={s.clientsStatVal}>{item.v}</Text>
                <Text style={s.clientsStatLbl}>{item.l}</Text>
              </View>
              {i < arr.length - 1 && <View style={s.clientsDivider} />}
            </React.Fragment>
          ))}
        </View>

        {/* Botón desplegable */}
        <View style={s.clientsSortBar}>
          <Text style={s.secTitle}>{SORT_LABELS[sort]}</Text>
          <TouchableOpacity style={s.dropBtn} onPress={() => setDropdown(v => !v)} activeOpacity={0.8}>
            <FontAwesome5 name="filter" size={11} color={Colors.brownDark} />
            <Text style={s.dropBtnTxt}>{currentLabel}</Text>
            <FontAwesome5 name={dropdown ? 'chevron-up' : 'chevron-down'} size={9} color={Colors.brownMid} />
          </TouchableOpacity>
        </View>

        {/* Opciones desplegables */}
        {dropdown && (
          <View style={s.dropMenu}>
            {SORT_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[s.dropItem, sort === opt.key && s.dropItemActive]}
                onPress={() => { setSort(opt.key); setDropdown(false); if (opt.key !== 'nombre') setSearch(''); }}
                activeOpacity={0.8}
              >
                <FontAwesome5 name={opt.icon} size={12} color={sort === opt.key ? '#fff' : Colors.brownMid} />
                <Text style={[s.dropItemTxt, sort === opt.key && s.dropItemTxtActive]}>{opt.label}</Text>
                {sort === opt.key && <FontAwesome5 name="check" size={10} color="#fff" style={{ marginLeft: 'auto' }} />}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Buscador por nombre */}
        {sort === 'nombre' && (
          <View style={s.searchBar}>
            <FontAwesome5 name="search" size={13} color={Colors.brownLight} />
            <TextInput
              style={s.searchInput}
              placeholder="Buscar por nombre…"
              placeholderTextColor={Colors.brownLight}
              value={search}
              onChangeText={setSearch}
              autoCapitalize="words"
              returnKeyType="search"
            />
            {!!search && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <FontAwesome5 name="times-circle" size={13} color={Colors.brownLight} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {sorted.map(c => {
          const isBanned = bannedSet.has(c.email.toLowerCase().trim());
          return (
            <TouchableOpacity key={c.id} style={[clr.row, isBanned && clr.rowBanned]} onPress={() => onSelectClient(c)} activeOpacity={0.75}>
              <View style={[clr.avatar, isBanned && { backgroundColor: '#B71C1C' }]}>
                <Text style={clr.avatarTxt}>{initials(c.name)}</Text>
              </View>
              <View style={clr.info}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[clr.name, isBanned && { color: '#B71C1C' }]}>{c.name}</Text>
                  {isBanned && <FontAwesome5 name="ban" size={10} color="#B71C1C" />}
                </View>
                <Text style={clr.service}>{c.favoriteService}</Text>
                <Text style={clr.meta}>{c.totalVisits} visitas · última {c.lastVisit.slice(5).replace('-', '/')}</Text>
              </View>
              <Text style={[clr.spent, isBanned && { color: '#B71C1C' }]}>{c.totalSpent}€</Text>
              <FontAwesome5 name="chevron-right" size={11} color={Colors.brownLight} style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          );
        })}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// PANTALLA PRINCIPAL
// ─────────────────────────────────────────────────────────────
export default function PanelScreen() {
  const router = useRouter();
  const { width: sw, height: sh } = useWindowDimensions();
  const isTablet   = sw >= 768;
  const isLandPan  = sw > sh;
  const [session, setSession] = useState<Session | null>(null);
  const [activeTab, setActiveTab]       = useState<AdminTab>('AGENDA');
  const [barberFilter, setBarberFilter] = useState<BarberFilter>('Todos');
  const [appointments, setAppointments] = useState(TODAY_APPOINTMENTS);
  const [selectedClient, setSelectedClient] = useState<typeof CLIENTS[0] | null>(null);

  // Modal aplazar
  const [delayModal, setDelayModal]     = useState(false);
  const [delayId,    setDelayId]        = useState<string | null>(null);
  const [delayDate,  setDelayDate]      = useState('');
  const [delayTime,  setDelayTime]      = useState('');

  // Modal cancelar
  const [cancelModal,  setCancelModal]  = useState(false);
  const [cancelId,     setCancelId]     = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Widget notificaciones admin
  const [notifOpen, setNotifOpen] = useState(false);
  const adminNotifs = useNotifStore('admin');
  const adminUnread = useUnreadCount('admin');

  useEffect(() => { loadSession().then(setSession); }, []);

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: async () => { await clearSession(); router.replace('/auth'); } },
    ]);
  };

  if (!session) return null;

  // ── Vista cliente ─────────────────────────────────────────
  if (!session.isAdmin) {
    return <ClientPanel session={session} onLogout={handleLogout} router={router} />;
  }

  // ── Vista admin ───────────────────────────────────────────
  const filtered = barberFilter === 'Todos' ? appointments : appointments.filter(a => a.barber === barberFilter);
  const done = appointments.filter(a => a.status === 'done').length;

  function markDone(id: string) {
    Alert.alert('Completar cita', '¿Marcar esta cita como completada?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sí', onPress: () => setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'done' as const } : a)) },
    ]);
  }

  function markDelayed(id: string) {
    const appt = appointments.find(a => a.id === id);
    setDelayId(id);
    setDelayDate('');
    setDelayTime(appt?.time ?? '');
    setDelayModal(true);
  }

  function confirmDelay() {
    if (!delayId || !delayDate.trim()) return;
    const appt = appointments.find(a => a.id === delayId);
    const newTime = delayTime || appt?.time || '';
    setAppointments(prev => prev.map(a => a.id === delayId ? { ...a, status: 'delayed' as const } : a));
    if (appt) {
      // Notificar al admin y al usuario
      notifyAdminBookingDelayed({ client: appt.clientName, oldTime: appt.time, newDate: delayDate, newTime, service: appt.service }).catch(() => {});
      notifyUserBookingDelayed({ oldDate: new Date().toISOString().slice(0,10), oldTime: appt.time, newDate: delayDate, newTime, service: appt.service }).catch(() => {});
      Alert.alert(
        'Cita aplazada',
        `Se ha aplazado al ${delayDate} a las ${newTime}. Añade la cita en el Calendario.`,
        [{ text: 'Ir al Calendario', onPress: () => setActiveTab('CALENDARIO') }, { text: 'OK' }]
      );
    }
    setDelayModal(false);
  }

  function markCancelled(id: string) {
    setCancelId(id);
    setCancelReason('');
    setCancelModal(true);
  }

  function confirmCancel() {
    if (!cancelId) return;
    const appt = appointments.find(a => a.id === cancelId);
    setAppointments(prev => prev.map(a => a.id === cancelId ? { ...a, status: 'cancelled' as const } : a));
    if (appt) {
      const today = new Date().toISOString().slice(0, 10);
      notifyAdminBookingCancelled({ client: appt.clientName, date: today, time: appt.time, service: appt.service, barber: appt.barber, reason: cancelReason }).catch(() => {});
      notifyUserBookingCancelled({ date: today, time: appt.time, service: appt.service }).catch(() => {});
    }
    setCancelModal(false);
  }

  function markConfirmed(id: string) {
    const appt = appointments.find(a => a.id === id);
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'confirmed' as const } : a));
    if (appt) {
      notifyAdminBookingConfirmed({ client: appt.clientName, time: appt.time, service: appt.service, barber: appt.barber }).catch(() => {});
    }
  }

  return (
    <View style={s.root}>
      {/* Client detail overlay */}
      {selectedClient && (
        <ClientDetail client={selectedClient} onClose={() => setSelectedClient(null)} />
      )}

      {/* Header — Colors.headerDark background */}
      <View style={s.header}>
        <View>
          <Text style={s.headerEye}>PANEL PROFESIONAL</Text>
          <Text style={s.headerDate}>{session.name}</Text>
        </View>
        <View style={s.headerRight}>
          <TouchableOpacity style={s.notifWrap} onPress={() => { setNotifOpen(true); markAllRead('admin'); }} activeOpacity={0.8}>
            <FontAwesome5 name="bell" size={14} color="#fff" />
            {adminUnread > 0 && (
              <View style={s.notifBadge}><Text style={s.notifBadgeTxt}>{adminUnread > 9 ? '9+' : adminUnread}</Text></View>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={s.avatarWrap} onPress={handleLogout} activeOpacity={0.8}>
            <FontAwesome5 name="sign-out-alt" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filtro barberos — solo en AGENDA, stays white */}
      {activeTab === 'AGENDA' && (
        <View style={s.barberRow}>
          {(['Todos', 'Marcos', 'Hugo'] as const).map(b => (
            <TouchableOpacity
              key={b}
              style={[s.barberPill, barberFilter === b && s.barberPillActive]}
              onPress={() => setBarberFilter(b)}
              activeOpacity={0.8}
            >
              {b !== 'Todos' && <Image source={{ uri: BARBER_IMGS[b] }} style={s.barberAvatar} />}
              {b === 'Todos' && <FontAwesome5 name="users" size={11} color={barberFilter === 'Todos' ? Colors.white : Colors.brownMid} />}
              <Text style={[s.barberPillTxt, barberFilter === b && s.barberPillTxtActive]}>{b}</Text>
            </TouchableOpacity>
          ))}
          <View style={s.progressChip}>
            <Text style={s.progressTxt}>{done}/{appointments.length}</Text>
          </View>
        </View>
      )}

      {/* Tabs — stays white */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabScroll} contentContainerStyle={s.tabContent}>
        {ADMIN_TABS.map(tab => (
          <TouchableOpacity key={tab} style={[s.tab, activeTab === tab && s.tabActive]} onPress={() => setActiveTab(tab)} activeOpacity={0.8}>
            <Text style={[s.tabTxt, activeTab === tab && s.tabTxtActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Contenido */}
      {activeTab === 'AGENDA' && (
        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.content}>
            <View style={s.statsRow}>
              <StatCard icon="check-circle"  value={`${TODAY_STATS.completed}`} label="Completadas" sub={`+${TODAY_STATS.revenueEarned}€`} accent="#2D7A4F" />
              <StatCard icon="calendar-check" value={`${TODAY_STATS.confirmed}`} label="Confirmadas" accent={Colors.brownDark} />
              <StatCard icon="clock"          value={`${TODAY_STATS.pending}`}   label="Pendientes"  accent={Colors.amber} />
            </View>
            <View style={s.revCard}>
              <View style={s.revTop}>
                <Text style={s.revLabel}>INGRESOS HOY</Text>
                <Text style={s.revValue}>{TODAY_STATS.revenueEarned}€</Text>
                <Text style={s.revTotal}> / {TODAY_STATS.revenueTotal}€</Text>
              </View>
              <View style={s.revTrack}>
                <View style={[s.revFill, { width: `${(TODAY_STATS.revenueEarned / TODAY_STATS.revenueTotal) * 100}%` as any }]} />
              </View>
            </View>
            <View style={s.secHeader}>
              <Text style={s.secTitle}>CITAS DE HOY</Text>
              <Text style={s.secCount}>{filtered.length} citas</Text>
            </View>
            {filtered.length === 0
              ? <View style={s.empty}><FontAwesome5 name="calendar-times" size={28} color={Colors.border} /><Text style={s.emptyTxt}>Sin citas</Text></View>
              : (
                <View style={isTablet && isLandPan ? { flexDirection: 'row', flexWrap: 'wrap' } : undefined}>
                  {filtered.map(a => (
                    <View key={a.id} style={isTablet && isLandPan ? { width: '50%' } : undefined}>
                      <AppointmentRow appt={a}
                        onCall={() => Linking.openURL(`tel:${a.phone.replace(/\s/g,'')}`)}
                        onDone={() => markDone(a.id)}
                        onDelay={() => markDelayed(a.id)}
                        onConfirm={() => markConfirmed(a.id)}
                        onCancel={() => markCancelled(a.id)}
                      />
                    </View>
                  ))}
                </View>
              )
            }
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      {activeTab === 'CLIENTES' && (
        <ClientesTab clients={CLIENTS} onSelectClient={setSelectedClient} />
      )}

      {activeTab === 'CALENDARIO'    && <AdminCalendar />}
      {activeTab === 'BLOG'          && <BlogAdmin />}
      {activeTab === 'OBJETIVOS'     && <GoalsAdmin />}
      {activeTab === 'STATS'         && <View style={{ flex: 1 }}><StatsTab /></View>}
      {activeTab === 'MODIFICACIONES'&& <ModificacionesAdmin />}

      {/* Modal — Cancelar cita */}
      <Modal visible={cancelModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={dm.backdrop} activeOpacity={1} onPress={() => setCancelModal(false)} />
          <View style={dm.sheet}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <FontAwesome5 name="times-circle" size={18} color="#C62828" />
              <Text style={[dm.title, { color: '#C62828' }]}>Cancelar cita</Text>
            </View>
            <Text style={dm.label}>Motivo de cancelación</Text>
            <TextInput
              style={[dm.input, { minHeight: 90, textAlignVertical: 'top' }]}
              placeholder="Ej: el cliente no se presentó, cambio de horario…"
              placeholderTextColor={Colors.brownLight}
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
              autoCapitalize="sentences"
            />
            <View style={dm.btnRow}>
              <TouchableOpacity style={dm.btnSecondary} onPress={() => setCancelModal(false)} activeOpacity={0.8}>
                <Text style={dm.btnSecondaryTxt}>Volver</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[dm.btnPrimary, { backgroundColor: '#C62828' }]} onPress={confirmCancel} activeOpacity={0.85}>
                <FontAwesome5 name="times" size={13} color="#fff" />
                <Text style={dm.btnPrimaryTxt}>Cancelar cita</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal — Aplazar cita (agenda) */}
      <Modal visible={delayModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <TouchableOpacity style={dm.backdrop} activeOpacity={1} onPress={() => setDelayModal(false)} />
          <View style={dm.sheet}>
            <Text style={dm.title}>¿Cuándo aplazamos la cita?</Text>
            <Text style={dm.label}>Fecha (YYYY-MM-DD)</Text>
            <TextInput
              style={dm.input}
              placeholder="2026-05-15"
              placeholderTextColor={Colors.brownLight}
              value={delayDate}
              onChangeText={setDelayDate}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
            />
            <Text style={dm.label}>Nueva hora</Text>
            <TextInput
              style={dm.input}
              placeholder="10:00"
              placeholderTextColor={Colors.brownLight}
              value={delayTime}
              onChangeText={setDelayTime}
              keyboardType="numbers-and-punctuation"
            />
            <View style={dm.btnRow}>
              <TouchableOpacity style={dm.btnSecondary} onPress={() => setDelayModal(false)} activeOpacity={0.8}>
                <Text style={dm.btnSecondaryTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={dm.btnPrimary} onPress={confirmDelay} activeOpacity={0.85}>
                <FontAwesome5 name="clock" size={13} color="#fff" />
                <Text style={dm.btnPrimaryTxt}>Aplazar cita</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Panel de notificaciones (admin) */}
      <Modal visible={notifOpen} transparent animationType="slide">
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} activeOpacity={1} onPress={() => setNotifOpen(false)} />
        <View style={dm.notifSheet}>
          <View style={dm.notifHeader}>
            <View style={dm.notifHeaderLeft}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: Colors.teal + '30', borderWidth: 1, borderColor: Colors.teal + '60', alignItems: 'center', justifyContent: 'center' }}>
                <FontAwesome5 name="bell" size={15} color={Colors.teal} />
              </View>
              <View>
                <Text style={dm.notifHeaderSub}>PANEL PROFESIONAL</Text>
                <Text style={dm.notifHeaderTitle}>Notificaciones</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => clearNotifs('admin')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={dm.notifClear}>Borrar todo</Text>
            </TouchableOpacity>
          </View>
          {adminNotifs.length === 0 ? (
            <View style={dm.notifEmpty}>
              <FontAwesome5 name="bell-slash" size={30} color="rgba(255,255,255,0.2)" />
              <Text style={dm.notifEmptyTxt}>Sin notificaciones pendientes</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {adminNotifs.map(n => {
                const color = ({ new_booking: Colors.teal, confirmed: '#4CAF50', cancelled: '#EF5350', delayed: Colors.amber, done: Colors.teal } as any)[n.type] || Colors.teal;
                const icon  = ({ new_booking: 'calendar-plus', confirmed: 'calendar-check', cancelled: 'calendar-times', delayed: 'clock', done: 'check-circle' } as any)[n.type] || 'bell';
                return (
                  <View key={n.id} style={[dm.notifRow, !n.read && dm.notifRowUnread]}>
                    <View style={[dm.notifIcon, { backgroundColor: color + '25' }]}>
                      <FontAwesome5 name={icon} size={13} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={dm.notifTitle}>{n.title}</Text>
                      <Text style={dm.notifBody}>{n.body}</Text>
                      <Text style={dm.notifTs}>{new Date(n.ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · {new Date(n.ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const dm = StyleSheet.create({
  backdrop:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet:          { backgroundColor: Colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, gap: 10 },
  title:          { fontSize: 17, fontWeight: '900', color: Colors.brownDark, marginBottom: 6 },
  label:          { fontSize: 11, fontWeight: '700', color: Colors.brownLight, letterSpacing: 1, textTransform: 'uppercase' },
  input:          { backgroundColor: Colors.cream, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border, fontSize: 15, color: Colors.brownDark },
  btnRow:         { flexDirection: 'row', gap: 10, marginTop: 6 },
  btnSecondary:   { flex: 1, paddingVertical: 14, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  btnSecondaryTxt:{ fontSize: 14, fontWeight: '800', color: Colors.brownMid },
  btnPrimary:     { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#7B1FA2', borderRadius: 10, paddingVertical: 14 },
  btnPrimaryTxt:  { fontSize: 14, fontWeight: '900', color: '#fff' },

  notifSheet:     { backgroundColor: Colors.headerDark, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Platform.OS === 'ios' ? 44 : 28, maxHeight: '75%' },
  notifHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  notifHeaderLeft:{ flexDirection: 'row', alignItems: 'center', gap: 10 },
  notifHeaderTitle:{ fontSize: 17, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  notifHeaderSub: { fontSize: 9, fontWeight: '800', color: Colors.teal, letterSpacing: 2, textTransform: 'uppercase' },
  notifClear:     { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.5)', letterSpacing: 0.5 },
  notifRow:       { flexDirection: 'row', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)', alignItems: 'flex-start' },
  notifRowUnread: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, paddingHorizontal: 8 },
  notifIcon:      { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  notifTitle:     { fontSize: 13, fontWeight: '800', color: '#fff', marginBottom: 2 },
  notifBody:      { fontSize: 12, color: 'rgba(255,255,255,0.7)', lineHeight: 17, marginBottom: 4 },
  notifTs:        { fontSize: 10, color: Colors.teal, fontWeight: '700', letterSpacing: 0.5 },
  notifEmpty:     { alignItems: 'center', paddingVertical: 36, gap: 10 },
  notifEmptyTxt:  { color: 'rgba(255,255,255,0.4)', fontSize: 13 },
});

// ─────────────────────────────────────────────────────────────
// ESTILOS ADMIN
// ─────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.cream },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 4 : 36,
    paddingBottom: 12,
    backgroundColor: Colors.headerDark, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  headerEye:  { color: 'rgba(255,255,255,0.7)', fontSize: 9, fontWeight: '800', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 3 },
  headerDate: { color: '#fff', fontSize: 16, fontWeight: '800' },
  headerRight: { flexDirection: 'row', gap: 10 },
  notifWrap:     { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  notifDot:      { position: 'absolute', top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.amber, borderWidth: 1.5, borderColor: Colors.headerDark },
  notifBadge:    { position: 'absolute', top: 3, right: 3, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Colors.amber, borderWidth: 1.5, borderColor: Colors.headerDark, alignItems: 'center', justifyContent: 'center' },
  notifBadgeTxt: { fontSize: 8, fontWeight: '900', color: '#000' },
  avatarWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },

  barberRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: Colors.white, gap: 8, borderBottomWidth: 1, borderBottomColor: Colors.border },
  barberPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.border, gap: 6 },
  barberPillActive: { backgroundColor: Colors.brownDark, borderColor: Colors.brownDark },
  barberAvatar: { width: 20, height: 20, borderRadius: 10 },
  barberPillTxt: { color: Colors.brownMid, fontSize: 12, fontWeight: '700' },
  barberPillTxtActive: { color: Colors.white },
  progressChip: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 5, backgroundColor: Colors.cream, borderRadius: 10, borderWidth: 1, borderColor: Colors.border },
  progressTxt:  { color: Colors.brownMid, fontSize: 10, fontWeight: '700' },

  tabScroll:  { flexGrow: 0, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabContent: { paddingHorizontal: 12, paddingVertical: 0 },
  tab:        { paddingHorizontal: 16, paddingVertical: 13 },
  tabActive:  { borderBottomWidth: 2, borderBottomColor: Colors.brownDark },
  tabTxt:     { color: Colors.brownLight, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  tabTxtActive: { color: Colors.brownDark },

  scroll:  { flex: 1 },
  content: { padding: 16 },
  statsRow: { flexDirection: 'row', marginBottom: 10 },

  revCard: { backgroundColor: Colors.white, borderRadius: 8, padding: 16, marginBottom: 16, elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3 },
  revTop:  { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  revLabel: { color: Colors.brownLight, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, flex: 1 },
  revValue: { color: Colors.amber, fontSize: 22, fontWeight: '900' },
  revTotal: { color: Colors.brownLight, fontSize: 14 },
  revTrack: { height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: 'hidden' },
  revFill:  { height: '100%', backgroundColor: Colors.amber, borderRadius: 3 },

  secHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: Colors.border },
  secTitle:  { color: Colors.brownLight, fontSize: 9, fontWeight: '800', letterSpacing: 2 },
  secCount:  { color: Colors.brownLight, fontSize: 10 },

  empty: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyTxt: { color: Colors.brownLight, fontSize: 13 },

  weekCard: { backgroundColor: Colors.white, borderRadius: 10, padding: 20, marginBottom: 20, elevation: 1, shadowColor: Colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3 },
  weekCardTitle: { color: Colors.brownLight, fontSize: 9, fontWeight: '800', letterSpacing: 2, marginBottom: 20 },
  weekBars: { flexDirection: 'row', alignItems: 'flex-end' },
  weekCol:  { flex: 1, alignItems: 'center' },
  weekCount: { color: Colors.brownLight, fontSize: 10, fontWeight: '700', height: 16, textAlign: 'center' },
  weekTrack: { width: 22, height: 80, backgroundColor: Colors.cream, borderRadius: 11, overflow: 'hidden', justifyContent: 'flex-end', marginVertical: 6 },
  weekFill:  { width: '100%', borderRadius: 11 },
  weekDay:   { color: Colors.brownLight, fontSize: 8, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  weekDayToday: { color: Colors.brownDark, fontWeight: '900' },
  weekDatePill: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' },
  weekDatePillToday: { backgroundColor: Colors.brownDark },
  weekDateNum: { color: Colors.brownMid, fontSize: 11, fontWeight: '800' },
  weekDateNumToday: { color: Colors.white },
  weekStats:    { flexDirection: 'row', borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 16, marginTop: 16 },
  weekStatItem: { flex: 1, alignItems: 'center' },
  weekStatVal:  { color: Colors.brownDark, fontSize: 16, fontWeight: '900', marginBottom: 3 },
  weekStatLbl:  { color: Colors.brownLight, fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  weekStatSep:  { width: 1, backgroundColor: Colors.border },

  nextDayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: Colors.border, backgroundColor: Colors.white },
  nextDayLbl: { color: Colors.brownDark, fontSize: 14, fontWeight: '700', marginBottom: 3 },
  nextDaySub: { color: Colors.brownLight, fontSize: 11 },
  nextDayRev: { color: Colors.amber, fontSize: 18, fontWeight: '900' },

  clientsHead:    { flexDirection: 'row', backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, padding: 20 },
  clientsStat:    { flex: 1, alignItems: 'center' },
  clientsStatVal: { color: Colors.brownDark, fontSize: 28, fontWeight: '900', letterSpacing: -1 },
  clientsStatLbl: { color: Colors.brownLight, fontSize: 9, fontWeight: '800', letterSpacing: 2, marginTop: 2 },
  clientsDivider: { width: 1, backgroundColor: Colors.border, marginHorizontal: 8 },

  clientsSortBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  dropBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: Colors.cream, borderWidth: 1, borderColor: Colors.border },
  dropBtnTxt: { fontSize: 11, fontWeight: '700', color: Colors.brownDark },
  dropMenu: { backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 4 },
  dropItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  dropItemActive: { backgroundColor: Colors.brownDark },
  dropItemTxt: { fontSize: 13, fontWeight: '600', color: Colors.brownMid, flex: 1 },
  dropItemTxtActive: { color: '#fff', fontWeight: '700' },

  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, backgroundColor: Colors.white, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: Colors.border },
  searchInput: { flex: 1, fontSize: 14, color: Colors.brownDark },

  srvRow:  { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: 12 },
  srvName: { color: Colors.brownDark, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  srvTrack: { height: 4, backgroundColor: Colors.cream, borderRadius: 2, overflow: 'hidden' },
  srvFill:  { height: '100%', backgroundColor: Colors.teal, borderRadius: 2 },
  srvCount: { color: Colors.amber, fontSize: 14, fontWeight: '900', width: 32, textAlign: 'right' },

  barberStatRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: 14 },
  barberStatImg:  { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: Colors.teal },
  barberStatName: { color: Colors.brownDark, fontSize: 15, fontWeight: '700', marginBottom: 2 },
  barberStatMeta: { color: Colors.brownLight, fontSize: 11 },
  barberStatRev:  { color: Colors.amber, fontSize: 20, fontWeight: '900' },
});
