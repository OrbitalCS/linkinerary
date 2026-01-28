export type RootStackParamList = {
  CreatePlan: undefined;
  Timeline: { planId: string; editSecret?: string };
  ActivityModal: {
    planId: string;
    editSecret: string;
    activity?: {
      id: string;
      date: string;
      time: string;
      place: string;
      placeId?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      notes?: string | null;
    };
    startDate: string;
    endDate: string;
  };
  ShareModal: {
    planId: string;
    planTitle: string;
  };
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
