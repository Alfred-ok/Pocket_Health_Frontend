import api from "./axios";
import type { ApiResponse, ProviderPayee } from "../types/pocketHealth";

export interface PayeeBody {
  payeeName: string;
  bankName: string;
  bankBranch: string;
  /** Leave blank to keep the saved number, which the server only ever returns masked. */
  accountNumber: string;
  kraPin: string;
}

const payeeApi = {
  /** Null when the provider hasn't saved any payee details yet. */
  get: async (providerId: string) => {
    const res = await api.get<ApiResponse<ProviderPayee | null>>(`/providers/${providerId}/payee`);
    return res.data.data ?? null;
  },

  save: async (providerId: string, body: PayeeBody) => {
    const res = await api.put<ApiResponse<ProviderPayee>>(`/providers/${providerId}/payee`, body);
    return res.data.data;
  },
};

export default payeeApi;
