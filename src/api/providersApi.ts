import api from "./axios";
import type { ApiResponse, Provider } from "../types/pocketHealth";

export interface ProviderSearchParams {
  query?: string;
  specialty?: string;
  region?: string;
  category?: string;
  available?: boolean;
}

export interface ProviderCreateBody {
  userId: string;
  providerName: string;
  category: string;
  specialty?: string;
  location?: string;
  region?: string;
  country?: string;
  isAvailable?: boolean;
}

/** True when the backend says this user has no provider record yet. */
export function isProviderMissingError(err: unknown): boolean {
  const e = err as { response?: { status?: number; data?: { message?: string } } };
  const msg = e.response?.data?.message ?? "";
  return e.response?.status === 404 || /provider not found/i.test(msg);
}

const providersApi = {
  /** Creates the directory record that makes a provider visible to patients. */
  create: async (body: ProviderCreateBody) => {
    const res = await api.post<ApiResponse<Provider>>("/providers", body);
    return res.data.data;
  },

  search: async (params: ProviderSearchParams) => {
    const res = await api.get<ApiResponse<Provider[]>>("/providers/search", { params });
    return res.data.data;
  },

  getById: async (id: string) => {
    const res = await api.get<ApiResponse<Provider>>(`/providers/${id}`);
    return res.data.data;
  },

  getByUserId: async (userId: string) => {
    const res = await api.get<ApiResponse<Provider>>(`/providers/user/${userId}`);
    return res.data.data;
  },

  getSpecialties: async () => {
    const res = await api.get<ApiResponse<string[]>>("/providers/specialties");
    return res.data.data;
  },

  getCategories: async () => {
    const res = await api.get<ApiResponse<string[]>>("/providers/categories");
    return res.data.data;
  },

  update: async (id: string, body: Record<string, unknown>) => {
    const res = await api.patch<ApiResponse<Provider>>(`/providers/${id}`, body);
    return res.data.data;
  },
};

export default providersApi;
