export type GemPackId =
  | 'starter'
  | 'gems_250'
  | 'gems_1000'
  | 'gems_150'
  | 'gems_500'
  | 'gems_1400'
  | 'gems_3000';

export interface GemPackDef {
  id: GemPackId;
  name: string;
  description: string;
  gems: number;
  tokens: number;
  isStarter: boolean;
  priceCents: number;
  currency: 'eur';
  priceLabel: string;
  colorClass?: string;
}

/**
 * Shared display catalog for gem offers.
 * IMPORTANT: The backend maintains its own authoritative price/reward map in server.ts
 * and never trusts price, currency, or gem counts sent by the client.
 */
export const GEM_PACKS: Record<GemPackId, GemPackDef> = {
  starter: {
    id: 'starter',
    name: 'Paquete de inicio',
    description: '1400 gemas + 35 fichas Stumble + sin anuncios + +1 tirada diaria.',
    gems: 1400,
    tokens: 35,
    isStarter: true,
    priceCents: 399,
    currency: 'eur',
    priceLabel: '3,99 €',
  },
  gems_250: {
    id: 'gems_250',
    name: 'Bolsa pequeña',
    description: '250 gemas para la tienda de Stumble JonBTC.',
    gems: 250,
    tokens: 0,
    isStarter: false,
    priceCents: 199,
    currency: 'eur',
    priceLabel: '1,99 €',
  },
  gems_1000: {
    id: 'gems_1000',
    name: 'Cofre de gemas',
    description: '1000 gemas para desbloquear aspectos y ofertas.',
    gems: 1000,
    tokens: 0,
    isStarter: false,
    priceCents: 799,
    currency: 'eur',
    priceLabel: '7,99 €',
  },
  gems_150: {
    id: 'gems_150',
    name: 'Puñado',
    description: '150 gemas.',
    gems: 150,
    tokens: 0,
    isStarter: false,
    priceCents: 99,
    currency: 'eur',
    priceLabel: '0,99 €',
    colorClass: 'from-[#38bdf8] to-[#0369a1]',
  },
  gems_500: {
    id: 'gems_500',
    name: 'Bolsa',
    description: '500 gemas.',
    gems: 500,
    tokens: 0,
    isStarter: false,
    priceCents: 399,
    currency: 'eur',
    priceLabel: '3,99 €',
    colorClass: 'from-[#22d3ee] to-[#0284c7]',
  },
  gems_1400: {
    id: 'gems_1400',
    name: 'Caja Pro',
    description: '1400 gemas.',
    gems: 1400,
    tokens: 0,
    isStarter: false,
    priceCents: 999,
    currency: 'eur',
    priceLabel: '9,99 €',
    colorClass: 'from-[#4ade80] to-[#15803d]',
  },
  gems_3000: {
    id: 'gems_3000',
    name: 'Tesoro JonBTC',
    description: '3000 gemas.',
    gems: 3000,
    tokens: 0,
    isStarter: false,
    priceCents: 1999,
    currency: 'eur',
    priceLabel: '19,99 €',
    colorClass: 'from-[#facc15] to-[#ca8a04]',
  },
};

export const GEMS_TAB_PACKS: GemPackDef[] = [
  GEM_PACKS.gems_150,
  GEM_PACKS.gems_500,
  GEM_PACKS.gems_1400,
  GEM_PACKS.gems_3000,
];

export interface VerifiedPackGrant {
  sessionId: string;
  packId: GemPackId;
  name: string;
  gems: number;
  tokens: number;
  isStarter: boolean;
}
