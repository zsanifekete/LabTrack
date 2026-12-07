
export interface UserProfile {
  id: string
  walletAddress: string
  fullName: string
  createdAtUtc: string
}

export interface CreateUserProfileRequest {
  walletAddress: string
  fullName: string
}

export interface UpdateUserProfileRequest {
  fullName: string
}
