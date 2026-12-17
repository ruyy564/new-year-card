export const IS_SMALL = typeof window !== 'undefined' && window.innerWidth < 820;
export const REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const QUALITY = {
  snowCount: IS_SMALL ? 750 : 1800,
  snowballCount: IS_SMALL ? 950 : 1500,
  starCount: IS_SMALL ? 450 : 900,
  dprMax: IS_SMALL ? 1.5 : 1.75,
};

export const PALETTE = {
  skyTop: 0x03050e,
  skyMid: 0x0f1840,
  skyHorizon: 0x2a2f6b,
  fog: 0x0d1330,
  ground: 0xdde8fb,
  treeGreen: 0x114232,
  treeSnow: 0xe6eeff,
  moon: 0xb8ccff,
};

/** Палитра игрушек и огней на большой ёлке */
export const FESTIVE_COLORS = [0xff4d4d, 0xffd166, 0x63d8ff, 0x6cf0a0, 0xc08bff, 0xfff1d0];
