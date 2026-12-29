// Each 2 × 2 sheet is 1122 × 1402. Align the planted paws, not the edges of
// the drawing (the tail and the waving paw change the silhouette considerably).
export const sheet = {
  width: 1122,
  height: 1402,
  cellWidth: 530,
  cellHeight: 650,
  footX: 278,
  footY: 638,
};
export const motions = [
  {
    feet: [
      [319, 639],
      [866, 640],
      [319, 1344],
      [865, 1344],
    ],
    action: [0, 1, 0, 2, 2, 3, 3, 3, 2, 0],
    beat: 115,
  },
  {
    feet: [
      [296, 637],
      [846, 636],
      [298, 1339],
      [845, 1340],
    ],
    action: [0, 1, 2, 3, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0],
    beat: 82,
  },
  {
    feet: [
      [296, 638],
      [840, 638],
      [298, 1343],
      [841, 1343],
    ],
    action: [0, 1, 1, 0, 1, 2, 3, 3, 2, 3, 2, 0],
    beat: 125,
  },
  {
    feet: [
      [285, 646],
      [839, 647],
      [285, 1349],
      [839, 1350],
    ],
    action: [0, 1, 0, 2, 2, 3, 3, 3, 3, 1, 0],
    beat: 125,
  },
] as const;

export function nextPose(index: number) {
  return (index + 1) % motions.length;
}
