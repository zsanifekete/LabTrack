
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import authService from '../services/authService'

function LoginPage() {
  const navigate = useNavigate()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [walletAddress, setWalletAddress] = useState('')

  async function handleLogin() {
    setIsLoading(true)
    setError('')

    try {
      const result = await authService.loginWithMetaMask()

      setWalletAddress(result.walletAddress)

      if (result.role !== 1) {
        authService.logout()
        throw new Error('A bejelentkezéshez Admin jogosultság szükséges.')
      }

      navigate('/users', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nem sikerült bejelentkezni.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="page-section login-page">
      <div className="login-card">
        <div className="login-brand-mark">L</div>

        <span className="eyebrow">ADMINISZTRÁCIÓ</span>

        <h1>Bejelentkezés</h1>

        <p>
          A LabTrack adminisztrációs felületének eléréséhez
          csatlakoztasd a MetaMask pénztárcádat.
        </p>

        {error && (
          <div className="login-error" role="alert">
            {error}
          </div>
        )}

        {walletAddress && (
          <div className="login-wallet">
            Csatlakoztatott wallet: {walletAddress}
          </div>
        )}

        <button
          type="button"
          className="login-button"
          onClick={handleLogin}
          disabled={isLoading}
        >
          {isLoading
            ? 'Bejelentkezés folyamatban...'
            : 'Bejelentkezés MetaMaskkal'}
        </button>

        <span className="login-note">
          Csak Admin szerepkörrel rendelkező wallet léphet be.
        </span>
      </div>
    </section>
  )
}

export default LoginPage
