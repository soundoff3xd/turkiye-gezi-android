import React from 'react';
import { Pressable as RNPressable } from 'react-native';

/* Kaydırılan listelerdeki dokunmatik düğmeler: parmak hareket etmeye başlarsa basma sayılmasın diye
   basma tepkisi çok kısa bir gecikmeyle başlar; böylece kaydırma, düğmeye "basılı kalma"ya dönüşmez. */
export const Pressable = React.forwardRef((props: any, ref: any) => <RNPressable ref={ref} unstable_pressDelay={90} {...props} />) as unknown as typeof RNPressable;
