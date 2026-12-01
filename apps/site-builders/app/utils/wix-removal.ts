/**
 * Whether an AppRemoved webhook came from before a reinstall. Wix can deliver it late, and the dashboard opening with a
 * newer signed instance means the app was installed again. Edits to the site don't count: only a dashboard open does.
 */
export const isStaleRemoval = (wixOpenedAt: Date | null, issuedAt: number | null) =>
  wixOpenedAt !== null && issuedAt !== null && wixOpenedAt.getTime() > issuedAt;
