// The Evergreen Library: the user's study room, drawn as vector art on a
// 400x300 grid. Palette follows the equipped room; the character (seen from
// behind) wears the equipped outfit. Ambient motion: rain on the window and a
// slowly breathing desk-lamp glow. Purely presentational.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { outfitColor, roomPalette } from '@/lib/cosmetics';

const BOOKS = ['#6E3B2E', '#C2A36B', '#2F4F3E', '#D9CFBA', '#5B4A3A', '#7F8F6E', '#8A5A3C', '#3D4C5C'];

export function RoomScene({
  roomId = 'library',
  outfitId = 'hoodie',
  focused = false,
  animated = true,
  style,
}: {
  roomId?: string;
  outfitId?: string;
  focused?: boolean;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = roomPalette(roomId);
  const cloth = outfitColor(outfitId);
  const glow = useRef(new Animated.Value(0)).current;
  const rain = useRef(new Animated.Value(0)).current;
  const [h, setH] = useState(0);

  useEffect(() => {
    if (!animated) return;
    const ease = Easing.inOut(Easing.sin);
    const g = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 2800, easing: ease, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 2800, easing: ease, useNativeDriver: true }),
      ]),
    );
    const r = Animated.loop(Animated.timing(rain, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true }));
    g.start();
    r.start();
    return () => {
      g.stop();
      r.stop();
    };
  }, [animated, glow, rain]);

  // Deterministic rain streaks (two stacked copies so the loop is seamless).
  const streaks = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, len: 6 + ((i * 7) % 8) })),
    [],
  );

  const base = focused ? 0.75 : 0.55;

  return (
    <View
      style={[{ aspectRatio: 4 / 3, width: '100%', overflow: 'hidden', backgroundColor: p.wall }, style]}
      onLayout={(e) => setH(e.nativeEvent.layout.height)}
      accessibilityRole="image"
      accessibilityLabel="Your study room: a library desk by a rainy window, lit by a lamp">
      <Svg width="100%" height="100%" viewBox="0 0 400 300">
        {/* Wall, wainscot, floor */}
        <Rect x="0" y="0" width="400" height="300" fill={p.wall} />
        <Rect x="0" y="196" width="400" height="38" fill={p.wallDark} />
        {[40, 120, 200, 280, 360].map((x) => (
          <Rect key={x} x={x - 30} y="203" width="60" height="24" rx="2" fill="none" stroke={p.trim} strokeWidth="1" opacity="0.5" />
        ))}
        <Rect x="0" y="234" width="400" height="66" fill={p.floor} />
        {[252, 272, 292].map((y) => (
          <Line key={y} x1="0" y1={y} x2="400" y2={y} stroke="#000" strokeOpacity="0.18" strokeWidth="1" />
        ))}
        <Ellipse cx="205" cy="272" rx="130" ry="20" fill={p.rug} opacity="0.9" />

        {/* Arched window */}
        <Path d="M40 175 L40 85 A55 55 0 0 1 150 85 L150 175 Z" fill={p.sky} />
        <Circle cx="122" cy="72" r="9" fill="#E9E2CC" opacity="0.85" />
        <Path d="M40 150 Q70 138 95 148 T150 142 L150 175 L40 175 Z" fill={p.hills} />
        <Path d="M40 175 L40 85 A55 55 0 0 1 150 85 L150 175 Z" fill="none" stroke={p.wood} strokeWidth="7" />
        <Line x1="95" y1="30" x2="95" y2="175" stroke={p.wood} strokeWidth="4" />
        <Line x1="40" y1="112" x2="150" y2="112" stroke={p.wood} strokeWidth="4" />
        <Rect x="32" y="173" width="126" height="8" rx="2" fill={p.wood} />

        {/* Hanging plant (glasshouse touch) */}
        <Line x1="182" y1="0" x2="182" y2="46" stroke={p.trim} strokeWidth="1" />
        <Path d="M170 46 L194 46 L190 60 L174 60 Z" fill="#8C6A4E" />
        <G fill={p.leaf}>
          <Ellipse cx="172" cy="66" rx="5" ry="9" />
          <Ellipse cx="180" cy="76" rx="4" ry="10" />
          <Ellipse cx="190" cy="70" rx="5" ry="8" />
          <Ellipse cx="176" cy="92" rx="3.5" ry="8" />
          <Ellipse cx="186" cy="88" rx="4" ry="9" />
        </G>

        {/* Bookshelf */}
        <Rect x="268" y="28" width="108" height="170" fill={p.woodDark} />
        <Rect x="268" y="28" width="108" height="170" fill="none" stroke={p.wood} strokeWidth="5" />
        {[70, 112, 154].map((y) => (
          <Rect key={y} x="268" y={y} width="108" height="5" fill={p.wood} />
        ))}
        {[
          [34, 70],
          [76, 112],
          [118, 154],
          [160, 196],
        ].map(([top, bottom], row) =>
          Array.from({ length: 9 }, (_, i) => {
            const w = 7 + ((i + row) % 3) * 2;
            const x = 276 + i * 10.5;
            const hh = bottom - top - 6 - ((i * 3 + row) % 4) * 2;
            if (row === 0 && i > 6) return null;
            return <Rect key={`${row}-${i}`} x={x} y={bottom - hh} width={w} height={hh} rx="1" fill={BOOKS[(i + row * 3) % BOOKS.length]} opacity="0.92" />;
          }),
        )}
        <Path d="M352 70 Q356 52 362 48 Q360 58 366 54 Q362 64 360 70 Z" fill={p.leaf} />
        <Rect x="350" y="62" width="14" height="9" rx="2" fill="#8C6A4E" />

        {/* Floor fern */}
        <Rect x="12" y="236" width="30" height="26" rx="4" fill="#7B5A40" />
        <G fill={p.leaf}>
          <Path d="M27 236 Q8 212 4 196 Q20 210 27 236 Z" />
          <Path d="M27 236 Q24 204 30 188 Q34 210 27 236 Z" />
          <Path d="M27 236 Q44 210 52 198 Q46 220 27 236 Z" />
        </G>

        {/* Desk */}
        <Rect x="110" y="196" width="200" height="10" rx="2" fill={p.wood} />
        <Rect x="118" y="206" width="8" height="52" fill={p.woodDark} />
        <Rect x="294" y="206" width="8" height="52" fill={p.woodDark} />
        <Path d="M150 194 L178 188 L206 194 Z" fill="#E6DCC7" />
        <Path d="M206 194 L234 188 L262 194 Z" fill="#D7CBB2" />
        <Rect x="122" y="184" width="22" height="5" fill="#6E3B2E" />
        <Rect x="124" y="179" width="18" height="5" fill="#2F4F3E" />
        <Rect x="126" y="174" width="15" height="5" fill="#C2A36B" />
        <Rect x="238" y="182" width="10" height="13" rx="2" fill="#D9CFBA" />

        {/* Lamp */}
        <Rect x="272" y="190" width="22" height="6" rx="2" fill="#2A2520" />
        <Line x1="283" y1="190" x2="276" y2="160" stroke="#2A2520" strokeWidth="3" />
        <Line x1="276" y1="160" x2="292" y2="146" stroke="#2A2520" strokeWidth="3" />
        <Path d="M282 140 L306 140 L300 156 L288 156 Z" fill="#C99A55" />

        {/* Character, seen from behind */}
        <Path d="M168 262 L168 214 Q168 204 178 204 L222 204 Q232 204 232 214 L232 262 Z" fill={p.woodDark} />
        <Path d="M170 214 Q170 178 200 176 Q230 178 230 214 Z" fill={cloth} />
        <Path d="M178 196 Q186 186 200 186 Q214 186 222 196" stroke="#000" strokeOpacity="0.12" strokeWidth="2" fill="none" />
        <Rect x="193" y="160" width="14" height="18" rx="5" fill="#C9A07E" />
        <Circle cx="200" cy="150" r="19" fill="#2B211B" />
        <Path d="M182 154 Q184 136 200 132 Q216 136 218 154 Q210 146 200 146 Q190 146 182 154 Z" fill="#3A2C22" />
      </Svg>

      {/* Lamp glow */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          opacity: animated ? glow.interpolate({ inputRange: [0, 1], outputRange: [base, base + 0.18] }) : base,
        }}>
        <Svg width="100%" height="100%" viewBox="0 0 400 300">
          <Defs>
            <RadialGradient id="lamp" cx="294" cy="160" r="150" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#F2C27A" stopOpacity="0.55" />
              <Stop offset="0.45" stopColor="#E0A85C" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#E0A85C" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="300" fill="url(#lamp)" />
        </Svg>
      </Animated.View>

      {/* Rain on the window (rectangular part of the arch) */}
      {animated && h > 0 && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: '11%', top: '20%', width: '25.5%', height: '37%', overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: h * 0.74,
              transform: [{ translateY: rain.interpolate({ inputRange: [0, 1], outputRange: [-h * 0.37, 0] }) }],
            }}>
            {[0, 50].map((offset) =>
              streaks.map((st, i) => (
                <View
                  key={`${offset}-${i}`}
                  style={{
                    position: 'absolute',
                    left: `${st.x}%`,
                    top: `${(st.y + offset) / 2}%`,
                    width: 1,
                    height: st.len,
                    backgroundColor: 'rgba(200,215,230,0.35)',
                  }}
                />
              )),
            )}
          </Animated.View>
        </View>
      )}
    </View>
  );
}
