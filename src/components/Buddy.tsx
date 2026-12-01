import { useEffect, useRef } from 'react';
import { Animated, Easing, View, type ViewStyle } from 'react-native';

/**
 * The study buddy from the prototype, drawn with plain Views on a 200×200
 * grid (scaled to `size`) and gently bobbing.
 */
export function Buddy({ size, outfit, skin = '#f0c48a' }: { size: number; outfit: string; skin?: string }) {
  const k = size / 200;
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const ease = Easing.inOut(Easing.ease);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1200, easing: ease, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1200, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  const box = (x: number, y: number, w: number, h: number, r: number, bg: string, extra?: ViewStyle): ViewStyle => ({
    position: 'absolute',
    left: x * k,
    top: y * k,
    width: w * k,
    height: h * k,
    borderRadius: r * k,
    backgroundColor: bg,
    ...extra,
  });

  return (
    <View style={{ width: size, height: size }} accessibilityLabel="Your study buddy">
      {/* Shadow stays on the ground while the buddy bobs. */}
      <View style={box(45, 175, 110, 20, 55, 'rgba(0,0,0,0.18)')} />
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * k] }) }],
        }}>
        <View style={box(60, 95, 80, 75, 26, outfit)} />
        <View style={box(58, 28, 84, 84, 42, skin)} />
        <View style={box(79, 63, 10, 10, 5, '#2a2a2a')} />
        <View style={box(111, 63, 10, 10, 5, '#2a2a2a')} />
        <View
          style={box(86, 78, 28, 12, 0, 'transparent', {
            borderBottomWidth: 3 * k,
            borderColor: '#2a2a2a',
            borderBottomLeftRadius: 14 * k,
            borderBottomRightRadius: 14 * k,
          })}
        />
        <View style={box(40, 110, 26, 46, 12, outfit)} />
        <View style={box(134, 110, 26, 46, 12, outfit)} />
        <View style={box(70, 150, 60, 18, 5, '#6b4a2e')} />
      </Animated.View>
    </View>
  );
}
