import type { ProductId } from '../shop/rules';
import { OpenChest, type ChestKind, type Joy, type Troupe } from './Chest';
import { Art } from './Icon';

/** The four packs are chests. */
export const CHEST: Partial<Record<ProductId, ChestKind>> = { ultimate: 'full', big_pack: 'big', small_pack: 'small', starter: 'starter' };
/** The fuller the pack, the more ado about it. */
export const JOY: Record<ProductId, Joy> = { ultimate: 3, big_pack: 2, small_pack: 1, starter: 0, lives_5: 0, hints_5: 0, no_ads: 0 };
/** What is sold alone. */
export const SINGLE = { no_ads: 'adfree', lives_5: 'heart', hints_5: 'hint' } as const;

/** The picture of what is sold. */
export function PackIcon({ id, size, troupe }: { id: ProductId; size: number; troupe?: Troupe }) {
  const kind = CHEST[id];
  return kind ? <OpenChest kind={kind} size={size} joy={JOY[id]} troupe={troupe} /> : <Art name={SINGLE[id as keyof typeof SINGLE]} size={size} />;
}
