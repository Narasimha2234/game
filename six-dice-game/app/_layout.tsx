import 'react-native-reanimated';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePlayerStore } from '../src/store/playerStore';
import { useGameStore } from '../src/store/gameStore';
import { adManager } from '../src/ads/adManager';
import { Colors } from '../src/constants/colors';

export default function RootLayout() {
  const { isInitializing, initializePlayer } = usePlayerStore();
  const initializeGame = useGameStore((s) => s.initializeGame);

  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  useEffect(() => {
    (async () => {
      const player = await initializePlayer();
      await initializeGame(player?.soundEnabled, player?.hapticEnabled);
      adManager.initialize();
    })();
  }, [initializePlayer, initializeGame]);

  if (!fontsLoaded || isInitializing) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={Colors.accent} size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.background },
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen
            name="game"
            options={{ animation: 'slide_from_right', gestureEnabled: false }}
          />
          <Stack.Screen
            name="profile"
            options={{ animation: 'slide_from_left' }}
          />
          <Stack.Screen
            name="history"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="rewards"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="room"
            options={{ animation: 'slide_from_right', gestureEnabled: false }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loading: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
