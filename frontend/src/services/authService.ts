
import apiClient from './api/axios'
import { connectWallet } from './blockchain/contract'

export interface WalletChallenge {
  walletAddress: string
  message: string
  expiresAtUtc: string
}

export interface WalletLoginResponse {
  accessToken: string
  expiresAtUtc: string
  walletAddress: string
  role: number
}

const authService = {
  async createChallenge(
    walletAddress: string
  ): Promise<WalletChallenge> {
    const response = await apiClient.post<WalletChallenge>(
      '/api/auth/challenge',
      { walletAddress }
    )

    return response.data
  },

  async login(
    walletAddress: string,
    message: string,
    signature: string
  ): Promise<WalletLoginResponse> {
    const response = await apiClient.post<WalletLoginResponse>(
      '/api/auth/login',
      {
        walletAddress,
        message,
        signature,
      }
    )

    return response.data
  },

  async loginWithMetaMask(): Promise<WalletLoginResponse> {
    // MetaMask csatlakoztatása.
    const { signer, address } = await connectWallet()

    // Egyszer használatos challenge lekérése.
    const challenge = await this.createChallenge(address)

    // A challenge aláírása MetaMaskkal.
    const signature = await signer.signMessage(
      challenge.message
    )

    // Aláírás ellenőrzése és JWT igénylése.
    const result = await this.login(
      address,
      challenge.message,
      signature
    )

    // JWT mentése a böngésző munkamenetéhez.
    sessionStorage.setItem(
      'labtrack_access_token',
      result.accessToken
    )

    return result
  },

  logout(): void {
    sessionStorage.removeItem('labtrack_access_token')
  },
}

export default authService
