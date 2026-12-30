import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

// Decorative landscape. No text or hit targets depend on the illustration.
export default function DailySummit({ complete }) {
  return (
    <View pointerEvents="none" style={{ width: '100%', aspectRatio: 360 / 112 }}>
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 360 112" accessible={false}>
      <Path fill="#F5F2EC" d="M0 0H360V112H0Z" />
      <Circle cx={259} cy={49} r={34} fill={complete ? '#ECB453' : '#FB6344'} />
      <Path fill="#E8DDCC" d="M0 66L31 58L49 62L88 44L105 49L119 46L145 58L180 52L233 69L310 51L341 33L360 39V112H0Z" />
      <Path fill="#B8C6C7" d="M0 51L35 63L74 54L103 67L137 56L151 59L178 41L189 44L221 24L238 41L256 51L278 69L316 52L344 57L360 49V112H0Z" />
      <Path fill="#FFFDF5" d="M147 63L178 41L189 44L221 24L238 41L256 51L229 42L237 52L220 41L213 40L198 53L204 42L187 51L178 46Z" />
      <Path fill="#637D87" d="M104 88L139 68L162 62L178 46L175 57L185 54L171 67L194 57L220 29L214 44L224 41L208 65L229 53L244 60L237 50L267 63L285 67L309 54L334 61L360 45V112H97Z" />
      <Path fill="#365469" d="M0 60L20 63L52 78L74 75L113 85L147 76L179 79L189 76L211 79L239 70L263 73L296 62L319 67L360 48V112H0Z" />
      <Path fill="#182F3E" d="M0 76L39 79L86 90L119 92L151 97L189 92L233 93L270 86L304 80L360 65V112H0Z" />
      <Path fill="#F5F2EC" d="M149 112Q163 104 186 101T193 93Q210 98 191 103T173 112Z" />
      <Path stroke="#243D4D" strokeWidth={1.4} fill="none" d="M53 34q4-1 7 3q2-4 7-5m7-10q3-1 5 2q2-3 5-3m-1 19q3 0 5 2q2-3 5-3" />
      {complete && <Path fill="#213747" d="M220 25V6h15l-4 4 4 4h-13v11Z" />}
    </Svg>
    </View>
  );
}
