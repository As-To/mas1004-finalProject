/**
 * Hand landmarks detected by MediaPipe Hand Landmarker on real photographs.
 *
 * The simulated hand in syntheticHand.ts follows my own assumptions about
 * hand proportions. These landmarks come from the real model looking at real
 * hands, so they check that the posture thresholds also hold on real data.
 * They are still photographs: they say nothing about movement, lighting in
 * a kitchen or the student's own webcam.
 *
 * Only the landmark coordinates are stored here, not the photographs.
 * Sources:
 * - MediaPipe test images (Apache License 2.0),
 *   https://storage.googleapis.com/mediapipe-assets/<source>
 * - Wikimedia Commons images released under CC0 ("commons:" sources).
 */
import type { Landmark } from '../handPosture';

export type RealHand = {
  description: string;
  source: string;
  /** Width of the photograph divided by its height. */
  aspectRatio: number;
  /** The 21 landmarks as [x, y], normalised to the photograph. */
  points: [number, number][];
};

export function landmarksOf(hand: RealHand): Landmark[] {
  return hand.points.map(([x, y]) => ({ x, y }));
}

export const REAL_HANDS = {
  openHandA: {
    description: 'Open hand seen from the back, fingers down',
    source: 'left_hands.jpg',
    aspectRatio: 720 / 382,
    points: [[0.8193, 0.0681], [0.7186, 0.1200], [0.6426, 0.2256], [0.5930, 0.3702], [0.5502, 0.4588], [0.6971, 0.4265], [0.6628, 0.6351], [0.6476, 0.7621], [0.6360, 0.8682], [0.7571, 0.4509], [0.7479, 0.6845], [0.7453, 0.8282], [0.7470, 0.9332], [0.8109, 0.4418], [0.8225, 0.6522], [0.8285, 0.7865], [0.8365, 0.8890], [0.8576, 0.4140], [0.8793, 0.5803], [0.8963, 0.6822], [0.9058, 0.7754]],
  },
  openHandB: {
    description: 'Open hand seen from the back, fingers up',
    source: 'left_hands.jpg',
    aspectRatio: 720 / 382,
    points: [[0.1740, 0.9302], [0.2771, 0.8724], [0.3540, 0.7680], [0.4071, 0.6293], [0.4508, 0.5358], [0.2997, 0.5669], [0.3371, 0.3662], [0.3516, 0.2386], [0.3620, 0.1317], [0.2400, 0.5465], [0.2491, 0.3150], [0.2539, 0.1717], [0.2544, 0.0642], [0.1863, 0.5601], [0.1783, 0.3523], [0.1765, 0.2237], [0.1711, 0.1269], [0.1388, 0.5910], [0.1205, 0.4270], [0.1090, 0.3304], [0.1024, 0.2419]],
  },
  openHandC: {
    description: 'Open hand seen from the back, fingers up',
    source: 'right_hands.jpg',
    aspectRatio: 720 / 382,
    points: [[0.8095, 0.9249], [0.7103, 0.8816], [0.6406, 0.7582], [0.5944, 0.6213], [0.5477, 0.5352], [0.6944, 0.5714], [0.6667, 0.3696], [0.6519, 0.2418], [0.6438, 0.1346], [0.7543, 0.5456], [0.7457, 0.3177], [0.7409, 0.1693], [0.7379, 0.0539], [0.8091, 0.5580], [0.8177, 0.3493], [0.8238, 0.2080], [0.8262, 0.1024], [0.8574, 0.5892], [0.8801, 0.4256], [0.8938, 0.3237], [0.9051, 0.2368]],
  },
  openHandD: {
    description: 'Open hand seen from the back, fingers down',
    source: 'right_hands.jpg',
    aspectRatio: 720 / 382,
    points: [[0.1906, 0.0723], [0.2888, 0.1170], [0.3584, 0.2378], [0.4049, 0.3749], [0.4515, 0.4636], [0.3013, 0.4230], [0.3313, 0.6295], [0.3481, 0.7552], [0.3576, 0.8597], [0.2416, 0.4463], [0.2516, 0.6811], [0.2582, 0.8309], [0.2622, 0.9462], [0.1881, 0.4353], [0.1794, 0.6465], [0.1743, 0.7851], [0.1724, 0.8862], [0.1410, 0.4071], [0.1203, 0.5740], [0.1073, 0.6760], [0.0961, 0.7615]],
  },
  fist: {
    description: 'Closed fist',
    source: 'fist.jpg',
    aspectRatio: 358 / 354,
    points: [[0.4758, 0.6620], [0.6085, 0.5570], [0.7110, 0.4315], [0.6864, 0.3198], [0.5628, 0.3198], [0.6080, 0.3013], [0.6291, 0.2124], [0.6223, 0.3319], [0.6074, 0.3683], [0.5131, 0.3175], [0.5295, 0.2451], [0.5490, 0.3809], [0.5431, 0.3880], [0.4292, 0.3449], [0.4486, 0.2725], [0.4772, 0.3967], [0.4671, 0.4096], [0.3477, 0.3729], [0.3864, 0.3272], [0.4111, 0.3978], [0.3937, 0.4105]],
  },
  pointingUp: {
    description: 'Index finger raised, thumb folded over the other fingers',
    source: 'pointing_up.jpg',
    aspectRatio: 358 / 376,
    points: [[0.4803, 0.7457], [0.5421, 0.6641], [0.5782, 0.5623], [0.5271, 0.5026], [0.4432, 0.4983], [0.4728, 0.4416], [0.4799, 0.3285], [0.4849, 0.2607], [0.4770, 0.1979], [0.3935, 0.4732], [0.4203, 0.4232], [0.4613, 0.5211], [0.4579, 0.5575], [0.3339, 0.5189], [0.3615, 0.4882], [0.4106, 0.5732], [0.4053, 0.5968], [0.2803, 0.5743], [0.3081, 0.5387], [0.3545, 0.5911], [0.3535, 0.6133]],
  },
  pointingSideways: {
    description: 'Index finger raised, photographed rotated by a quarter turn',
    source: 'pointing_up_rotated.jpg',
    aspectRatio: 376 / 358,
    points: [[0.2497, 0.4794], [0.3329, 0.5404], [0.4348, 0.5768], [0.4948, 0.5298], [0.4946, 0.4463], [0.5524, 0.4748], [0.6684, 0.4817], [0.7362, 0.4861], [0.7993, 0.4767], [0.5218, 0.3962], [0.5726, 0.4192], [0.4734, 0.4605], [0.4406, 0.4571], [0.4769, 0.3367], [0.5097, 0.3597], [0.4237, 0.4091], [0.4021, 0.4026], [0.4221, 0.2818], [0.4545, 0.3074], [0.4041, 0.3522], [0.3859, 0.3491]],
  },
  thumbUp: {
    description: 'Thumb up, four fingers folded',
    source: 'thumb_up.jpg',
    aspectRatio: 382 / 406,
    points: [[0.6377, 0.6725], [0.6355, 0.5367], [0.5739, 0.4120], [0.4985, 0.3248], [0.4750, 0.2507], [0.4085, 0.4719], [0.3381, 0.4679], [0.4414, 0.5082], [0.4807, 0.5157], [0.3939, 0.5510], [0.3418, 0.5577], [0.4623, 0.5822], [0.4727, 0.5617], [0.3950, 0.6205], [0.3425, 0.6294], [0.4499, 0.6431], [0.4651, 0.6214], [0.3961, 0.6843], [0.3582, 0.7020], [0.4256, 0.7019], [0.4421, 0.6903]],
  },
  victory: {
    description: 'V sign, thumb holding the ring and little fingers',
    source: 'victory.jpg',
    aspectRatio: 342 / 362,
    points: [[0.5180, 0.8079], [0.6061, 0.7137], [0.6272, 0.5915], [0.5273, 0.5233], [0.4257, 0.4989], [0.5596, 0.4508], [0.5746, 0.3225], [0.5781, 0.2436], [0.5813, 0.1705], [0.4684, 0.4611], [0.4403, 0.3159], [0.4240, 0.2216], [0.4042, 0.1405], [0.3949, 0.5073], [0.3610, 0.4374], [0.4174, 0.5275], [0.4537, 0.5963], [0.3319, 0.5745], [0.3095, 0.5075], [0.3563, 0.5615], [0.3948, 0.6143]],
  },
  okSign: {
    description: 'Thumb and index fingertips touching, the other fingers extended',
    source: 'commons:OK Hand Gesture (cropped).jpg',
    aspectRatio: 500 / 400,
    points: [[0.2680, 0.6930], [0.3283, 0.6483], [0.3793, 0.5891], [0.4249, 0.5545], [0.4552, 0.5080], [0.3203, 0.4663], [0.3713, 0.4269], [0.4140, 0.4506], [0.4443, 0.4885], [0.3033, 0.4495], [0.3294, 0.3480], [0.3630, 0.2869], [0.3930, 0.2377], [0.2810, 0.4562], [0.2890, 0.3494], [0.3063, 0.2810], [0.3241, 0.2315], [0.2570, 0.4855], [0.2422, 0.4075], [0.2406, 0.3447], [0.2425, 0.2920]],
  },
  pinchHoldingArrow: {
    description: 'Thumb and index finger pinching an arrow, the other fingers curled',
    source: 'commons:Archery Pinch Draw (RH).jpg',
    aspectRatio: 960 / 544,
    points: [[0.8271, 0.5834], [0.7330, 0.5599], [0.6322, 0.5013], [0.5450, 0.4563], [0.4740, 0.4180], [0.5859, 0.3619], [0.4868, 0.4351], [0.5078, 0.5294], [0.5520, 0.5650], [0.6088, 0.4181], [0.5187, 0.5183], [0.5545, 0.6042], [0.5993, 0.6337], [0.6280, 0.4867], [0.5622, 0.5806], [0.5953, 0.6504], [0.6371, 0.6690], [0.6422, 0.5411], [0.5915, 0.6145], [0.6191, 0.6558], [0.6554, 0.6529]],
  },
} satisfies Record<string, RealHand>;
