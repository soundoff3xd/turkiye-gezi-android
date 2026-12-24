import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/* Çizgi simgeler: 24'lük kutu, 1,9 kalınlık, yuvarlak uçlar (web sitesindeki takımla aynı).
   Emojiler telefondan telefona değiştiği ve temaya uymadığı için ana gezinmede bunlar kullanılır. */
export type IconName = 'map' | 'explore' | 'plan' | 'photos' | 'layers' | 'locate' | 'up' | 'down' | 'close';
export function Icon({ name, size = 24, color, filled = false }: { name: IconName; size?: number; color: string; filled?: boolean }) {
  const soft = filled ? color : 'none'; // seçili sekmede şeklin içi hafifçe dolar
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      {name === 'map' && <><Path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z" fill={soft} fillOpacity={0.18} /><Path d="M9 4v13.5M15 6.5V20" /></>}
      {name === 'explore' && <><Circle cx={12} cy={12} r={8.5} fill={soft} fillOpacity={0.18} /><Path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z" /></>}
      {name === 'plan' && <><Path d="M6.5 5h11A1.5 1.5 0 0 1 19 6.500v12a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500v-12A1.500 1.500 0 0 1 6.500 5z" fill={soft} fillOpacity={0.18} /><Path d="M9 3.500v3M15 3.500v3M8.500 11h7M8.500 15h4.500" /></>}
      {name === 'photos' && <><Path d="M4.500 7.500h3L9 5h6l1.500 2.500h3A1.500 1.500 0 0 1 21 9v8.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500V9a1.500 1.500 0 0 1 1.500-1.500z" fill={soft} fillOpacity={0.18} /><Circle cx={12} cy={13} r={3.4} /></>}
      {name === 'layers' && <><Path d="m12 3.500 8.500 4.500L12 12.500 3.500 8z" /><Path d="m3.500 12 8.500 4.500 8.500-4.500" /><Path d="m3.500 16 8.500 4.500 8.500-4.500" /></>}
      {name === 'locate' && <><Circle cx={12} cy={12} r={6} /><Circle cx={12} cy={12} r={1.6} fill={color} /><Path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500" /></>}
      {name === 'up' && <Path d="M12 19V5M6 11l6-6 6 6" />}
      {name === 'down' && <Path d="M12 5v14M6 13l6 6 6-6" />}
      {name === 'close' && <Path d="M6 6l12 12M18 6 6 18" />}
    </Svg>
  );
}
