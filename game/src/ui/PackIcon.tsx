import type { ProductId } from '../shop/rules';
import { OpenChest, type ChestKind } from './Chest';
import { Art } from './Icon';

/** The four packs are chests. */
export const CHEST: Partial<Record<ProductId, ChestKind>> = { ultimate: 'full', big_pack: 'big', small_pack: 'small', starter: 'starter' };
/** What is sold alone. */
export const SINGLE = { no_ads: 'adfree', lives_5: 'heart', hints_5: 'hint' } as const;

/** The picture of what is sold. */
export function PackIcon({ id, size, turn, of, still }: { id: ProductId; size: number; /** Which of so many chests this is. They hop in turn. */ turn?: number; of?: number; still?: boolean }) {
  const kind = CHEST[id];
  return kind ? <OpenChest kind={kind} size={size} turn={turn} of={of} still={still} /> : <Art name={SINGLE[id as keyof typeof SINGLE]} size={size} />;
}
