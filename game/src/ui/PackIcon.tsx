import type { ProductId } from '../shop/rules';
import type { ArtName } from './art';
import { Art } from './Icon';

const PICTURE: Record<ProductId, ArtName> = { ultimate: 'full', big_pack: 'big', small_pack: 'small', starter: 'starter', no_ads: 'adfree', lives_5: 'heart', hints_5: 'hint' };

/** The picture of what is sold. The four packs are chests. */
export const PackIcon = ({ id, size }: { id: ProductId; size: number }) => <Art name={PICTURE[id]} size={size} />;
