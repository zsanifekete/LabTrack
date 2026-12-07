
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import type { Log, LogDescription } from 'ethers'
import axios from 'axios'

import sampleService from '../services/api/sampleService'
import {
  connectWallet,
  getSampleTrackingContract,
} from '../services/blockchain/contract'

import type {
  CreateSampleRequest,
  Sample,
} from '../types/sample'

type BlockchainSampleStatus = 0 | 1 | 2 | 3 | 4

interface BlockchainSampleInfo {
  status: BlockchainSampleStatus
  currentResponsible: string
}

const STATUS_LABELS: Record<BlockchainSampleStatus, string> = {
  0: 'Regisztrált',
  1: 'Feldolgozás alatt',
  2: 'Tárolt',
  3: 'Lezárt',
  4: 'Archivált',
}

function SamplesPage() {
  const [samples, setSamples] = useState<Sample[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [blockchainStatuses, setBlockchainStatuses] = useState<
    Record<string, BlockchainSampleInfo>
  >({})
  const [isLoadingStatuses, setIsLoadingStatuses] = useState(false)
  const [isChangingStatus, setIsChangingStatus] = useState<string | null>(null)
  const [blockchainError, setBlockchainError] = useState<string | null>(null)
  const [blockchainSuccess, setBlockchainSuccess] = useState<string | null>(null)

  const [formData, setFormData] = useState<
    Omit<CreateSampleRequest, 'blockchainSampleId'>
  >({
    name: '',
    sampleType: '',
    description: '',
  })

  // Minták újratöltése
  const fetchSamples = useCallback(async () => {
    try {
      const data = await sampleService.getAll()

      setSamples(data)
      setError(null)

      return true
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.detail ??
            'Nem sikerült betölteni a mintákat a szerverről.',
        )
      } else {
        setError('Váratlan hiba történt a minták betöltésekor.')
      }

      return false
    }
  }, [])

  // Kezdeti adatbetöltés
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
                'Nem sikerült betölteni a mintákat a szerverről.',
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

  // Blockchain-státuszok lekérdezése
  const loadBlockchainStatuses = async () => {
    setIsLoadingStatuses(true)
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const results = await Promise.all(
        samples.map(async (sample) => {
          try {
            const blockchainSample = await contract.getSample(
              BigInt(sample.blockchainSampleId),
            )

            if (!blockchainSample.exists) {
              return null
            }

            return {
              id: sample.blockchainSampleId,
              info: {
                status: Number(
                  blockchainSample.status,
                ) as BlockchainSampleStatus,
                currentResponsible: blockchainSample.currentResponsible,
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

      setBlockchainStatuses(
        Object.fromEntries(
          validResults.map((result) => [result.id, result.info]),
        ),
      )

      const missingCount = samples.length - validResults.length

      if (missingCount > 0) {
        setBlockchainError(
          `${missingCount} minta nem található a blokkláncon. A többi minta státusza sikeresen betöltődött.`,
        )
      } else {
        setBlockchainSuccess(
          'Minden minta blokklánc-státusza sikeresen betöltődött.',
        )
      }
    } catch (err: unknown) {
      console.error('Blockchain státusz lekérdezési hiba:', err)

      setBlockchainError(
        err instanceof Error
          ? err.message
          : 'Nem sikerült lekérdezni a blokklánc-státuszokat.',
      )
    } finally {
      setIsLoadingStatuses(false)
    }
  }

  // Blockchain-státusz módosítása
  const handleChangeStatus = async (
    sample: Sample,
    newStatus: 1 | 2,
  ) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.blockchainSampleId)

      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const blockchainSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      if (!blockchainSample.exists) {
        throw new Error('A minta nem található a blockchainen.')
      }

      const currentStatus = Number(
        blockchainSample.status,
      ) as BlockchainSampleStatus

      const isValidTransition =
        (currentStatus === 0 && newStatus === 1) ||
        (currentStatus === 1 && newStatus === 2) ||
        (currentStatus === 2 && newStatus === 1)

      if (!isValidTransition) {
        throw new Error('Ez a státuszváltás nem engedélyezett.')
      }

      const signerAddress = await signer.getAddress()

      if (
        blockchainSample.currentResponsible.toLowerCase() !==
        signerAddress.toLowerCase()
      ) {
        throw new Error(
          'Csak a minta aktuális felelőse módosíthatja a státuszt.',
        )
      }

      const transaction = await contract.changeStatus(
        BigInt(sample.blockchainSampleId),
        newStatus,
      )

      const transactionHash = transaction.hash

      setBlockchainSuccess(
        `A tranzakció elküldve. Hash: ${transactionHash}`,
      )

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('A blockchain-tranzakció sikertelen volt.')
      }

      const updatedSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      setBlockchainStatuses((previous) => ({
        ...previous,
        [sample.blockchainSampleId]: {
          status: Number(
            updatedSample.status,
          ) as BlockchainSampleStatus,
          currentResponsible: updatedSample.currentResponsible,
        },
      }))

      setBlockchainSuccess(
        `A minta státusza sikeresen módosult: ${
          STATUS_LABELS[newStatus]
        }. Tranzakció hash: ${transactionHash}`,
      )
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setBlockchainError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setBlockchainError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt a státuszváltás során.',
        )
      }
    } finally {
      setIsChangingStatus(null)
    }
  }

  // Minta lezárása – kizárólag az aktuális felelős Analyst
  const handleCloseSample = async (sample: Sample) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.blockchainSampleId)

      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const signerAddress = await signer.getAddress()

      const blockchainSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      if (!blockchainSample.exists) {
        throw new Error('A minta nem található a blockchainen.')
      }

      if (Number(blockchainSample.status) !== 2) {
        throw new Error('Csak tárolt állapotú minta zárható le.')
      }

      if (
        blockchainSample.currentResponsible.toLowerCase() !==
        signerAddress.toLowerCase()
      ) {
        throw new Error(
          'Csak a minta aktuális felelőse zárhatja le a mintát.',
        )
      }

      const role = Number(
        await contract.getUserRole(signerAddress),
      )

      if (role !== 3) {
        throw new Error(
          'A minta lezárásához Analyst jogosultság szükséges.',
        )
      }

      const transaction = await contract.closeSample(
        BigInt(sample.blockchainSampleId),
      )

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('A minta lezárása sikertelen volt.')
      }

      const updatedSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      setBlockchainStatuses((previous) => ({
        ...previous,
        [sample.blockchainSampleId]: {
          status: Number(
            updatedSample.status,
          ) as BlockchainSampleStatus,
          currentResponsible: updatedSample.currentResponsible,
        },
      }))

      setBlockchainSuccess(
        `A minta sikeresen lezárult. Tranzakció hash: ${transaction.hash}`,
      )
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setBlockchainError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setBlockchainError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt a minta lezárásakor.',
        )
      }
    } finally {
      setIsChangingStatus(null)
    }
  }

  // Minta archiválása – kizárólag Admin
  const handleArchiveSample = async (sample: Sample) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.blockchainSampleId)

      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const signerAddress = await signer.getAddress()

      const role = Number(
        await contract.getUserRole(signerAddress),
      )

      if (role !== 1) {
        throw new Error(
          'A minta archiválásához Admin jogosultság szükséges.',
        )
      }

      const blockchainSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      if (!blockchainSample.exists) {
        throw new Error('A minta nem található a blockchainen.')
      }

      if (Number(blockchainSample.status) !== 3) {
        throw new Error('Csak lezárt minta archiválható.')
      }

      const transaction = await contract.archiveSample(
        BigInt(sample.blockchainSampleId),
      )

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('A minta archiválása sikertelen volt.')
      }

      const updatedSample = await contract.getSample(
        BigInt(sample.blockchainSampleId),
      )

      setBlockchainStatuses((previous) => ({
        ...previous,
        [sample.blockchainSampleId]: {
          status: Number(
            updatedSample.status,
          ) as BlockchainSampleStatus,
          currentResponsible: updatedSample.currentResponsible,
        },
      }))

      setBlockchainSuccess(
        `A minta sikeresen archiválva. Tranzakció hash: ${transaction.hash}`,
      )
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setBlockchainError('A MetaMask-tranzakciót elutasítottad.')
      } else {
        setBlockchainError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt a minta archiválásakor.',
        )
      }
    } finally {
      setIsChangingStatus(null)
    }
  }

  // Űrlapmezők kezelése
  const handleInputChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Űrlap alaphelyzetbe állítása
  const resetForm = () => {
    setFormData({
      name: '',
      sampleType: '',
      description: '',
    })

    setFormError(null)
  }

  // Új minta létrehozása blockchain és adatbázis segítségével
  const handleCreateSample = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setFormError(null)
    setSuccessMessage(null)

    const name = formData.name.trim()
    const sampleType = formData.sampleType.trim()
    const description = formData.description?.trim() || null

    if (name.length < 2 || name.length > 200) {
      setFormError(
        'A minta nevének 2 és 200 karakter között kell lennie.',
      )
      return
    }

    if (sampleType.length < 2 || sampleType.length > 100) {
      setFormError(
        'A mintatípusnak 2 és 100 karakter között kell lennie.',
      )
      return
    }

    let blockchainSampleId = ''
    let blockchainTxHash: string | null = null

    try {
      setIsSubmitting(true)

      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const transaction = await contract.registerSample()

      blockchainTxHash = transaction.hash

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error(
          'A blockchain-tranzakció nem fejeződött be sikeresen.',
        )
      }

      const registrationEvent = receipt.logs
        .map((log: Log) => {
          try {
            return contract.interface.parseLog(log)
          } catch {
            return null
          }
        })
        .find(
          (event: LogDescription | null) =>
            event?.name === 'SampleRegistered',
        )

      if (!registrationEvent) {
        throw new Error(
          'A SampleRegistered esemény nem található a tranzakcióban.',
        )
      }

      blockchainSampleId = registrationEvent.args[0].toString()

      const requestData: CreateSampleRequest = {
        blockchainSampleId,
        name,
        sampleType,
        description,
      }

      await sampleService.create(requestData)

      const refreshSuccessful = await fetchSamples()

      if (!refreshSuccessful) {
        setFormError(
          'A minta létrejött, de a lista frissítése nem sikerült. Frissítsd az oldalt.',
        )
        return
      }

      resetForm()
      setIsCreateFormOpen(false)

      setSuccessMessage(
        `A minta sikeresen létrejött. Blockchain ID: ${blockchainSampleId}`,
      )
    } catch (err: unknown) {
      if (blockchainSampleId && blockchainTxHash) {
        const apiError = axios.isAxiosError(err)
          ? err.response?.data?.detail ??
            'Az API nem tudta elmenteni a minta adatait.'
          : err instanceof Error
            ? err.message
            : 'Ismeretlen hiba történt.'

        setFormError(
          `A blockchain-regisztráció sikerült (ID: ${blockchainSampleId}), de az adatbázis mentése nem. ${apiError} Tranzakcióazonosító: ${blockchainTxHash}`,
        )
      } else if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 4001
      ) {
        setFormError('A MetaMask-tranzakciót elutasítottad.')
      } else if (axios.isAxiosError(err)) {
        setFormError(
          err.response?.data?.detail ??
            'Nem sikerült elmenteni a minta adatait.',
        )
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Váratlan hiba történt a minta regisztrálásakor.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat('hu-HU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(date))

  return (
    <section className="page-section">
      <div className="page-heading">
        <span className="eyebrow">MINTAKEZELÉS</span>
        <h1>Minták</h1>
        <p>
          A laboratóriumi minták regisztrálása, keresése és
          életciklusának nyomon követése.
        </p>
      </div>

      {successMessage && (
        <div className="samples-success" role="status">
          {successMessage}
        </div>
      )}

      <div className="samples-panel">
        <div className="samples-panel-header">
          <div>
            <h2>Regisztrált minták</h2>
            <p>
              A rendszerben nyilvántartott laboratóriumi minták.
            </p>
          </div>

          <div className="samples-header-actions">
            <span className="samples-count">
              {samples.length} minta
            </span>

            <button
              type="button"
              className="secondary-button"
              onClick={loadBlockchainStatuses}
              disabled={isLoadingStatuses || samples.length === 0}
            >
              {isLoadingStatuses
                ? 'Státuszok betöltése...'
                : 'Blockchain-státuszok frissítése'}
            </button>

            <button
              type="button"
              className="primary-button"
              onClick={() => {
                setIsCreateFormOpen((previous) => !previous)
                setFormError(null)
                setSuccessMessage(null)
              }}
            >
              {isCreateFormOpen ? 'Űrlap bezárása' : '+ Új minta'}
            </button>
          </div>
        </div>

        {isCreateFormOpen && (
          <form
            className="sample-form"
            onSubmit={handleCreateSample}
          >
            <div className="sample-form-heading">
              <h3>Új minta regisztrálása</h3>
              <p>
                Add meg a laboratóriumi minta alapadatait.
                A Blockchain ID automatikusan generálódik.
              </p>
            </div>

            <div className="sample-form-grid">
              <div className="form-field">
                <label htmlFor="name">Minta neve *</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  minLength={2}
                  maxLength={200}
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Például: Vízvizsgálati minta"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="sampleType">Mintatípus *</label>
                <input
                  id="sampleType"
                  name="sampleType"
                  type="text"
                  minLength={2}
                  maxLength={100}
                  value={formData.sampleType}
                  onChange={handleInputChange}
                  placeholder="Például: Víz"
                  required
                />
              </div>

              <div className="form-field form-field-full">
                <label htmlFor="description">Leírás</label>
                <textarea
                  id="description"
                  name="description"
                  rows={3}
                  maxLength={2000}
                  value={formData.description ?? ''}
                  onChange={handleInputChange}
                  placeholder="A mintával kapcsolatos további információk..."
                />
              </div>
            </div>

            {formError && (
              <div className="samples-error" role="alert">
                {formError}
              </div>
            )}

            <div className="sample-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  resetForm()
                  setIsCreateFormOpen(false)
                }}
                disabled={isSubmitting}
              >
                Mégse
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Blockchain-regisztráció folyamatban...'
                  : 'Minta regisztrálása'}
              </button>
            </div>
          </form>
        )}

        {blockchainError && (
          <div className="samples-error" role="alert">
            {blockchainError}
          </div>
        )}

        {blockchainSuccess && (
          <div className="samples-success" role="status">
            {blockchainSuccess}
          </div>
        )}

        {isLoading && (
          <div className="samples-message">
            Minták betöltése...
          </div>
        )}

        {!isLoading && error && (
          <div className="samples-error" role="alert">
            {error}
          </div>
        )}

        {!isLoading && !error && samples.length === 0 && (
          <div className="samples-message">
            Még nincs regisztrált minta.
          </div>
        )}

        {!isLoading && !error && samples.length > 0 && (
          <div className="samples-table-wrapper">
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Név</th>
                  <th>Blockchain ID</th>
                  <th>Minta típusa</th>
                  <th>Státusz</th>
                  <th>Létrehozás dátuma</th>
                  <th>Művelet</th>
                </tr>
              </thead>

              <tbody>
                {samples.map((sample) => {
                  const blockchainInfo =
                    blockchainStatuses[sample.blockchainSampleId]

                  const status = blockchainInfo?.status

                  const nextStatus =
                    status === 0
                      ? 1
                      : status === 1
                        ? 2
                        : status === 2
                          ? 1
                          : null

                  return (
                    <tr key={sample.id}>
                      <td className="sample-name">
                        {sample.name}
                      </td>

                      <td>{sample.blockchainSampleId}</td>

                      <td>{sample.sampleType}</td>

                      <td>
                        {status !== undefined
                          ? STATUS_LABELS[status]
                          : 'Nincs betöltve'}
                      </td>

                      <td>{formatDate(sample.createdAtUtc)}</td>

                      <td>
                        {status === 0 || status === 1 ? (
                          <button
                            type="button"
                            className="secondary-button"
                            disabled={
                              isChangingStatus === sample.blockchainSampleId
                            }
                            onClick={() => {
                              if (nextStatus !== null) {
                                void handleChangeStatus(
                                  sample,
                                  nextStatus,
                                )
                              }
                            }}
                          >
                            {isChangingStatus === sample.blockchainSampleId
                              ? 'Folyamatban...'
                              : status === 0
                                ? 'Feldolgozás indítása'
                                : 'Tárolás'}
                          </button>
                        ) : status === 2 ? (
                          <div className="sample-form-actions">
                            <button
                              type="button"
                              className="secondary-button"
                              disabled={
                                isChangingStatus === sample.blockchainSampleId
                              }
                              onClick={() =>
                                void handleChangeStatus(sample, 1)
                              }
                            >
                              Feldolgozás újraindítása
                            </button>

                            <button
                              type="button"
                              className="primary-button"
                              disabled={
                                isChangingStatus === sample.blockchainSampleId
                              }
                              onClick={() =>
                                void handleCloseSample(sample)
                              }
                            >
                              Minta lezárása
                            </button>
                          </div>
                        ) : status === 3 ? (
                          <button
                            type="button"
                            className="primary-button"
                            disabled={
                              isChangingStatus === sample.blockchainSampleId
                            }
                            onClick={() =>
                              void handleArchiveSample(sample)
                            }
                          >
                            {isChangingStatus === sample.blockchainSampleId
                              ? 'Folyamatban...'
                              : 'Archiválás'}
                          </button>
                        ) : status === 4 ? (
                          'Archiválva'
                        ) : (
                          '–'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default SamplesPage
