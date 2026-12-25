/** Purchases through Google Play and the App Store, without a server. Products and prices live in the stores, see PRODUCTS for the ids. */
import { finishTransaction, fetchProducts, getAvailablePurchases, initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase, type Purchase } from 'expo-iap';
import { Platform } from 'react-native';
import { testBilling, type Billing, type Bought } from './testBilling';
import { TEST_SHOP } from './ids';
import { productOf, PRODUCTS, type ProductId } from './rules';
import { wallet } from './wallet';

let waiting: ((r: Bought) => void) | null = null;
const answer = (r: Bought) => {
  waiting?.(r);
  waiting = null;
};

/** Hands out first, tells the store after. If the app dies in between, the store reports the purchase again and the receipt keeps it from counting twice. */
async function deliver(p: Purchase) {
  const product = productOf(p.productId);
  // A payment in cash or by a parent can stay pending for days. It arrives here again once it is paid.
  if (!product || p.purchaseState !== 'purchased') return;
  await wallet.grant(product.id, (Platform.OS === 'android' && p.purchaseToken) || p.id);
  await finishTransaction({ purchase: p, isConsumable: !product.once });
}

let line: Promise<boolean> | null = null;
/** Connects once, and again after a failure. */
function connect(): Promise<boolean> {
  line ??= initConnection()
    .then(Boolean)
    .catch(() => false)
    .then((ok) => {
      if (!ok) line = null;
      return ok;
    });
  return line;
}

async function collect() {
  if (!(await connect())) return false;
  for (const p of await getAvailablePurchases()) await deliver(p);
  return true;
}

const storeBilling: Billing = {
  test: false,
  start: () => {
    purchaseUpdatedListener((p) => {
      deliver(p).then(
        () => answer(p.purchaseState === 'purchased' ? 'done' : 'cancelled'),
        () => answer('failed'),
      );
    });
    purchaseErrorListener((e) => answer(e.code === 'user-cancelled' ? 'cancelled' : 'failed'));
    collect().catch(() => {});
  },
  prices: async () => {
    try {
      if (!(await connect())) return null;
      const list = await fetchProducts({ skus: PRODUCTS.map((p) => p.id), type: 'in-app' });
      return list?.length ? Object.fromEntries(list.map((p) => [p.id, p.displayPrice])) : null;
    } catch {
      return null;
    }
  },
  buy: async (id: ProductId) => {
    if (!(await connect())) return 'failed';
    answer('cancelled');
    return new Promise<Bought>((resolve) => {
      waiting = resolve;
      requestPurchase({ request: { apple: { sku: id }, google: { skus: [id] } }, type: 'in-app' }).catch(() => answer('failed'));
    });
  },
  restore: () => collect().catch(() => false),
};

export const billing: Billing = TEST_SHOP ? testBilling : storeBilling;
