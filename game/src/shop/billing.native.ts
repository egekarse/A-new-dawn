/** Purchases through Google Play and the App Store, without a server. Products and prices live in the stores, see PRODUCTS for the ids. */
import { finishTransaction, fetchProducts, getAvailablePurchases, getPendingTransactionsIOS, initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase, type Purchase } from 'expo-iap';
import { Platform } from 'react-native';
import { testBilling, type Billing, type Bought } from './testBilling';
import { TEST_SHOP } from './ids';
import { productOf, PRODUCTS, type ProductId } from './rules';
import { wallet } from './wallet';

let waiting: { id: ProductId; tell: (r: Bought) => void } | null = null;
/** `id`: only an answer for whoever buys this. Something paid for days ago can arrive while something else is being bought. */
const answer = (r: Bought, id?: string) => {
  if (!waiting || (id !== undefined && id !== waiting.id)) return;
  waiting.tell(r);
  waiting = null;
};

/**
 * Hands out first, tells the store after. If the app dies in between, the store reports the purchase again and the receipt keeps it from counting twice.
 * `before`: the store has been told already, so everything in it was handed out then.
 */
async function deliver(p: Purchase, before = false) {
  const product = productOf(p.productId);
  // A payment in cash or by a parent can stay pending for days. It arrives here again once it is paid.
  if (!product || p.purchaseState !== 'purchased') return;
  const receipt = (Platform.OS === 'android' && p.purchaseToken) || p.id;
  if (before && product.once) return wallet.regain(product.id, receipt);
  await wallet.grant(product.id, receipt);
  // It is the player's now, whatever comes. If this fails, the store reports it again at the next start.
  await finishTransaction({ purchase: p, isConsumable: !product.once }).catch(() => {});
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
  const list = await getAvailablePurchases();
  const open = Platform.OS === 'ios' ? new Set((await getPendingTransactionsIOS()).map((p) => p.id)) : null;
  const before = (p: Purchase) => (open ? !open.has(p.id) : 'isAcknowledgedAndroid' in p && p.isAcknowledgedAndroid === true);
  // One that fails must not hold up the others. The store reports it again at the next start.
  for (const p of list) await deliver(p, before(p)).catch(() => {});
  return true;
}

/** What an error of the store means. It arrives twice, as an event and as the answer to the request, in no fixed order. */
function refused(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  // Paid for earlier, but it never got here.
  if (code === 'already-owned') collect().then((ok) => answer(ok ? 'done' : 'failed'), () => answer('failed'));
  // On an iPhone a child has asked for the purchase and a parent has to agree.
  else answer(code === 'user-cancelled' ? 'cancelled' : code === 'deferred-payment' ? 'pending' : 'failed');
}

let started = false;

const storeBilling: Billing = {
  test: false,
  start: () => {
    collect().catch(() => {});
    // Android may build the window again. A second listener would report every purchase twice.
    if (started) return;
    started = true;
    purchaseUpdatedListener((p) => {
      deliver(p).then(
        () => answer(p.purchaseState === 'purchased' ? 'done' : p.purchaseState === 'pending' ? 'pending' : 'cancelled', p.productId),
        () => answer('failed', p.productId),
      );
    });
    purchaseErrorListener(refused);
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
      waiting = { id, tell: resolve };
      requestPurchase({ request: { apple: { sku: id }, google: { skus: [id] } }, type: 'in-app' }).catch(refused);
    });
  },
  restore: () => collect().catch(() => false),
};

export const billing: Billing = TEST_SHOP ? testBilling : storeBilling;
