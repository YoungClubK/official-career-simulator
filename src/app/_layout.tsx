import { PortalHost } from '@rn-primitives/portal';
import * as Sentry from '@sentry/react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { GameProvider } from '@/ctx/GameContext';
import "../global.css";

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
});

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

const RootLayout: React.FC = () => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GameProvider>
        <RootLayoutNav />
        <PortalHost />
      </GameProvider>
    </GestureHandlerRootView>
  );
};

export default Sentry.wrap(RootLayout);
