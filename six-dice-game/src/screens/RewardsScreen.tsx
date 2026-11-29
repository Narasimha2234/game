import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as React from 'react';
import {
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  Carousel,
  type CarouselAnimation,
  type CarouselItemAnimation,
  type CarouselRef,
  type CarouselRenderItem,
} from 'react-native-reanimated-carousel';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BackButton3D from '../components/BackButton3D';
import Icon3D from '../components/Icon3D';
import AdBanner from '../components/AdBanner';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { adManager } from '../ads/adManager';

interface RewardsScreenProps {
  onBack: () => void;
}

type Kind = 'seven' | 'bar' | 'dollar' | 'crown' | 'heart' | 'diamond' | 'leaf' | 'bat';

// Each reel is two shuffled runs of the eight symbols (16 symbols per reel).
const REELS: Kind[][] = [
  'heart bat diamond dollar leaf bar seven crown crown diamond bar dollar bat seven leaf heart',
  'diamond bar seven heart leaf bat dollar crown seven crown diamond bar dollar leaf heart bat',
  'seven leaf diamond bar bat dollar heart crown bar seven diamond dollar leaf heart bat crown',
].map((reel) => reel.split(' ') as Kind[]);

const PAYS: { label: string; kinds: Kind[]; win: number }[] = [
  { label: 'Jackpot', kinds: ['seven', 'seven', 'seven'], win: 300 },
  { label: 'Any three', kinds: ['crown', 'crown', 'crown'], win: 100 },
  { label: 'Any pair', kinds: ['diamond', 'diamond'], win: 10 },
];

const RESULT_TEXT: Record<number, string> = {
  0: 'So close. Try again!',
  10: 'Two of a kind! +₹10',
  100: 'Three of a kind! +₹100',
  300: 'JACKPOT! +₹300',
};

// Same easing on every reel, longer durations so they stop left to right.
const REEL_ANIMATIONS: CarouselAnimation[] = [0, 1, 2].map((k) => ({
  type: 'timing',
  duration: 1500 + k * 550,
  easing: Easing.bezier(0.12, 0.75, 0.2, 1),
}));

const FACE_BY_KIND: Partial<Record<Kind, number>> = {
  bat: 1,
  diamond: 2,
  heart: 3,
  leaf: 4,
  crown: 6,
};

function payout([a, b, c]: Kind[]): number {
  if (a === b && b === c) return a === 'seven' ? 300 : 100;
  if (a === b || b === c || a === c) return 10;
  return 0;
}

const RewardsScreen: React.FC<RewardsScreenProps> = ({ onBack }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { walletBalance, refillWallet } = usePlayerStore();
  const { soundEnabled, hapticEnabled, toggleSound } = useGameStore();

  const cabW = width - 36;
  const reelW = (cabW - 2 * (9 + 14 + 10)) / 3;
  const room = height - insets.top - insets.bottom - 410;
  const itemSize = Math.round(Math.max(48, Math.min(reelW * 0.94, room / 3.3)));
  const reelH = Math.round(itemSize * 3.3);

  const reels = [
    React.useRef<CarouselRef>(null),
    React.useRef<CarouselRef>(null),
    React.useRef<CarouselRef>(null),
  ];
  const round = React.useRef({
    active: false,
    stopped: 0,
    got: REELS.map((r) => r[0]),
  });

  const [spinning, setSpinning] = React.useState(false);
  const [loadingAd, setLoadingAd] = React.useState(false);
  const [win, setWin] = React.useState(0);
  const [message, setMessage] = React.useState('Watch an ad & hit SPIN to win!');

  React.useEffect(() => {
    adManager.preloadRewarded();
  }, []);

  const spin = async () => {
    if (round.current.active || loadingAd) return;

    if (hapticEnabled && Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setLoadingAd(true);
    setMessage('Loading reward ad…');
    const earned = await adManager.showRewardedSpinAd();
    setLoadingAd(false);

    if (!earned) {
      setMessage('Watch the full ad to unlock a free spin!');
      return;
    }

    round.current = { ...round.current, active: true, stopped: 0 };
    setSpinning(true);
    setWin(0);
    setMessage('Spinning…');
    reels.forEach((ref, k) => {
      ref.current?.next({ count: 24 + Math.floor(Math.random() * 16) + k * 6 });
    });
  };

  // Stable, so the reels' pan gestures are not rebuilt on every render.
  const onReelStop = React.useCallback(
    async (k: number, index: number) => {
      const r = round.current;
      r.got[k] = REELS[k][index % REELS[k].length];
      if (!r.active) return;
      if (hapticEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      if (++r.stopped < 3) return;
      r.active = false;
      const amount = payout(r.got);
      if (amount > 0) {
        await refillWallet(amount);
        if (hapticEnabled && Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
      setSpinning(false);
      setWin(amount);
      setMessage(RESULT_TEXT[amount] || 'Spin again!');
    },
    [hapticEnabled, refillWallet]
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <StatusBar barStyle="light-content" backgroundColor="#14031F" />
      <LinearGradient
        colors={['#4A1275', '#2B0A47', '#14031F']}
        locations={[0, 0.35, 0.8]}
        style={StyleSheet.absoluteFill}
      />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <BackButton3D onPress={onBack} />
        <MarqueeLights fast={spinning} />
        <TouchableOpacity onPress={toggleSound} activeOpacity={0.8}>
          <Icon3D
            emoji={soundEnabled ? '🔊' : '🔇'}
            size={34}
            variant={soundEnabled ? 'plum' : 'wood'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.column}>
        {/* Neon Title */}
        <View>
          <Text style={[styles.title, NEON, styles.titleHalo]}>FREE COINS</Text>
          <Text style={[styles.title, NEON]}>FREE COINS</Text>
        </View>

        {/* Gold & Crimson Slot Cabinet */}
        <LinearGradient
          colors={['#F8DA7E', '#E9B949', '#B9832A']}
          style={[styles.cabinet, { width: cabW }]}
        >
          <LinearGradient colors={['#9B111E', '#5E0A12']} style={styles.cabinetInner}>
            {reels.map((ref, k) => (
              <Reel
                key={k}
                reel={k}
                reelRef={ref}
                width={reelW}
                height={reelH}
                itemSize={itemSize}
                scrollEnabled={!spinning}
                onStop={onReelStop}
              />
            ))}
            <View style={styles.payline} pointerEvents="none" />
          </LinearGradient>
        </LinearGradient>

        {/* Message + Wallet / Spin / Win */}
        <View style={{ width: cabW, alignItems: 'center', gap: 14 }}>
          <SwapText text={message} />
          <View style={[styles.row, { alignSelf: 'stretch', gap: 10 }]}>
            <Meter label="WALLET" value={walletBalance} prefix="₹" />
            <SpinButton onPress={spin} disabled={spinning || loadingAd} />
            <Meter label="WON" value={win} prefix="+₹" />
          </View>
        </View>

        <Paytable width={cabW} />
      </View>

      {/* Bottom Banner Ad */}
      <AdBanner style={{ marginTop: 6 }} />
    </View>
  );
};

const Reel = React.memo(function Reel(props: {
  reel: number;
  reelRef: React.RefObject<CarouselRef | null>;
  width: number;
  height: number;
  itemSize: number;
  scrollEnabled: boolean;
  onStop: (reel: number, index: number) => void;
}) {
  const { reel, reelRef, width, height, itemSize, scrollEnabled, onStop } = props;

  // Symbols ride a cylinder, 24° apart, and vanish once they turn edge-on.
  const radius = itemSize * 2.39;
  const itemAnimation = React.useCallback<CarouselItemAnimation>(
    (value) => {
      'worklet';
      const theta = Math.max(-90, Math.min(90, value * 24));
      return {
        transform: [
          { perspective: 600 },
          {
            translateY:
              (height - itemSize) / 2 +
              radius * Math.sin((theta * Math.PI) / 180),
          },
          { rotateX: `${-theta}deg` },
        ],
      };
    },
    [height, itemSize, radius]
  );

  const onSnapToItem = React.useCallback(
    (index: number) => onStop(reel, index),
    [onStop, reel]
  );

  const renderItem = React.useCallback<CarouselRenderItem<Kind>>(
    ({ item }) => (
      <View style={styles.center}>
        <SlotSymbol kind={item} size={itemSize * 0.62} />
      </View>
    ),
    [itemSize]
  );

  return (
    <View style={[styles.reel, { width, height }]}>
      <LinearGradient
        colors={['#E9E4D8', '#FFFDF6', '#FFFDF6', '#E2DCCD']}
        locations={[0, 0.4, 0.6, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <Carousel
        ref={reelRef}
        orientation="vertical"
        loop
        data={REELS[reel]}
        itemSize={itemSize}
        style={{ width, height }}
        animation={REEL_ANIMATIONS[reel]}
        scrollEnabled={scrollEnabled}
        itemAnimation={itemAnimation}
        onSnapToItem={onSnapToItem}
        renderItem={renderItem}
      />
      <LinearGradient
        colors={[
          'rgba(0,0,0,0.55)',
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0.55)',
        ]}
        locations={[0, 0.3, 0.7, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
});

const SlotSymbol = React.memo(function SlotSymbol({
  kind,
  size,
}: {
  kind: Kind;
  size: number;
}) {
  if (kind === 'seven' || kind === 'dollar') {
    const [char, color, shade] =
      kind === 'seven'
        ? ['7', '#E11D48', '#7F1D1D']
        : ['$', '#B45309', '#6B2F06'];
    const font = { fontSize: size * 1.05, lineHeight: size * 1.15 };
    const offset = size * 0.04;
    return (
      <View>
        <Text
          style={[
            styles.glyph,
            font,
            { position: 'absolute', left: offset, top: offset, color: shade },
          ]}
        >
          {char}
        </Text>
        <Text style={[styles.glyph, font, { color }]}>{char}</Text>
      </View>
    );
  }

  if (kind === 'bar') {
    const badge = {
      paddingVertical: size * 0.14,
      paddingHorizontal: size * 0.2,
      borderRadius: size * 0.12,
    };
    return (
      <View style={[styles.bar, badge, { borderWidth: Math.max(1.5, size * 0.04) }]}>
        <Text
          style={[
            styles.glyph,
            {
              fontSize: size * 0.38,
              letterSpacing: size * 0.025,
              color: '#fff',
            },
          ]}
        >
          BAR
        </Text>
      </View>
    );
  }

  const faceNum = FACE_BY_KIND[kind] || 6;
  return (
    <Image
      source={DICE_FACE_BY_NUMBER[faceNum]}
      style={{ width: size, height: size }}
      resizeMode="contain"
    />
  );
});

function MarqueeLights({ fast }: { fast: boolean }) {
  const tick = useSharedValue(0);
  React.useEffect(() => {
    tick.value = 0;
    const duration = fast ? 300 : 1200;
    tick.value = withRepeat(
      withTiming(1, { duration, easing: Easing.linear }),
      -1
    );
    return () => cancelAnimation(tick);
  }, [fast, tick]);

  const even = useAnimatedStyle(() => ({
    opacity: tick.value < 0.5 ? 1 : 0.2,
  }));
  const odd = useAnimatedStyle(() => ({
    opacity: tick.value < 0.5 ? 0.2 : 1,
  }));

  return (
    <View style={[styles.row, { gap: 10 }]}>
      {Array.from({ length: 10 }, (_, i) => (
        <Animated.View key={i} style={[styles.bulb, i % 2 ? odd : even]} />
      ))}
    </View>
  );
}

function SwapText({ text }: { text: string }) {
  const shown = useSharedValue(1);
  React.useEffect(() => {
    shown.value = 0;
    shown.value = withTiming(1, {
      duration: 350,
      easing: Easing.out(Easing.quad),
    });
  }, [text, shown]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 6 }],
  }));

  return <Animated.Text style={[styles.message, style]}>{text}</Animated.Text>;
}

function Meter({
  label,
  value,
  prefix = '',
}: {
  label: string;
  value: number;
  prefix?: string;
}) {
  return (
    <View style={styles.meter}>
      <Text style={styles.caption}>{label}</Text>
      <Text style={styles.meterValue} numberOfLines={1} adjustsFontSizeToFit>
        {prefix}
        {Number(value).toLocaleString('en-IN')}
      </Text>
    </View>
  );
}

function SpinButton({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Spin"
    >
      {({ pressed }) => (
        <View style={[styles.spin, disabled && { opacity: 0.7 }]}>
          <View style={styles.spinLip} />
          <LinearGradient
            colors={['#FF4D6D', '#C9184A']}
            style={[
              styles.spinFace,
              { transform: [{ translateY: pressed && !disabled ? 4 : 0 }] },
            ]}
          >
            <Text style={styles.spinText}>{disabled ? '...' : 'SPIN'}</Text>
          </LinearGradient>
        </View>
      )}
    </Pressable>
  );
}

function Paytable({ width }: { width: number }) {
  return (
    <View style={[styles.paytable, { width }]}>
      <View style={styles.row}>
        <Text style={styles.caption}>PAYOUTS</Text>
        <Text style={styles.caption}>FREE TO SPIN</Text>
      </View>
      <View style={[styles.row, { gap: 8 }]}>
        {PAYS.map((pay) => (
          <View key={pay.label} style={styles.payCell}>
            <View style={[styles.row, { height: 22, gap: 3 }]}>
              {pay.kinds.map((kind, i) => (
                <SlotSymbol key={i} kind={kind} size={18} />
              ))}
            </View>
            <Text style={styles.payWin}>+₹{pay.win}</Text>
            <Text style={styles.payLabel}>{pay.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const GOLD = '#FFE27A';
const LILAC = '#C9B6E4';
const row = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
} as const;

const NEON = {
  textShadowColor: '#FF4FD8',
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: 10,
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#14031F',
  },
  topBar: {
    ...row,
    height: 52,
    paddingHorizontal: 16,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  row,
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulb: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: GOLD,
    shadowColor: GOLD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 5,
    elevation: 4,
  },
  title: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 2.6,
    color: GOLD,
    textAlign: 'center',
  },
  titleHalo: {
    position: 'absolute',
    left: 0,
    right: 0,
    textShadowRadius: 24,
  },
  cabinet: {
    padding: 6,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.75,
    shadowRadius: 16,
    elevation: 14,
  },
  cabinetInner: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#8A6512',
  },
  reel: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  payline: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: '50%',
    height: 4,
    marginTop: -2,
    borderRadius: 2,
    backgroundColor: 'rgba(255,226,122,0.75)',
    shadowColor: GOLD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 6,
  },
  glyph: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    textAlign: 'center',
    includeFontPadding: false,
  },
  bar: {
    backgroundColor: '#111111',
    borderColor: '#E9B949',
  },
  message: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 24,
    color: GOLD,
    textAlign: 'center',
  },
  meter: {
    flex: 1,
    height: 60,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    gap: 2,
    backgroundColor: '#0E0217',
    borderWidth: 1,
    borderColor: 'rgba(233,185,73,0.35)',
  },
  caption: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 9.5,
    letterSpacing: 1.4,
    color: LILAC,
  },
  meterValue: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    fontSize: 18,
    lineHeight: 22,
    color: GOLD,
  },
  spin: {
    width: 132,
    height: 64,
  },
  spinLip: {
    position: 'absolute',
    top: 6,
    left: 0,
    right: 0,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#800F2F',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  spinFace: {
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinText: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    fontSize: 21,
    letterSpacing: 2.4,
    color: '#FFFFFF',
  },
  paytable: {
    padding: 14,
    gap: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(10,0,20,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(233,185,73,0.22)',
  },
  payCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  payWin: {
    fontFamily: 'Outfit_700Bold',
    fontWeight: '800',
    fontSize: 14,
    lineHeight: 18,
    color: GOLD,
  },
  payLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 10,
    color: LILAC,
  },
});

export default RewardsScreen;
