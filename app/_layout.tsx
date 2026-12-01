import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { loadSession } from '@/services/auth';
import { requestNotificationPermissions } from '@/services/notifications';
import { installWebAlert } from '@/services/webAlert';

installWebAlert();

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const router      = useRouter();
  const segments    = useSegments();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    loadSession()
      .then(session => {
        setChecked(true);
        requestNotificationPermissions().catch(() => {});
        const inAuth = segments[0] === 'auth';
        if (!session && !inAuth) {
          router.replace('/auth');
        } else if (session && inAuth) {
          router.replace('/(tabs)');
        }
      })
      .catch(() => {
        // AsyncStorage no disponible aún (primer arranque / emulador frío)
        setChecked(true);
        if (segments[0] !== 'auth') router.replace('/auth');
      });
  }, []);

  if (!checked) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="auth"   options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal"  options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
