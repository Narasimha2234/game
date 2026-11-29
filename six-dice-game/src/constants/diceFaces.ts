export const LOGO_DIE_ASSET = require('../../assets/images/logo_die.jpg');

export const DICE_FACE_ASSETS = [
  require('../../assets/dice-faces/3d/bat.png'),
  require('../../assets/dice-faces/3d/diamond.png'),
  require('../../assets/dice-faces/3d/heart.png'),
  require('../../assets/dice-faces/3d/leaf.png'),
  require('../../assets/dice-faces/3d/tree.png'),
  require('../../assets/dice-faces/3d/crown.png'),
] as const;

export const DICE_FACE_BY_NUMBER: Record<number, number> = {
  1: DICE_FACE_ASSETS[0],
  2: DICE_FACE_ASSETS[1],
  3: DICE_FACE_ASSETS[2],
  4: DICE_FACE_ASSETS[3],
  5: DICE_FACE_ASSETS[4],
  6: DICE_FACE_ASSETS[5],
};
