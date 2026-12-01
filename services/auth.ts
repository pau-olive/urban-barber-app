import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginCustomer, registerCustomer, detectExistingCustomer, WCCustomer } from './api';
import { ADMIN_EMAILS } from './apiConfig';

const STORAGE_KEY = 'ub_session';

export type Session = {
  customerId: number;
  email: string;
  name: string;
  phone: string;
  isKnownClient: boolean;
  isAdmin: boolean;
};

export async function saveSession(session: Session): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export async function loadSession(): Promise<Session | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export async function signIn(email: string, phone?: string): Promise<Session> {
  const customer = await loginCustomer(email);
  if (!customer) throw new Error('No encontramos una cuenta con ese email. ¿Quieres registrarte?');

  const session: Session = {
    customerId:    customer.id,
    email:         customer.email,
    name:          `${customer.first_name} ${customer.last_name}`.trim(),
    phone:         customer.billing?.phone || phone || '',
    isKnownClient: true,
    isAdmin:       ADMIN_EMAILS.includes(customer.email.toLowerCase()),
  };
  await saveSession(session);
  return session;
}

export async function signUp(params: {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  password: string;
}): Promise<Session> {
  const { found, customer: existing } = await detectExistingCustomer({
    email: params.email, phone: params.phone,
    firstName: params.firstName, lastName: params.lastName,
  });

  let customer: WCCustomer;
  if (found && existing) {
    customer = existing;
  } else {
    customer = await registerCustomer({
      email: params.email, first_name: params.firstName,
      last_name: params.lastName, phone: params.phone, password: params.password,
    });
  }

  const session: Session = {
    customerId:    customer.id,
    email:         customer.email,
    name:          `${customer.first_name} ${customer.last_name}`.trim(),
    phone:         customer.billing?.phone || params.phone,
    isKnownClient: found,
    isAdmin:       ADMIN_EMAILS.includes(customer.email.toLowerCase()),
  };
  await saveSession(session);
  return session;
}
