import { getPackageForPeriod } from './purchasePackages';

export const hasActiveEntitlement = (customerInfo, entitlementId) => (
  customerInfo?.entitlements?.active?.[entitlementId] != null
);

const PURCHASE_TIMEOUT_MS = 180000;
const RESTORE_TIMEOUT_MS = 45000;

const withOperationTimeout = async (promise, ms, label) => {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error(`${label} timed out`);
          error.code = 'ASCEND_PURCHASE_TIMEOUT';
          reject(error);
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

export const createPurchaseOperations = ({
  getOfferings,
  ensureReady,
  entitlementId,
  unavailableMessage = 'Purchases service is unavailable',
}) => {
  // Screen state can lag a second tap, including a restore from Settings.
  let busy = false;
  // The UI watchdog cannot cancel StoreKit. Keep a second guard until the
  // actual native operation settles, even after our caller sees a timeout.
  let nativeInFlight = false;
  const trackNative = promise => {
    nativeInFlight = true;
    return Promise.resolve(promise).finally(() => { nativeInFlight = false; });
  };
  const exclusive = (operation) => async (...args) => {
    if (busy || nativeInFlight) {
      const error = new Error('Store operation already in progress');
      error.code = 'ASCEND_STORE_BUSY';
      throw error;
    }
    busy = true;
    try {
      return await operation(...args);
    } finally {
      busy = false;
    }
  };

  const purchasePremium = exclusive(async (period = 'monthly') => {
    try {
      const offering = await getOfferings();
      if (!offering?.availablePackages?.length) {
        throw new Error('No packages available');
      }

      const purchases = await ensureReady();
      if (!purchases) throw new Error(unavailableMessage);

      const purchasePackage = getPackageForPeriod(offering.availablePackages, period);
      if (!purchasePackage) {
        throw new Error(`No ${period} package available`);
      }

      const { customerInfo } = await withOperationTimeout(
        trackNative(purchases.purchasePackage(purchasePackage)),
        PURCHASE_TIMEOUT_MS,
        'purchase',
      );
      return {
        status: hasActiveEntitlement(customerInfo, entitlementId) ? 'unlocked' : 'pending',
        customerInfo,
      };
    } catch (error) {
      if (error?.userCancelled) return { status: 'cancelled' };
      throw error;
    }
  });

  const restorePurchases = exclusive(async () => {
    const purchases = await ensureReady();
    if (!purchases) throw new Error(unavailableMessage);
    const customerInfo = await withOperationTimeout(
      trackNative(purchases.restorePurchases()),
      RESTORE_TIMEOUT_MS,
      'restore',
    );
    return hasActiveEntitlement(customerInfo, entitlementId);
   });

  return { purchasePremium, restorePurchases };
};
