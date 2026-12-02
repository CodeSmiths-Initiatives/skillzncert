export type DataNetwork = "Mtn" | "Glo" | "Airtel" | "mobile9";

export type DataDelivery = {
  id: string;
  month: number; // 1–12 of the programme
  network: DataNetwork;
  number: string; // 10-digit stored format
  bundle: string; // e.g. "5GB"
  status: "delivered" | "scheduled" | "failed";
  deliveredAt: string | null;
  scheduledFor: string;
  /** Admin record of how it was sent. */
  method?: "VTU app" | "Network app / USSD" | "Other";
  transactionId?: string;
};

/** Admin view of one student's data line. */
export type DataLine = {
  userId: number;
  name: string;
  network: DataNetwork;
  number: string;
  deliveries: DataDelivery[];
  pendingRequest: DataLineChangeRequest | null;
};

export type DataLineChangeRequest = {
  id: string;
  network: DataNetwork;
  number: string;
  status: "pending" | "approved" | "declined";
  createdAt: string;
};
