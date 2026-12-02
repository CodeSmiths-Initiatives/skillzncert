export type Referral = {
  id: string;
  /** Masked for privacy, e.g. "Ade O." */
  name: string;
  joinedAt: string;
  status: "applied" | "paid";
};

export type ReferralSummary = {
  code: string;
  referrals: Referral[];
};
