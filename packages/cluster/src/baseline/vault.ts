/**
 * How the vault was initialised: any three of the five key shares open it. Shorter than the 44
 * characters of real shares, because players type them from post-its; still valid base64.
 */
export const VAULT = {
  shares: [
    "ButterSideDown01",
    "CrumbsInTheVault",
    "NeverAskKevin042",
    "BobSighsDeeply77",
    "LastDonut2024xoB",
  ],
  threshold: 3,
  rootToken: "hvs.ToastIsBreadWithExperience",
} as const;
