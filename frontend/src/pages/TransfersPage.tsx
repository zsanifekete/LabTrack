import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { isAddress, ZeroAddress } from 'ethers'
import axios from 'axios'

import sampleService from '../services/api/sampleService'
import userProfileService from '../services/userProfileService'

import {
  connectWallet,
  getSampleDeployment,
  getSampleTrackingContractForSample,
} from '../services/blockchain/contract'

import type { Sample } from '../types/sample'
import type { UserProfile } from '../types/userProfile'

type BlockchainSampleStatus = 0 | 1 | 2 | 3 | 4

interface TransferInfo {
  from: string
  to: string
  exists: boolean
}

interface BlockchainSampleInfo {
  status: BlockchainSampleStatus
  currentResponsible: string
  pendingTransfer: TransferInfo | null
}

const STATUS_LABELS: Record<BlockchainSampleStatus, string> = {
  0: 'Regisztrált',
  1: 'Feldolgozás alatt',
  2: 'Tárolt',
  3: 'Lezárt',
  4: 'Archivált',
}

const STATUS_BADGE_STYLES: Record<
  BlockchainSampleStatus,
  { background: string; color: string; border: string; dot: string }
> = {
  0: {
    background: '#eff6ff',
    color: '#1d4ed8',
    border: '#bfdbfe',
    dot: '#2563eb',
  },
  1: {
    background: '#fffbeb',
    color: '#b45309',
    border: '#fde68a',
    dot: '#d97706',
  },
  2: {
    background: '#f0fdf4',
    color: '#15803d',
    border: '#bbf7d0',
    dot: '#16a34a',
  },
  3: {
    background: '#f1f5f9',
    color: '#334155',
    border: '#cbd5e1',
    dot: '#475569',
  },
  4: {
    background: '#faf5ff',
    color: '#6d28d9',
    border: '#e9d5ff',
    dot: '#7c3aed',
  },
}

function getButtonStyle(
  variant: 'primary' | 'secondary' | 'subtle',
  options?: { disabled?: boolean; compact?: boolean },
): CSSProperties {
  const disabled = Boolean(options?.disabled)
  const compact = Boolean(options?.compact)

  const base: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    padding: compact ? '6px 12px' : '9px 14px',
    borderRadius: '8px',
    fontSize: compact ? '0.8125rem' : '0.875rem',
    fontWeight: 600,
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.55 : 1,
    transition:
      'background-color 140ms ease, border-color 140ms ease, opacity 140ms ease',
    userSelect: 'none',
  }

  if (variant === 'primary') {
    return {
      ...base,
      backgroundColor: '#2563eb',
      color: '#ffffff',
      border: '1px solid #2563eb',
    }
  }

  if (variant === 'subtle') {
    return {
      ...base,
      backgroundColor: '#f8fafc',
      color: '#334155',
      border: '1px solid #cbd5e1',
    }
  }

  return {
    ...base,
    backgroundColor: '#ffffff',
    color: '#1e293b',
    border: '1px solid #cbd5e1',
  }
}

function StatusBadge({ status }: { status: BlockchainSampleStatus }) {
  const palette = STATUS_BADGE_STYLES[status]

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '0.8125rem',
        fontWeight: 600,
        background: palette.background,
        color: palette.color,
        border: `1px solid ${palette.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          background: palette.dot,
        }}
      />
      {STATUS_LABELS[status]}
    </span>
  )
}

function TransfersPage() {
  const [samples, setSamples] = useState<Sample[]>([])
  const [blockchainData, setBlockchainData] = useState<
    Record<string, BlockchainSampleInfo>
  >({})
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([])

  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [recipients, setRecipients] = useState<Record<string, string>>({})

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoadingProfiles, setIsLoadingProfiles] = useState(false)
  const [processingSampleId, setProcessingSampleId] = useState<string | null>(
    null,
  )

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Minták betöltése az API-ból.
  useEffect(() => {
    let ignore = false

    const loadSamples = async () => {
      try {
        const data = await sampleService.getAll()

        if (!ignore) {
          setSamples(data)
          setError(null)
        }
      } catch (err: unknown) {
        if (!ignore) {
          if (axios.isAxiosError(err)) {
            setError(
              err.response?.data?.detail ??
                'Nem sikerült betölteni a mintákat.',
            )
          } else {
            setError('Váratlan hiba történt a minták betöltésekor.')
          }
        }
      } finally {
        if (!ignore) {
          setIsLoading(false)
        }
      }
    }

    void loadSamples()

    return () => {
      ignore = true
    }
  }, [])

  // Felhasználói profilok kezdeti betöltése.
  useEffect(() => {
    let ignore = false

    const loadProfiles = async () => {
      try {
        const profiles = await userProfileService.getAll()

        if (!ignore) {
          setUserProfiles(profiles)
        }
      } catch (err) {
        console.error(
          'Felhasználói profilok betöltési hiba:',
          err,
        )
      }
    }

    void loadProfiles()

    return () => {
      ignore = true
    }
  }, [])

  // Felhasználói profilok kézi frissítése.
  const fetchUserProfiles = async () => {
    setIsLoadingProfiles(true)

    try {
      const profiles = await userProfileService.getAll()
      setUserProfiles(profiles)
    } catch (err) {
      console.error(
        'Felhasználói profilok betöltési hiba:',
        err,
      )
      setError('Nem sikerült frissíteni a felhasználói neveket.')
    } finally {
      setIsLoadingProfiles(false)
    }
  }

  // Tárcacímhez tartozó felhasználói név meghatározása.
  const getUserName = (address: string) => {
    const profile = userProfiles.find(
      (user) =>
        user.walletAddress.toLowerCase() === address.toLowerCase(),
    )

    return profile?.fullName ?? 'Nincs megadva'
  }

  // Tárcacím és név megjelenítése.
  const renderUser = (address: string) => (
    <div>
      <strong>{getUserName(address)}</strong>
      <div
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: '0.78rem',
          color: '#64748b',
          marginTop: '2px',
        }}
      >
        {formatAddress(address)}
      </div>
    </div>
  )

  // Blockchain-adatok és függő átadások betöltése.
  const loadTransfers = async () => {
    setIsRefreshing(true)
    setError(null)
    setSuccess(null)

    try {
      const { signer, address, provider } = await connectWallet()
      const network = await provider.getNetwork()

      setWalletAddress(address)

      const results = await Promise.all(
        samples.map(async (sample) => {
          try {
            const deployment = getSampleDeployment(sample)
            if (deployment.chainId !== network.chainId) {
              return null
            }

            const contract =
              await getSampleTrackingContractForSample(signer, sample)
            const sampleId = BigInt(sample.blockchainSampleId)

            const [blockchainSample, pending] = await Promise.all([
              contract.getSample(sampleId),
              contract.getPendingTransfer(sampleId),
            ])

            if (!blockchainSample.exists) {
              return null
            }

            const pendingTransfer: TransferInfo | null = pending.exists
              ? {
                  from: pending.from,
                  to: pending.to,
                  exists: true,
                }
              : null

            return {
              id: sample.id,
              info: {
                status: Number(
                  blockchainSample.status,
                ) as BlockchainSampleStatus,
                currentResponsible: blockchainSample.currentResponsible,
                pendingTransfer,
              },
            }
          } catch {
            return null
          }
        }),
      )

      const validResults = results.filter(
        (result) => result !== null,
      )

      setBlockchainData(
        Object.fromEntries(
          validResults.map((result) => [result.id, result.info]),
        ),
      )

      const missingCount = samples.length - validResults.length

      if (missingCount > 0) {
        setError(
          `${missingCount} minta nem található a blokkláncon. A többi minta adatai betöltődtek.`,
        )
      } else {
        setSuccess('A blockchain-adatok sikeresen betöltődtek.')
      }
    } catch (err: unknown) {
      console.error('Átadások betöltési hiba:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Nem sikerült betölteni a blockchain-adatokat.',
      )
    } finally {
      setIsRefreshing(false)
    }
  }

  // Átadás kezdeményezése.
  const handleInitiateTransfer = async (sample: Sample) => {
    const recipientAddress = recipients[
      sample.id
    ]?.trim()

    setError(null)
    setSuccess(null)

    if (!recipientAddress || !isAddress(recipientAddress)) {
      setError('Adj meg egy érvényes Ethereum-tárcacímet.')
      return
    }

    if (recipientAddress.toLowerCase() === ZeroAddress.toLowerCase()) {
      setError('A null cím nem lehet az átadás címzettje.')
      return
    }

    try {
      setProcessingSampleId(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer, address } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

      const sampleId = BigInt(sample.blockchainSampleId)

      const blockchainSample = await contract.getSample(sampleId)

      if (!blockchainSample.exists) {
        throw new Error('A minta nem található a blokkláncon.')
      }

      if (
        blockchainSample.currentResponsible.toLowerCase() !==
        address.toLowerCase()
      ) {
        throw new Error(
          'Csak a minta aktuális felelőse kezdeményezhet átadást.',
        )
      }

      const status = Number(
        blockchainSample.status,
      ) as BlockchainSampleStatus

      if (status === 3 || status === 4) {
        throw new Error(
          'Lezárt vagy archivált minta nem adható át.',
        )
      }

      const pending = await contract.getPendingTransfer(sampleId)

      if (pending.exists) {
        throw new Error(
          'Ehhez a mintához már tartozik egy függő átadás.',
        )
      }

      if (recipientAddress.toLowerCase() === address.toLowerCase()) {
        throw new Error(
          'Nem adhatod át a mintát saját magadnak.',
        )
      }

      const recipientRole = Number(
        await contract.getUserRole(recipientAddress),
      )

      if (recipientRole !== 2 && recipientRole !== 3) {
        throw new Error(
          'A címzettnek Laboráns vagy Elemző szerepkörrel kell rendelkeznie.',
        )
      }

      const transaction = await contract.initiateTransfer(
        sampleId,
        recipientAddress,
      )

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('Az átadási tranzakció sikertelen volt.')
      }

      setRecipients((previous) => ({
        ...previous,
        [sample.id]: '',
      }))

      setSuccess(
        `Az átadás kezdeményezése sikeres. Tranzakció hash: ${transaction.hash}`,
      )

      await loadTransfers()
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt az átadás kezdeményezésekor.',
        )
      }
    } finally {
      setProcessingSampleId(null)
    }
  }

  // Átadás elfogadása.
  const handleAcceptTransfer = async (sample: Sample) => {
    setError(null)
    setSuccess(null)

    try {
      setProcessingSampleId(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer, address } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

      const sampleId = BigInt(sample.blockchainSampleId)
      const pending = await contract.getPendingTransfer(sampleId)

      if (!pending.exists) {
        throw new Error('Ehhez a mintához nincs függő átadás.')
      }

      if (pending.to.toLowerCase() !== address.toLowerCase()) {
        throw new Error(
          'Csak a kijelölt címzett fogadhatja el az átadást.',
        )
      }

      const transaction = await contract.acceptTransfer(sampleId)
      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('Az átadás elfogadása sikertelen volt.')
      }

      setSuccess(
        `Az átadást sikeresen elfogadtad. Tranzakció hash: ${transaction.hash}`,
      )

      await loadTransfers()
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt az átadás elfogadásakor.',
        )
      }
    } finally {
      setProcessingSampleId(null)
    }
  }

  // Átadás elutasítása.
  const handleRejectTransfer = async (sample: Sample) => {
    setError(null)
    setSuccess(null)

    try {
      setProcessingSampleId(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer, address } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

      const sampleId = BigInt(sample.blockchainSampleId)
      const pending = await contract.getPendingTransfer(sampleId)

      if (!pending.exists) {
        throw new Error('Ehhez a mintához nincs függő átadás.')
      }

      if (pending.to.toLowerCase() !== address.toLowerCase()) {
        throw new Error(
          'Csak a kijelölt címzett utasíthatja el az átadást.',
        )
      }

      const transaction = await contract.rejectTransfer(sampleId)
      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('Az átadás elutasítása sikertelen volt.')
      }

      setSuccess(
        `Az átadást sikeresen elutasítottad. Tranzakció hash: ${transaction.hash}`,
      )

      await loadTransfers()
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt az átadás elutasításakor.',
        )
      }
    } finally {
      setProcessingSampleId(null)
    }
  }

  const handleRecipientChange = (
    sampleId: string,
    value: string,
  ) => {
    setRecipients((previous) => ({
      ...previous,
      [sampleId]: value,
    }))
  }

  const formatAddress = (address: string) => {
    if (!address) return '–'

    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  const pendingTransfers = samples.filter(
    (sample) =>
      blockchainData[sample.id]?.pendingTransfer,
  )

  const availableSamples = samples.filter((sample) => {
    const info = blockchainData[sample.id]

    return (
      info &&
      info.status !== 3 &&
      info.status !== 4 &&
      !info.pendingTransfer
    )
  })

  return (
    <section className="page-section">
      <div className="page-heading">
        <span className="eyebrow">FELELŐSSÉGKEZELÉS</span>
        <h1>Átadások</h1>
        <p>
          A minták felelősei közötti átadási és átvételi folyamatok
          kezelése.
        </p>
      </div>

      <div
        className="samples-panel"
        style={{
          padding: 'clamp(20px, 3vw, 32px)',
          borderRadius: '14px',
        }}
      >
        <div
          className="samples-panel-header"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '20px',
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>Blockchain-átadások</h2>
            <p style={{ margin: '6px 0 0' }}>
              A függő átadások és a minták aktuális felelőseinek kezelése.
            </p>
          </div>

          <div
            className="samples-header-actions"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <button
              type="button"
              className="secondary-button"
              style={getButtonStyle('secondary', {
                disabled: isLoadingProfiles,
              })}
              onClick={() => void fetchUserProfiles()}
              disabled={isLoadingProfiles}
            >
              {isLoadingProfiles
                ? 'Nevek betöltése...'
                : 'Nevek frissítése'}
            </button>

            <button
              type="button"
              className="primary-button"
              style={getButtonStyle('primary', {
                disabled:
                  isRefreshing || isLoading || samples.length === 0,
              })}
              onClick={() => void loadTransfers()}
              disabled={
                isRefreshing ||
                isLoading ||
                samples.length === 0
              }
            >
              {isRefreshing
                ? 'Betöltés...'
                : 'Átadások frissítése'}
            </button>
          </div>
        </div>

        {walletAddress && (
          <div
            className="samples-message"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '12px 18px',
              marginBottom: '20px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
            }}
          >
            <span>Csatlakoztatott tárca:</span>
            <code
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '0.85rem',
                background: '#ffffff',
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                color: '#0f172a',
              }}
            >
              {walletAddress}
            </code>
          </div>
        )}

        {error && (
          <div className="samples-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="samples-success" role="status">
            {success}
          </div>
        )}

        {isLoading && (
          <div className="samples-message">
            Minták betöltése...
          </div>
        )}

        {!isLoading && samples.length === 0 && !error && (
          <div className="samples-message">
            Még nincs regisztrált minta.
          </div>
        )}

        {!isLoading && samples.length > 0 && (
          <>
            <div
              className="sample-form-heading"
              style={{ marginTop: '8px', marginBottom: '14px' }}
            >
              <h3 style={{ margin: 0 }}>
                Függő átadások ({pendingTransfers.length})
              </h3>
              <p style={{ margin: '6px 0 0' }}>
                Az elfogadásra vagy elutasításra váró átadások.
              </p>
            </div>

            {Object.keys(blockchainData).length === 0 ? (
              <div
                className="samples-message"
                style={{
                  padding: '14px 18px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  marginBottom: '24px',
                }}
              >
                Az átadások megjelenítéséhez kattints az „Átadások
                frissítése” gombra.
              </div>
            ) : pendingTransfers.length === 0 ? (
              <div
                className="samples-message"
                style={{
                  padding: '14px 18px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  marginBottom: '24px',
                }}
              >
                Jelenleg nincs függő átadás.
              </div>
            ) : (
              <div
                className="samples-table-wrapper"
                style={{ marginBottom: '28px' }}
              >
                <table className="samples-table">
                  <thead>
                    <tr>
                      <th>Minta</th>
                      <th>Blockchain ID</th>
                      <th>Átadó</th>
                      <th>Címzett</th>
                      <th>Művelet</th>
                    </tr>
                  </thead>

                  <tbody>
                    {pendingTransfers.map((sample) => {
                      const pending =
                        blockchainData[sample.id]
                          .pendingTransfer!

                      const isRecipient =
                        walletAddress?.toLowerCase() ===
                        pending.to.toLowerCase()

                      const isRowBusy =
                        processingSampleId === sample.id
                      const isAnyRowBusy = processingSampleId !== null

                      return (
                        <tr key={sample.id}>
                          <td className="sample-name">
                            {sample.name}
                          </td>

                          <td>
                            <code
                              style={{
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '0.85rem',
                                background: '#f1f5f9',
                                padding: '2px 6px',
                                borderRadius: '6px',
                              }}
                            >
                              #{sample.blockchainSampleId}
                            </code>
                            <div
                              title={sample.blockchainContractAddress ?? undefined}
                              style={{
                                marginTop: '3px',
                                color: '#64748b',
                                fontSize: '0.72rem',
                              }}
                            >
                              {sample.blockchainDeploymentId &&
                              sample.blockchainChainId &&
                              sample.blockchainContractAddress
                                ? `Deploy ${sample.blockchainDeploymentId.slice(2, 8)} · Lánc ${sample.blockchainChainId} · ${sample.blockchainContractAddress.slice(0, 8)}…${sample.blockchainContractAddress.slice(-4)}`
                                : 'Telepítés nincs rögzítve'}
                            </div>
                          </td>

                          <td title={pending.from}>
                            {renderUser(pending.from)}
                          </td>

                          <td title={pending.to}>
                            {renderUser(pending.to)}
                          </td>

                          <td>
                            {isRecipient ? (
                              <div
                                className="samples-header-actions"
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: '8px',
                                  alignItems: 'center',
                                }}
                              >
                                <button
                                  type="button"
                                  className="primary-button"
                                  style={getButtonStyle('primary', {
                                    compact: true,
                                    disabled: isAnyRowBusy,
                                  })}
                                  disabled={isAnyRowBusy}
                                  onClick={() =>
                                    void handleAcceptTransfer(sample)
                                  }
                                >
                                  {isRowBusy
                                    ? 'Folyamatban...'
                                    : 'Elfogadás'}
                                </button>

                                <button
                                  type="button"
                                  className="secondary-button"
                                  style={getButtonStyle('secondary', {
                                    compact: true,
                                    disabled: isAnyRowBusy,
                                  })}
                                  disabled={isAnyRowBusy}
                                  onClick={() =>
                                    void handleRejectTransfer(sample)
                                  }
                                >
                                  {isRowBusy
                                    ? 'Folyamatban...'
                                    : 'Elutasítás'}
                                </button>
                              </div>
                            ) : (
                              <span
                                style={{
                                  fontSize: '0.85rem',
                                  color: '#64748b',
                                }}
                              >
                                Címzett jóváhagyására vár
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div
              className="sample-form-heading"
              style={{ marginTop: '24px', marginBottom: '14px' }}
            >
              <h3 style={{ margin: 0 }}>Új átadás kezdeményezése</h3>
              <p style={{ margin: '6px 0 0' }}>
                Csak a minta aktuális felelőse kezdeményezhet átadást.
                A címzettnek Laboráns vagy Elemző szerepkörrel kell
                rendelkeznie.
              </p>
            </div>

            {availableSamples.length === 0 ? (
              <div
                className="samples-message"
                style={{
                  padding: '14px 18px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                }}
              >
                Nincs jelenleg átadható minta.
              </div>
            ) : (
              <div className="samples-table-wrapper">
                <table className="samples-table">
                  <thead>
                    <tr>
                      <th>Minta</th>
                      <th>Blockchain ID</th>
                      <th>Státusz</th>
                      <th>Aktuális felelős</th>
                      <th>Új felelős tárcacíme</th>
                      <th>Művelet</th>
                    </tr>
                  </thead>

                  <tbody>
                    {availableSamples.map((sample) => {
                      const info =
                        blockchainData[sample.id]

                      const isResponsible =
                        walletAddress?.toLowerCase() ===
                        info.currentResponsible.toLowerCase()

                      const isRowBusy =
                        processingSampleId === sample.id
                      const isAnyRowBusy = processingSampleId !== null

                      return (
                        <tr key={sample.id}>
                          <td className="sample-name">
                            {sample.name}
                          </td>

                          <td>
                            <code
                              style={{
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '0.85rem',
                                background: '#f1f5f9',
                                padding: '2px 6px',
                                borderRadius: '6px',
                              }}
                            >
                              #{sample.blockchainSampleId}
                            </code>
                            <div
                              title={sample.blockchainContractAddress ?? undefined}
                              style={{
                                marginTop: '3px',
                                color: '#64748b',
                                fontSize: '0.72rem',
                              }}
                            >
                              {sample.blockchainDeploymentId &&
                              sample.blockchainChainId &&
                              sample.blockchainContractAddress
                                ? `Deploy ${sample.blockchainDeploymentId.slice(2, 8)} · Lánc ${sample.blockchainChainId} · ${sample.blockchainContractAddress.slice(0, 8)}…${sample.blockchainContractAddress.slice(-4)}`
                                : 'Telepítés nincs rögzítve'}
                            </div>
                          </td>

                          <td>
                            <StatusBadge status={info.status} />
                          </td>

                          <td title={info.currentResponsible}>
                            {renderUser(info.currentResponsible)}
                          </td>

                          <td>
                            <input
                              type="text"
                              value={
                                recipients[sample.id] ?? ''
                              }
                              onChange={(event) =>
                                handleRecipientChange(
                                  sample.id,
                                  event.target.value,
                                )
                              }
                              placeholder="0x..."
                              disabled={!isResponsible || isAnyRowBusy}
                              style={{
                                width: '100%',
                                minWidth: '190px',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                background:
                                  !isResponsible || isAnyRowBusy
                                    ? '#f8fafc'
                                    : '#ffffff',
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '0.82rem',
                              }}
                            />
                          </td>

                          <td>
                            <button
                              type="button"
                              className="primary-button"
                              style={getButtonStyle('primary', {
                                compact: true,
                                disabled: !isResponsible || isAnyRowBusy,
                              })}
                              disabled={!isResponsible || isAnyRowBusy}
                              title={
                                isResponsible
                                  ? 'Átadás kezdeményezése'
                                  : 'Csak az aktuális felelős kezdeményezhet átadást.'
                              }
                              onClick={() =>
                                void handleInitiateTransfer(sample)
                              }
                            >
                              {isRowBusy ? 'Folyamatban...' : 'Átadás'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

export default TransfersPage
