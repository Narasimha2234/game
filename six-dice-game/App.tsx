import 'react-native-reanimated';
import React, { useState, useEffect, useRef } from 'react';
import { useFonts } from 'expo-font';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { View, ActivityIndicator, StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { usePlayerStore } from './src/store/playerStore';
import { useGameStore } from './src/store/gameStore';
import { adManager } from './src/ads/adManager';
import HomeScreen, { AppScreen } from './src/screens/HomeScreen';
import GameScreen from './src/screens/GameScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RewardsScreen from './src/screens/RewardsScreen';
import { Colors } from './src/constants/colors';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function App() {
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [outgoingScreen, setOutgoingScreen] = useState<AppScreen | null>(null);
  const [historyReturnTo, setHistoryReturnTo] = useState<AppScreen>('home');
  const [isForward, setIsForward] = useState(true);

  const transitionAnim = useRef(new Animated.Value(1)).current;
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

  const transitionTo = (next: AppScreen, forward: boolean) => {
    if (next === activeScreen) return;
    if (next === 'history') {
      setHistoryReturnTo(activeScreen === 'profile' ? 'profile' : 'home');
    }

    setOutgoingScreen(activeScreen);
    setActiveScreen(next);
    setIsForward(forward);
    transitionAnim.setValue(0);

    Animated.timing(transitionAnim, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setOutgoingScreen(null);
    });
  };

  const renderScreen = (screen: AppScreen) => {
    switch (screen) {
      case 'home':
        return <HomeScreen onNavigate={(s) => transitionTo(s, true)} />;
      case 'game':
        return <GameScreen onBack={() => transitionTo('home', false)} />;
      case 'profile':
        return (
          <ProfileScreen
            onBack={() => transitionTo('home', false)}
            onOpenHistory={() => transitionTo('history', true)}
          />
        );
      case 'history':
        return <HistoryScreen onBack={() => transitionTo(historyReturnTo, false)} />;
      case 'rewards':
        return <RewardsScreen onBack={() => transitionTo('home', false)} />;
    }
  };

  const incomingTranslateX = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [isForward ? SCREEN_WIDTH * 0.22 : -SCREEN_WIDTH * 0.22, 0],
  });
  const incomingOpacity = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.15, 1],
  });

  const outgoingTranslateX = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isForward ? -SCREEN_WIDTH * 0.14 : SCREEN_WIDTH * 0.14],
  });
  const outgoingOpacity = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={styles.container}>
          {outgoingScreen !== null && (
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: outgoingOpacity,
                  transform: [{ translateX: outgoingTranslateX }],
                },
              ]}
            >
              {renderScreen(outgoingScreen)}
            </Animated.View>
          )}

          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              outgoingScreen !== null && {
                opacity: incomingOpacity,
                transform: [{ translateX: incomingTranslateX }],
              },
            ]}
          >
            {renderScreen(activeScreen)}
          </Animated.View>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundDeep,
  },
  loading: {
    flex: 1,
    backgroundColor: Colors.backgroundDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
