export interface BostaDelivery {
  _id: string;
  trackingNumber: string;
  state: { code: number; value: string };
  cod: number;
  collectedAmount: number;
  receiver: { firstName: string; lastName: string; phone: string };
  createdAt: string;
  updatedAt: string;
}

export interface BostaAnalytics {
  totalDeliveries: number;
  delivered: number;
  returned: number;
  inProgress: number;
}

export interface BostaTransaction {
  id: string;
  amount: number;
  type: string;
  date: string;
  trackingNumber: string;
}

export interface BostaPickupRequest {
  scheduledDate: string;
  scheduledTimeSlot: string;
  contactPerson: { name: string; phone: string };
  address: { firstLine: string; city: string; zone: string };
  packageCount: number;
}

export interface BostaPickup {
  _id: string;
  puid: string;
  status: string;
  scheduledDate: string;
  noOfPackages: number;
}
