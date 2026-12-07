
import apiClient from './api/axios'

import type {
  UserProfile,
  CreateUserProfileRequest,
  UpdateUserProfileRequest,
} from '../types/userProfile'

const userProfileService = {
  async getAll(): Promise<UserProfile[]> {
    const response = await apiClient.get<UserProfile[]>(
      '/api/UserProfiles',
    )

    return response.data
  },

  async getByWalletAddress(
    walletAddress: string,
  ): Promise<UserProfile> {
    const response = await apiClient.get<UserProfile>(
      `/api/UserProfiles/${walletAddress}`,
    )

    return response.data
  },

  async create(
    data: CreateUserProfileRequest,
  ): Promise<UserProfile> {
    const response = await apiClient.post<UserProfile>(
      '/api/UserProfiles',
      data,
    )

    return response.data
  },

  async update(
    walletAddress: string,
    data: UpdateUserProfileRequest,
  ): Promise<void> {
    await apiClient.put(
      `/api/UserProfiles/${walletAddress}`,
      data,
    )
  },
}

export default userProfileService
