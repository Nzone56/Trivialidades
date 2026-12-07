/** Uploads stop at this share of the storage budget, leaving room for everything else in the database. */
export const QUOTA_THRESHOLD = 0.8;

/** True when storing `incomingBytes` more would pass 80% of the budget. */
export function exceedsQuota(usedBytes: number, incomingBytes: number, budgetBytes: number): boolean {
  return usedBytes + incomingBytes > budgetBytes * QUOTA_THRESHOLD;
}
