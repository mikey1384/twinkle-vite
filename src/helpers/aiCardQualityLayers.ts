import { cardProps } from '~/constants/defaultValues';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';

export function isEdition2AICard(
  card: { edition?: number | string | null } | null | undefined
): boolean {
  const parsed = Number(card?.edition);
  return Number.isFinite(parsed) && parsed >= 2;
}

export interface AICardQualityLayers {
  isEdition2: boolean;
  isBlackCard: boolean;
  isGlowy: boolean;
  isGlossy: boolean;
  isGrad: boolean;
  isSparky: boolean;
  isPrism: boolean;
  isTotalMystery: boolean;
}

export function getAICardQualityLayers(card: any): AICardQualityLayers {
  const isEdition2 = isEdition2AICard(card);
  const isBurned = !!card?.isBurned;
  const props = cardProps[card?.quality] || [];
  const isTotalMystery = isTotalMysteryQuality(card?.quality) && !isBurned;
  const isBlackCard = Number(card?.level) === 6 && !isBurned;

  if (isBurned || isTotalMystery) {
    return {
      isEdition2,
      isBlackCard,
      isGlowy: false,
      isGlossy: false,
      isGrad: false,
      isSparky: false,
      isPrism: false,
      isTotalMystery
    };
  }

  // Edition 2 strict additive ladder:
  // common    -> [] (calm matte, ZERO shine/glow/sheen)
  // superior  -> glowy (signature rim glow + crisp rim edge catchlight)
  // rare      -> glowy + glossy (+ soft directional satin sheen)
  // elite     -> glowy + glossy + grad (+ prismatic/iridescent edge refraction)
  // legendary -> glowy + glossy + grad + sparky + prism (+ living holographic shimmer & ambient aura)
  // Classic (edition = 1) keeps the frozen 2.7.37 single-sided styling via useAICard.
  return {
    isEdition2,
    isBlackCard,
    isGlowy: props.includes('glowy'),
    isGlossy: props.includes('glossy'),
    isGrad: props.includes('grad'),
    isSparky: props.includes('sparky'),
    isPrism: props.includes('prism'),
    isTotalMystery: false
  };
}
