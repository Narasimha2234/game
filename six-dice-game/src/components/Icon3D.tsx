import React from 'react';
import { View, Text, StyleSheet, ViewStyle, Image, ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export type Icon3DVariant = 'gold' | 'wood' | 'plum' | 'emerald' | 'crimson' | 'teal';

interface Icon3DProps {
  emoji?: string;
  imageSource?: ImageSourcePropType;
  size?: number;
  variant?: Icon3DVariant;
  style?: ViewStyle;
}

const VARIANT_PALETTES: Record<
  Icon3DVariant,
  { colors: readonly [string, string, string]; border: string; lip: string }
> = {
  gold: {
    colors: ['#FEF08A', '#FACC15', '#D97706'],
    border: '#FEF9C3',
    lip: '#92400E',
  },
  wood: {
    colors: ['#A34832', '#6B2817', '#3B150E'],
    border: '#D97757',
    lip: '#240B06',
  },
  plum: {
    colors: ['#A855F7', '#6D28D9', '#3B0764'],
    border: '#D8B4FE',
    lip: '#24043E',
  },
  emerald: {
    colors: ['#34D399', '#059669', '#064E3B'],
    border: '#A7F3D0',
    lip: '#022C22',
  },
  crimson: {
    colors: ['#FB7185', '#E11D48', '#881337'],
    border: '#FECDD3',
    lip: '#4C0519',
  },
  teal: {
    colors: ['#2DD4BF', '#0D9488', '#115E59'],
    border: '#99F6E4',
    lip: '#042F2E',
  },
};

/**
 * Tactile 3D-beveled game icon medallion with top specular sheen and bottom extruded lip.
 */
const Icon3D: React.FC<Icon3DProps> = ({
  emoji,
  imageSource,
  size = 40,
  variant = 'gold',
  style,
}) => {
  const palette = VARIANT_PALETTES[variant];
  const radius = Math.round(size * 0.32);

  return (
    <View
      style={[
        styles.outerLip,
        {
          width: size,
          height: size + 3,
          borderRadius: radius,
          backgroundColor: palette.lip,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={palette.colors}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={[
          styles.face,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderColor: palette.border,
          },
        ]}
      >
        <View
          style={[
            styles.specular,
            {
              borderTopLeftRadius: radius,
              borderTopRightRadius: radius,
            },
          ]}
        />
        {imageSource ? (
          <Image
            source={imageSource}
            style={{
              width: Math.round(size * 0.82),
              height: Math.round(size * 0.82),
              borderRadius: Math.round(radius * 0.7),
            }}
            resizeMode="cover"
          />
        ) : (
          <Text style={[styles.emoji, { fontSize: Math.round(size * 0.5) }]}>{emoji}</Text>
        )}
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  outerLip: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 6,
  },
  face: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  specular: {
    position: 'absolute',
    top: 1,
    left: 4,
    right: 4,
    height: '36%',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  emoji: {
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

export default Icon3D;
