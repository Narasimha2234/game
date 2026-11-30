import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { DICE_FACE_BY_NUMBER } from '../constants/diceFaces';
import { useGameAudio } from '../hooks/useGameAudio';
import type { RoomRoundPhase } from '../room/types';

// Active frames used across the continuous 15-frame dealer choreography
const ACTIVE_FRAME_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;
const SHAKE_SEQUENCE = [3, 11, 4, 12] as const;

const DEALER_FRAMES: Record<number, number> = {
  2: require('../../assets/images/dealer/frame_2.png'),
  3: require('../../assets/images/dealer/frame_3.png'),
  4: require('../../assets/images/dealer/frame_4.png'),
  5: require('../../assets/images/dealer/frame_5.png'),
  6: require('../../assets/images/dealer/frame_6.png'),
  7: require('../../assets/images/dealer/frame_7.png'),
  8: require('../../assets/images/dealer/frame_8.png'),
  9: require('../../assets/images/dealer/frame_9.png'),
  10: require('../../assets/images/dealer/frame_10.png'),
  11: require('../../assets/images/dealer/frame_11.png'),
  12: require('../../assets/images/dealer/frame_12.png'),
  13: require('../../assets/images/dealer/frame_13.png'),
  14: require('../../assets/images/dealer/frame_14.png'),
  15: require('../../assets/images/dealer/frame_15.png'),
};

const SPRITE_ASPECT = 340 / 380;

// Exact spot under the closed box in frame_6 / frame_14 / frame_15
const BOX_UNDER_X_PCT = 0.50;
const BOX_UNDER_Y_PCT = 0.70;

// Exact mouth of the tilted open shaker box in frame_9 (Collect Reach)
const BOX_MOUTH_X_PCT = 0.48;
const BOX_MOUTH_Y_PCT = 0.67;

// Tight, natural 3x2 cluster centered directly where the box is lifted
const DICE_SLOTS = [
  { xPct: 0.37, yPct: 0.66, rot: -10 },
  { xPct: 0.50, yPct: 0.65, rot: 6 },
  { xPct: 0.63, yPct: 0.67, rot: -5 },
  { xPct: 0.39, yPct: 0.75, rot: 8 },
  { xPct: 0.52, yPct: 0.74, rot: -7 },
  { xPct: 0.64, yPct: 0.76, rot: 5 },
];

interface AnimatedTableDieProps {
  value: number;
  index: number;
  stageWidth: number;
  stageHeight: number;
  mode: 'revealed' | 'collecting';
}

const AnimatedTableDie: React.FC<AnimatedTableDieProps> = ({
  value,
  index,
  stageWidth,
  stageHeight,
  mode,
}) => {
  const slot = DICE_SLOTS[index] ?? DICE_SLOTS[0];
  const dieSize = Math.max(24, Math.round(stageWidth * 0.10));

  const boxCenterX = BOX_UNDER_X_PCT * stageWidth - dieSize / 2;
  const boxCenterY = BOX_UNDER_Y_PCT * stageHeight - dieSize / 2;
  const slotX = slot.xPct * stageWidth - dieSize / 2;
  const slotY = slot.yPct * stageHeight - dieSize / 2;
  const mouthX = BOX_MOUTH_X_PCT * stageWidth - dieSize / 2;
  const mouthY = BOX_MOUTH_Y_PCT * stageHeight - dieSize / 2;

  const translateX = useSharedValue(mode === 'revealed' ? boxCenterX : slotX);
  const translateY = useSharedValue(mode === 'revealed' ? boxCenterY : slotY);
  const scale = useSharedValue(mode === 'revealed' ? 0.25 : 1);
  const opacity = useSharedValue(mode === 'revealed' ? 0 : 1);
  const rotation = useSharedValue(mode === 'revealed' ? 0 : slot.rot);

  useEffect(() => {
    if (mode === 'revealed') {
      translateX.value = boxCenterX;
      translateY.value = boxCenterY;
      scale.value = 0.25;
      opacity.value = 0;
      rotation.value = 0;

      const delay = index * 30;
      translateX.value = withDelay(
        delay,
        withTiming(slotX, { duration: 260, easing: Easing.out(Easing.cubic) }),
      );
      translateY.value = withDelay(
        delay,
        withTiming(slotY, { duration: 260, easing: Easing.out(Easing.cubic) }),
      );
      scale.value = withDelay(
        delay,
        withSequence(
          withTiming(1.1, { duration: 180, easing: Easing.out(Easing.back(1.4)) }),
          withTiming(1, { duration: 100 }),
        ),
      );
      rotation.value = withDelay(
        delay,
        withTiming(slot.rot, { duration: 260, easing: Easing.out(Easing.cubic) }),
      );
      opacity.value = withDelay(delay, withTiming(1, { duration: 130 }));
    } else {
      // Sweep smoothly into the open shaker box mouth as the dealer's second hand gathers them
      translateX.value = slotX;
      translateY.value = slotY;
      scale.value = 1;
      opacity.value = 1;
      rotation.value = slot.rot;

      const delay = index * 65;
      const arcY = Math.min(slotY, mouthY) - dieSize * 0.45;

      translateX.value = withDelay(
        delay,
        withTiming(mouthX, { duration: 420, easing: Easing.inOut(Easing.cubic) }),
      );
      translateY.value = withDelay(
        delay,
        withSequence(
          withTiming(arcY, { duration: 190, easing: Easing.out(Easing.quad) }),
          withTiming(mouthY, { duration: 230, easing: Easing.in(Easing.cubic) }),
        ),
      );
      scale.value = withDelay(
        delay,
        withTiming(0.2, { duration: 420, easing: Easing.in(Easing.quad) }),
      );
      rotation.value = withDelay(
        delay,
        withTiming(slot.rot + 90, { duration: 420 }),
      );
      opacity.value = withDelay(delay + 280, withTiming(0, { duration: 140 }));
    }
  }, [
    mode,
    index,
    dieSize,
    boxCenterX,
    boxCenterY,
    slotX,
    slotY,
    mouthX,
    mouthY,
    slot.rot,
    translateX,
    translateY,
    scale,
    opacity,
    rotation,
  ]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
    opacity: opacity.value,
  }));

  const faceSource = DICE_FACE_BY_NUMBER[value] ?? DICE_FACE_BY_NUMBER[1];

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.dieCard,
        {
          width: dieSize,
          height: dieSize,
          borderRadius: Math.round(dieSize * 0.22),
        },
        animStyle,
      ]}
    >
      <Image source={faceSource} style={styles.dieImage} resizeMode="contain" />
    </Animated.View>
  );
};

interface DealerTableStageProps {
  phase: RoomRoundPhase;
  roundNumber: number;
  diceResults: number[];
}

const DealerTableStage: React.FC<DealerTableStageProps> = ({
  phase,
  roundNumber,
  diceResults,
}) => {
  const { playRoll, playLand, stopAll } = useGameAudio();
  const [activeFrame, setActiveFrame] = useState<number>(6);
  const [wrapSize, setWrapSize] = useState({ width: 340, height: 360 });
  const [tableDiceMode, setTableDiceMode] = useState<
    'hidden' | 'revealed' | 'collecting'
  >('hidden');
  const [visibleDice, setVisibleDice] = useState<number[]>([]);

  // Start with [1..6] so Round 1 also shows dice on the table being collected into the box
  const lastRevealedDiceRef = useRef<number[]>([1, 2, 3, 4, 5, 6]);
  const latestDiceRef = useRef<number[]>(diceResults);
  const lastPhaseKeyRef = useRef<string>('');
  const audioRef = useRef({ playRoll, playLand, stopAll });
  audioRef.current = { playRoll, playLand, stopAll };

  if (diceResults.length === 6) {
    latestDiceRef.current = diceResults;
    lastRevealedDiceRef.current = diceResults;
  }

  useEffect(() => {
    return () => {
      audioRef.current.stopAll();
    };
  }, []);

  useEffect(() => {
    const phaseKey = `${roundNumber}_${phase}`;
    if (lastPhaseKeyRef.current === phaseKey) {
      return;
    }
    lastPhaseKeyRef.current = phaseKey;

    const timers: ReturnType<typeof setTimeout>[] = [];
    let shakeInterval: ReturnType<typeof setInterval> | null = null;

    const clearShake = () => {
      if (shakeInterval) {
        clearInterval(shakeInterval);
        shakeInterval = null;
      }
    };

    if (phase === 'SHAKING') {
      // Continuous non-pausing sequence:
      // Collect Reach (9) -> Collect Drop (10) -> Cover (2) -> Shake loop (3,11,4,12) -> Lower (13) -> Place (5)
      setActiveFrame(9);
      setVisibleDice([...lastRevealedDiceRef.current]);
      setTableDiceMode('collecting');

      timers.push(
        setTimeout(() => {
          setTableDiceMode('hidden');
          setActiveFrame(10); // Drop dice into box with second hand
        }, 800),
      );

      timers.push(
        setTimeout(() => {
          setActiveFrame(2); // Cover open mouth with palm
        }, 1250),
      );

      timers.push(
        setTimeout(() => {
          let step = 0;
          setActiveFrame(SHAKE_SEQUENCE[0]);
          audioRef.current.playRoll();
          shakeInterval = setInterval(() => {
            step = (step + 1) % SHAKE_SEQUENCE.length;
            setActiveFrame(SHAKE_SEQUENCE[step]);
          }, 120);
        }, 1650),
      );

      timers.push(
        setTimeout(() => {
          clearShake();
          setActiveFrame(13); // Lowering box toward table
        }, 3950),
      );

      timers.push(
        setTimeout(() => {
          setActiveFrame(5); // Placed upside-down on felt
          audioRef.current.playLand();
        }, 4400),
      );
    } else if (phase === 'BETTING_OPEN') {
      clearShake();
      setTableDiceMode('hidden');
      setActiveFrame(6); // Closed box sitting on table for 15s betting
    } else if (phase === 'ROLLING') {
      clearShake();
      setTableDiceMode('hidden');
      setActiveFrame(14);
    } else if (phase === 'SETTLED') {
      clearShake();
      // Continuous reveal sequence: Grip (14) -> Lift Halfway (15 + dice emerge) -> Lift High (7) -> Open Reveal (8)
      setActiveFrame(14);
      setTableDiceMode('hidden');

      timers.push(
        setTimeout(() => {
          setActiveFrame(15);
          const revealed =
            latestDiceRef.current.length === 6
              ? latestDiceRef.current
              : lastRevealedDiceRef.current;
          if (revealed.length === 6) {
            setVisibleDice([...revealed]);
            setTableDiceMode('revealed');
          }
          audioRef.current.playLand();
        }, 240),
      );

      timers.push(
        setTimeout(() => {
          setActiveFrame(7);
        }, 520),
      );

      timers.push(
        setTimeout(() => {
          setActiveFrame(8);
        }, 820),
      );
    }

    return () => {
      for (const t of timers) clearTimeout(t);
      clearShake();
    };
  }, [phase, roundNumber]);

  const stageWidth = Math.max(
    180,
    Math.min(wrapSize.width, wrapSize.height * SPRITE_ASPECT),
  );
  const stageHeight = stageWidth / SPRITE_ASPECT;

  return (
    <View
      style={styles.outerWrap}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setWrapSize({ width, height });
        }
      }}
    >
      <View
        style={[
          styles.stageBox,
          { width: stageWidth, height: stageHeight },
        ]}
      >
        {ACTIVE_FRAME_NUMBERS.map((num) => (
          <Image
            key={num}
            source={DEALER_FRAMES[num]}
            fadeDuration={0}
            style={[
              styles.dealerImage,
              { opacity: activeFrame === num ? 1 : 0 },
            ]}
            resizeMode="contain"
          />
        ))}

        {tableDiceMode !== 'hidden' &&
          visibleDice.length === 6 &&
          visibleDice.map((val, idx) => (
            <AnimatedTableDie
              key={`${roundNumber}_${tableDiceMode}_${idx}`}
              value={val}
              index={idx}
              stageWidth={stageWidth}
              stageHeight={stageHeight}
              mode={tableDiceMode}
            />
          ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageBox: {
    position: 'relative',
  },
  dealerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  dieCard: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#FFFDF5',
    borderWidth: 1.5,
    borderColor: '#D97706',
    padding: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 3,
    elevation: 5,
  },
  dieImage: {
    width: '100%',
    height: '100%',
  },
});

export default DealerTableStage;
