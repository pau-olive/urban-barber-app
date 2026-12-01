import React, { useEffect, useState } from 'react';
import { Tabs } from 'expo-router';
import { FontAwesome5 } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { loadSession } from '@/services/auth';

function TabIcon({ name, color }: { name: string; color: string }) {
  return <FontAwesome5 name={name} size={17} color={color} solid />;
}

export default function TabLayout() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    loadSession().then(s => setIsAdmin(s?.isAdmin ?? false)).catch(() => {});
  }, []);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.brownDark,
        tabBarInactiveTintColor: '#AAAAAA',
        tabBarStyle: {
          backgroundColor: Colors.cream,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 9,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 9, fontWeight: '700', letterSpacing: 0.2 },
        headerStyle: { backgroundColor: Colors.cream },
        headerTintColor: Colors.brownDark,
        headerTitleStyle: { fontWeight: '800', letterSpacing: 1.5, fontSize: 13 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen name="index"    options={{ title: 'Inicio',    tabBarIcon: ({ color }) => <TabIcon name="home" color={color} />,          headerShown: false }} />
      <Tabs.Screen name="barberia" options={{ title: 'Barbería',  tabBarIcon: ({ color }) => <TabIcon name="store" color={color} />,         headerShown: false }} />
      <Tabs.Screen name="servicios" options={{ href: null }} />
      <Tabs.Screen name="reservar" options={{ title: 'Reservar',  tabBarIcon: ({ color }) => <TabIcon name="calendar-check" color={color} />, headerShown: false }} />
      <Tabs.Screen name="blog"     options={{ title: 'Blog',      tabBarIcon: ({ color }) => <TabIcon name="newspaper" color={color} />,     headerShown: false }} />
      <Tabs.Screen name="barberos" options={{ href: null }} />
      <Tabs.Screen
        name="panel"
        options={{
          title: isAdmin ? 'Panel' : 'Mis Citas',
          tabBarIcon: ({ color }) => <TabIcon name={isAdmin ? 'tachometer-alt' : 'calendar-alt'} color={color} />,
          headerShown: false,
        }}
      />
    </Tabs>
  );
}
