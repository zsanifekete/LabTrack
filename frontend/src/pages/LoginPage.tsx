import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import authService from '../services/authService'

function getLoginErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message

    if (typeof message === 'string' && message.trim()) {
      return message
    }
  }

  return error instanceof Error
    ? error.message
    : 'Nem sikerült bejelentkezni.'
}

function getLoginButtonStyle(disabled: boolean): CSSProperties {
  return {
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '12px 18px',
    borderRadius: '10px',
    fontSize: '0.9375rem',
    fontWeight: 600,
    lineHeight: 1.25,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: '1px solid #2563eb',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.65 : 1,
    transition:
      'background-color 140ms ease, border-color 140ms ease, opacity 140ms ease',
    userSelect: 'none',
  }
}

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
      setError(getLoginErrorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section
      className="page-section login-page"
      style={{
        minHeight: 'calc(100vh - 180px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <div
        className="login-card"
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: 'clamp(24px, 4vw, 36px)',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '14px',
        }}
      >
        <div
          className="login-brand-mark"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.125rem',
            fontWeight: 700,
          }}
        >
          L
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span
            className="eyebrow"
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: '#2563eb',
            }}
          >
            ADMINISZTRÁCIÓ
          </span>

          <h1
            style={{
              margin: 0,
              fontSize: '1.5rem',
              lineHeight: 1.25,
              color: '#0f172a',
            }}
          >
            Bejelentkezés
          </h1>

          <p
            style={{
              margin: '4px 0 0',
              fontSize: '0.9rem',
              lineHeight: 1.55,
              color: '#475569',
            }}
          >
            A LabTrack adminisztrációs felületének eléréséhez csatlakoztasd a
            MetaMask pénztárcádat.
          </p>
        </div>

        {error && (
          <div
            className="login-error"
            role="alert"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px 14px',
              borderRadius: '10px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '0.85rem',
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            {error}
          </div>
        )}

        {walletAddress && (
          <div
            className="login-wallet"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '12px 14px',
              borderRadius: '10px',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: '0.82rem',
              color: '#334155',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <span style={{ fontWeight: 600, color: '#64748b' }}>
              Csatlakoztatott wallet
            </span>
            <code
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '0.8rem',
                color: '#0f172a',
                wordBreak: 'break-all',
              }}
            >
              {walletAddress}
            </code>
          </div>
        )}

        <div
          style={{
            width: '100%',
            paddingTop: '6px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <button
            type="button"
            className="login-button"
            style={getLoginButtonStyle(isLoading)}
            onClick={handleLogin}
            disabled={isLoading}
          >
            {isLoading
              ? 'Bejelentkezés folyamatban...'
              : 'Bejelentkezés MetaMaskkal'}
          </button>

          <span
            className="login-note"
            style={{
              fontSize: '0.78rem',
              lineHeight: 1.45,
              color: '#64748b',
              textAlign: 'center',
            }}
          >
            Csak Admin szerepkörrel rendelkező wallet léphet be.
          </span>
        </div>
      </div>
    </section>
  )
}

export default LoginPage
