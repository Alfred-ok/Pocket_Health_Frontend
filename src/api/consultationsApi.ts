import api from "./axios";
import type { Consultation, ConsultationRoomAccess, ApiResponse } from "../types/pocketHealth";

const consultationsApi = {
  getAll: async () => {
    const res = await api.get<ApiResponse<Consultation[]>>("/consultations");
    return res.data.data;
  },

  getById: async (id: string) => {
    const res = await api.get<ApiResponse<Consultation>>(`/consultations/${id}`);
    return res.data.data;
  },

  getByProfile: async (profileId: string) => {
    const res = await api.get<ApiResponse<Consultation[]>>(`/consultations/profile/${profileId}`);
    return res.data.data;
  },

  getByProvider: async (providerId: string) => {
    const res = await api.get<ApiResponse<Consultation[]>>(`/consultations/provider/${providerId}`);
    return res.data.data;
  },

  create: async (body: { patientProfileId: string; providerId: string; callType: string; visitType?: "regular" | "review" }) => {
    const res = await api.post<ApiResponse<Consultation>>("/consultations", body);
    return res.data.data;
  },

  /** One-time ticket for the live room; only the patient and the provider are allowed in. */
  requestRoomAccess: async (id: string) => {
    const res = await api.post<ApiResponse<ConsultationRoomAccess>>(`/consultations/${id}/room-access`);
    return res.data.data;
  },

  /** Ids of consultations where the other person is waiting in the room for the current user. */
  getWaiting: async () => {
    const res = await api.get<ApiResponse<string[]>>("/consultations/waiting");
    return res.data.data;
  },

  update: async (
    id: string,
    body: { status?: string; startedAt?: string; endedAt?: string; amountCharged?: number }
  ) => {
    const res = await api.patch<ApiResponse<Consultation>>(`/consultations/${id}`, body);
    return res.data.data;
  },
};

export default consultationsApi;
