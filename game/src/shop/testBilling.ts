/** The test shop: prices from the price list, and everything is free. billing.native.ts talks to the real stores. */
import { getLocales } from 'expo-localization';
import { PRODUCTS, type ProductId } from './rules';
import { wallet } from './wallet';

export type Bought = 'done' | 'cancelled' | 'failed';
export type Billing = {
  /** True when nothing is charged. */
  test: boolean;
  start: () => void;
  /** Prices as the store writes them. null while the store cannot be reached. */
  prices: () => Promise<Partial<Record<ProductId, string>> | null>;
  buy: (id: ProductId) => Promise<Bought>;
  /** False when the store could not be asked. */
  restore: () => Promise<boolean>;
};

export const testBilling: Billing = {
  test: true,
  start: () => {},
  prices: async () => Object.fromEntries(PRODUCTS.map((p) => [p.id, getLocales()[0]?.regionCode === 'TR' || getLocales()[0]?.languageCode === 'tr' ? p.try : p.usd])),
  buy: async (id) => {
    await wallet.grant(id, `test ${id} ${Date.now()}`);
    return 'done';
  },
  restore: async () => true,
};
