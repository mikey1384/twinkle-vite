// The Name Seal recipe: one Black card of the member's own username.
export const NAME_CARD_OUTPUT = 'name_black_card';

export const makesBlackCard = (outputType: string) =>
  outputType === 'word_battle_black_card' || outputType === NAME_CARD_OUTPUT;
export const NAME_CARD_STYLE = 'name seal';
