
import { useEffect, useState } from 'react'
import { isAddress, ZeroAddress } from 'ethers'
import axios from 'axios'

import sampleService from '../services/api/sampleService'
import {
  connectWallet,
  getSampleTrackingContract,
} from '../services/blockchain/contract'

import type { Sample } from '../types/sample'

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

function TransfersPage() {
  const [samples, setSamples] = useState<Sample[]>([])
  const [blockchainData, setBlockchainData] = useState<
    Record<string, BlockchainSampleInfo>
  >({})

  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [recipients, setRecipients] = useState<Record<string, string>>({})

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [processingSampleId, setProcessingSampleId] = useState<string | null>(
    null,
  )

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Minták betöltése az API-ból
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

  // Blockchain-adatok és függő átadások betöltése
  const loadTransfers = async () => {
    setIsRefreshing(true)
    setError(null)
    setSuccess(null)

    try {
      const { signer, address } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      setWalletAddress(address)

      const results = await Promise.all(
        samples.map(async (sample) => {
          try {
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
              id: sample.blockchainSampleId,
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

  // Átadás kezdeményezése
  const handleInitiateTransfer = async (sample: Sample) => {
    const recipientAddress = recipients[
      sample.blockchainSampleId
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
      setProcessingSampleId(sample.blockchainSampleId)

      const { signer, address } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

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
        [sample.blockchainSampleId]: '',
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

  // Átadás elfogadása
  const handleAcceptTransfer = async (sample: Sample) => {
    setError(null)
    setSuccess(null)

    try {
      setProcessingSampleId(sample.blockchainSampleId)

      const { signer, address } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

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

  // Átadás elutasítása
  const handleRejectTransfer = async (sample: Sample) => {
    setError(null)
    setSuccess(null)

    try {
      setProcessingSampleId(sample.blockchainSampleId)

      const { signer, address } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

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
      blockchainData[sample.blockchainSampleId]?.pendingTransfer,
  )

  const availableSamples = samples.filter((sample) => {
    const info = blockchainData[sample.blockchainSampleId]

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

      <div className="samples-panel">
        <div className="samples-panel-header">
          <div>
            <h2>Blockchain-átadások</h2>
            <p>
              A függő átadások és a minták aktuális felelőseinek kezelése.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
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

        {walletAddress && (
          <div className="samples-message">
            Csatlakoztatott tárca: {formatAddress(walletAddress)}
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
            <div className="sample-form-heading">
              <h3>Függő átadások ({pendingTransfers.length})</h3>
              <p>
                Az elfogadásra vagy elutasításra váró átadások.
              </p>
            </div>

            {Object.keys(blockchainData).length === 0 ? (
              <div className="samples-message">
                Az átadások megjelenítéséhez kattints az „Átadások
                frissítése” gombra.
              </div>
            ) : pendingTransfers.length === 0 ? (
              <div className="samples-message">
                Jelenleg nincs függő átadás.
              </div>
            ) : (
              <div className="samples-table-wrapper">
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
                        blockchainData[sample.blockchainSampleId]
                          .pendingTransfer!

                      const isRecipient =
                        walletAddress?.toLowerCase() ===
                        pending.to.toLowerCase()

                      return (
                        <tr key={sample.id}>
                          <td className="sample-name">
                            {sample.name}
                          </td>

                          <td>{sample.blockchainSampleId}</td>

                          <td title={pending.from}>
                            {formatAddress(pending.from)}
                          </td>

                          <td title={pending.to}>
                            {formatAddress(pending.to)}
                          </td>

                          <td>
                            {isRecipient ? (
                              <div className="samples-header-actions">
                                <button
                                  type="button"
                                  className="primary-button"
                                  disabled={
                                    processingSampleId ===
                                    sample.blockchainSampleId
                                  }
                                  onClick={() =>
                                    void handleAcceptTransfer(sample)
                                  }
                                >
                                  Elfogadás
                                </button>

                                <button
                                  type="button"
                                  className="secondary-button"
                                  disabled={
                                    processingSampleId ===
                                    sample.blockchainSampleId
                                  }
                                  onClick={() =>
                                    void handleRejectTransfer(sample)
                                  }
                                >
                                  Elutasítás
                                </button>
                              </div>
                            ) : (
                              'Címzett jóváhagyására vár'
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="sample-form-heading">
              <h3>Új átadás kezdeményezése</h3>
              <p>
                Csak a minta aktuális felelőse kezdeményezhet átadást.
                A címzettnek Laboráns vagy Elemző szerepkörrel kell
                rendelkeznie.
              </p>
            </div>

            {availableSamples.length === 0 ? (
              <div className="samples-message">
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
                        blockchainData[sample.blockchainSampleId]

                      const isResponsible =
                        walletAddress?.toLowerCase() ===
                        info.currentResponsible.toLowerCase()

                      return (
                        <tr key={sample.id}>
                          <td className="sample-name">
                            {sample.name}
                          </td>

                          <td>{sample.blockchainSampleId}</td>

                          <td>{STATUS_LABELS[info.status]}</td>

                          <td title={info.currentResponsible}>
                            {formatAddress(info.currentResponsible)}
                          </td>

                          <td>
                            <input
                              type="text"
                              value={
                                recipients[sample.blockchainSampleId] ?? ''
                              }
                              onChange={(event) =>
                                handleRecipientChange(
                                  sample.blockchainSampleId,
                                  event.target.value,
                                )
                              }
                              placeholder="0x..."
                              disabled={!isResponsible}
                            />
                          </td>

                          <td>
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={
                                !isResponsible ||
                                processingSampleId ===
                                  sample.blockchainSampleId
                              }
                              title={
                                isResponsible
                                  ? 'Átadás kezdeményezése'
                                  : 'Csak az aktuális felelős kezdeményezhet átadást.'
                              }
                              onClick={() =>
                                void handleInitiateTransfer(sample)
                              }
                            >
                              {processingSampleId ===
                              sample.blockchainSampleId
                                ? 'Folyamatban...'
                                : 'Átadás'}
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
