// What a customer is billed for beyond the machine's hourly rate, read at build time from the two live rate cards:
// https://sandbox.tangle.tools/v1/pricing/sandboxes (volumes and custom images, beside the machine rates price.ts reads) and
// https://sandbox.tangle.tools/v1/pricing/egress (data out, per plan). Nothing here is a typed price: a card that lacks a
// field, or serves a shape the words on /pricing do not describe, fails the build.

export const SANDBOX_CARD = 'https://sandbox.tangle.tools/v1/pricing/sandboxes';
export const EGRESS_CARD = 'https://sandbox.tangle.tools/v1/pricing/egress';

export const stoppedCompute = 'A stopped sandbox costs nothing for vCPU, memory or disk.';
export const stoppedGpu = 'A GPU keeps billing while the sandbox is stopped. Detach the GPU or delete the sandbox to end the charge.';
export const stoppedFiles = 'Files stay for at least 30 days while your account has credit, and for 7 days once it runs out. You can set your own delete time. A sandbox created with ephemeral: true has neither promise.';


type Storage = { usdPerGbMonth: number; pullsFree?: boolean };
type EgressPlan = { scope: string; includedBytes: number; overage: 'refused' | 'billed'; usdPerGb: number };
export type Billing = {
  volumes: Storage & { bytesPerGb: number; hoursPerMonth: number };
  images: Storage & { pullsFree: true };
  /** Egress by plan id, as the card keys them (free, pro, enterprise). */
  egress: Record<'free' | 'pro' | 'enterprise', EgressPlan>;
};

async function read(url: string) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { accept: 'application/json' } });
      if (response.status !== 200) throw new Error(`${url} answered ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}

let loaded: Promise<Billing> | undefined;

/** The storage and egress rates, validated against what the /pricing table says about them. */
export function loadBilling(): Promise<Billing> {
  loaded ??= (async () => {
    const [sandboxes, egress] = await Promise.all([read(SANDBOX_CARD), read(EGRESS_CARD)]);
    const volumes = sandboxes.volumeStorage;
    const images = sandboxes.imageStorage;
    if (!(volumes?.usdPerGbMonth > 0)) throw new Error(`${SANDBOX_CARD} serves no volumeStorage.usdPerGbMonth`);
    if (!(volumes.hoursPerMonth > 0) || !(volumes.bytesPerGb > 0)) {
      throw new Error(`${SANDBOX_CARD} is missing the volume meter's month or byte unit`);
    }
    if (!(images?.usdPerGbMonth > 0)) throw new Error(`${SANDBOX_CARD} serves no imageStorage.usdPerGbMonth`);
    if (images.pullsFree !== true) throw new Error(`${SANDBOX_CARD} no longer says image pulls are free; /pricing says "pulls are free"`);
    if (egress?.metered !== 'outbound' || egress?.period !== 'calendar-month') throw new Error(`${EGRESS_CARD} is not an outbound, calendar-month meter, which is what /pricing says`);
    const { free, pro, enterprise } = egress.plans ?? {};
    if (!(free?.includedBytes > 0) || free.overage !== 'refused' || free.usdPerGb !== 0) throw new Error(`${EGRESS_CARD}: the free plan is no longer "refused beyond its allowance, never charged"`);
    for (const [name, plan] of [['pro', pro], ['enterprise', enterprise]] as const) {
      if (!(plan?.includedBytes > 0) || plan.overage !== 'billed' || !(plan.usdPerGb > 0)) throw new Error(`${EGRESS_CARD}: the ${name} plan is no longer "an allowance, then billed per GB"`);
    }
    return { volumes, images, egress: { free, pro, enterprise } };
  })();
  return loaded;
}

/** 107374182400 bytes is "100 GiB"; 2000000000000 is "2 TB". Any other size fails the build rather than print a guess. */
export function allowance(bytes: number) {
  if (bytes % 1e12 === 0) return `${bytes / 1e12} TB`;
  if (bytes % 2 ** 30 === 0) return `${bytes / 2 ** 30} GiB`;
  throw new Error(`billing: an egress allowance of ${bytes} bytes is neither whole TB nor whole GiB`);
}

/** The plan's egress line as the identity service words it, built from the card: the plan features must carry it word for word. */
export const egressFeature = (plan: EgressPlan) =>
  plan.overage === 'refused'
    ? `${allowance(plan.includedBytes)} egress per account each month, refused beyond it, never charged`
    : `${allowance(plan.includedBytes)} egress per account each month, then $${plan.usdPerGb.toFixed(2)}/GB`;
