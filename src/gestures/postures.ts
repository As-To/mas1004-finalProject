// The hand postures the classifier learns. "none" is everything else:
// a fist, a relaxed hand, holding a spoon, stirring, reaching.
export const POSTURES = ['open_palm', 'pointing', 'v_sign', 'ok_zoom', 'none'] as const;

export type Posture = (typeof POSTURES)[number];

export const POSTURE_NAMES: Record<Posture, string> = {
  open_palm: 'Open palm',
  pointing: 'Pointing',
  v_sign: 'V sign',
  ok_zoom: 'OK zoom',
  none: 'None',
};

export function isPosture(value: unknown): value is Posture {
  return typeof value === 'string' && (POSTURES as readonly string[]).includes(value);
}
