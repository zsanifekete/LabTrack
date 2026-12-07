import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ChangeEvent, FormEvent } from 'react'
import type { Log, LogDescription } from 'ethers'
import axios from 'axios'

import sampleService from '../services/api/sampleService'
import userProfileService from '../services/userProfileService'

import {
  connectWallet,
  getSampleDeployment,
  getSampleTrackingContract,
  getSampleTrackingContractForSample,
} from '../services/blockchain/contract'

import type {
  CreateSampleRequest,
  Sample,
} from '../types/sample'

import type { UserProfile } from '../types/userProfile'

type BlockchainSampleStatus = 0 | 1 | 2 | 3 | 4

interface BlockchainSampleInfo {
  status: BlockchainSampleStatus
  currentResponsible: string
}

interface PendingBlockchainRegistration {
  request: CreateSampleRequest
  transactionHash: string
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

function StatusBadge({ status }: { status?: BlockchainSampleStatus }) {
  if (status === undefined) {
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
          background: '#f8fafc',
          color: '#64748b',
          border: '1px solid #e2e8f0',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: '#94a3b8',
          }}
        />
        Nincs betöltve
      </span>
    )
  }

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

function SamplesPage() {
  const [samples, setSamples] = useState<Sample[]>([])
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingProfiles, setIsLoadingProfiles] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [pendingBlockchainRegistration, setPendingBlockchainRegistration] =
    useState<PendingBlockchainRegistration | null>(null)

  const [blockchainStatuses, setBlockchainStatuses] = useState<
    Record<string, BlockchainSampleInfo>
  >({})
  const [isLoadingStatuses, setIsLoadingStatuses] = useState(false)
  const [isChangingStatus, setIsChangingStatus] = useState<string | null>(null)
  const [blockchainError, setBlockchainError] = useState<string | null>(null)
  const [blockchainSuccess, setBlockchainSuccess] = useState<string | null>(null)

  const [formData, setFormData] = useState<
    Omit<
      CreateSampleRequest,
      | 'blockchainSampleId'
      | 'blockchainDeploymentId'
      | 'blockchainChainId'
      | 'blockchainContractAddress'
    >
  >({
    name: '',
    sampleType: '',
    description: '',
  })

  // Minták újratöltése.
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

  // Felhasználói profilok betöltése az adatbázisból.
  const fetchUserProfiles = useCallback(async () => {
    setIsLoadingProfiles(true)

    try {
      const profiles = await userProfileService.getAll()
      setUserProfiles(profiles)
    } catch (err: unknown) {
      console.error('Felhasználói profilok betöltési hiba:', err)
    } finally {
      setIsLoadingProfiles(false)
    }
  }, [])

  // Kezdeti adatbetöltés.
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

  // Blockchain-státuszok lekérdezése.
  const loadBlockchainStatuses = async () => {
    setIsLoadingStatuses(true)
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      const { signer, provider } = await connectWallet()
      const network = await provider.getNetwork()

      const results = await Promise.all(
        samples.map(async (sample) => {
          try {
            const deployment = getSampleDeployment(sample)
            if (deployment.chainId !== network.chainId) {
              return null
            }

            const contract =
              await getSampleTrackingContractForSample(signer, sample)
            const blockchainSample = await contract.getSample(
              BigInt(sample.blockchainSampleId),
            )

            if (!blockchainSample.exists) {
              return null
            }

            return {
              id: sample.id,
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

  // Blockchain-tárcacímhez tartozó felhasználói név meghatározása.
  const getResponsibleName = (address: string) => {
    const profile = userProfiles.find(
      (user) =>
        user.walletAddress.toLowerCase() === address.toLowerCase(),
    )

    return profile?.fullName ?? 'Nincs megadva'
  }

  // Blockchain-státusz módosítása.
  const handleChangeStatus = async (
    sample: Sample,
    newStatus: 1 | 2,
  ) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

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
        [sample.id]: {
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

  // Minta lezárása – kizárólag az aktuális felelős Analyst.
  const handleCloseSample = async (sample: Sample) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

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
        [sample.id]: {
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

  // Minta archiválása – kizárólag Admin.
  const handleArchiveSample = async (sample: Sample) => {
    setBlockchainError(null)
    setBlockchainSuccess(null)

    try {
      setIsChangingStatus(sample.id)

      const deployment = getSampleDeployment(sample)
      const { signer } = await connectWallet(deployment.chainId)
      const contract =
        await getSampleTrackingContractForSample(signer, sample)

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
        [sample.id]: {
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

  // Űrlapmezők kezelése.
  const handleInputChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Űrlap alaphelyzetbe állítása.
  const resetForm = () => {
    setFormData({
      name: '',
      sampleType: '',
      description: '',
    })

    setFormError(null)
  }

  // Új minta létrehozása blockchain és adatbázis segítségével.
  const handleCreateSample = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (pendingBlockchainRegistration) {
      return
    }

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

      const { signer, provider } = await connectWallet()
      const network = await provider.getNetwork()
      const contract = getSampleTrackingContract(signer)
      const blockchainContractAddress = await contract.getAddress()
      const blockchainDeploymentId = await contract.deploymentId()

      const transaction = await contract.registerSample()

      const transactionHash = transaction.hash
      blockchainTxHash = transactionHash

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
        blockchainDeploymentId,
        blockchainChainId: network.chainId.toString(),
        blockchainContractAddress,
        name,
        sampleType,
        description,
      }

      setPendingBlockchainRegistration({
        request: requestData,
        transactionHash,
      })

      await sampleService.create(requestData)
      setPendingBlockchainRegistration(null)

      const refreshSuccessful = await fetchSamples()

      if (!refreshSuccessful) {
        setFormError(null)
        setIsCreateFormOpen(false)
        setSuccessMessage(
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

  const handleRetryDatabaseSave = async () => {
    if (!pendingBlockchainRegistration) {
      return
    }

    setFormError(null)
    setIsSubmitting(true)

    try {
      const { request, transactionHash } =
        pendingBlockchainRegistration

      await sampleService.create(request)
      setPendingBlockchainRegistration(null)

      const refreshSuccessful = await fetchSamples()

      if (!refreshSuccessful) {
        setFormError(null)
        setIsCreateFormOpen(false)
        setSuccessMessage(
          'A minta adatbázisba mentése sikerült, de a lista frissítése nem. Frissítsd az oldalt.',
        )
        return
      }

      resetForm()
      setIsCreateFormOpen(false)
      setSuccessMessage(
        `A minta adatai sikeresen elmentve. Blockchain ID: ${request.blockchainSampleId}. Tranzakcióazonosító: ${transactionHash}`,
      )
    } catch (err: unknown) {
      const apiError = axios.isAxiosError(err)
        ? err.response?.data?.detail ??
          'Az API nem tudta elmenteni a minta adatait.'
        : err instanceof Error
          ? err.message
          : 'Ismeretlen hiba történt.'

      setFormError(
        `Az adatbázis-mentés újrapróbálása nem sikerült. ${apiError}`,
      )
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

  const filteredSamples = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return samples.filter((sample) => {
      const blockchainInfo = blockchainStatuses[sample.id]
      const status = blockchainInfo?.status

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'unloaded' && status === undefined) ||
        String(status) === statusFilter

      if (!matchesStatus) {
        return false
      }

      if (!query) {
        return true
      }

      const responsibleName = blockchainInfo
        ? getResponsibleName(blockchainInfo.currentResponsible).toLowerCase()
        : ''

      return (
        sample.name.toLowerCase().includes(query) ||
        sample.sampleType.toLowerCase().includes(query) ||
        sample.blockchainSampleId.toLowerCase().includes(query) ||
        (sample.description ?? '').toLowerCase().includes(query) ||
        responsibleName.includes(query)
      )
    })
  }, [samples, blockchainStatuses, searchQuery, statusFilter, userProfiles])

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
            <h2 style={{ margin: 0 }}>Regisztrált minták</h2>
            <p style={{ margin: '6px 0 0' }}>
              A rendszerben nyilvántartott laboratóriumi minták és
              blokklánc-állapotuk.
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
            <span className="samples-count">
              {filteredSamples.length} / {samples.length} minta
            </span>

            <button
              type="button"
              className="secondary-button"
              style={getButtonStyle('secondary', {
                disabled: isLoadingStatuses || samples.length === 0,
              })}
              onClick={loadBlockchainStatuses}
              disabled={isLoadingStatuses || samples.length === 0}
            >
              {isLoadingStatuses
                ? 'Státuszok betöltése...'
                : 'Blockchain-státuszok frissítése'}
            </button>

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
              className={
                isCreateFormOpen ? 'secondary-button' : 'primary-button'
              }
              style={getButtonStyle(
                isCreateFormOpen ? 'secondary' : 'primary',
              )}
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

        {!isLoading && !error && samples.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '14px',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 18px',
              marginBottom: '22px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
            }}
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Keresés név, típus, Blockchain ID vagy felelős alapján..."
              aria-label="Minták keresése"
              style={{
                flex: '1 1 280px',
                maxWidth: '440px',
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                fontSize: '0.9rem',
              }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                paddingLeft: '4px',
                paddingRight: '4px',
              }}
            >
              <label
                htmlFor="statusFilter"
                style={{ fontSize: '0.875rem', color: '#475569' }}
              >
                Státusz:
              </label>
              <select
                id="statusFilter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#fff',
                  fontSize: '0.875rem',
                }}
              >
                <option value="all">Mind</option>
                <option value="0">Regisztrált</option>
                <option value="1">Feldolgozás alatt</option>
                <option value="2">Tárolt</option>
                <option value="3">Lezárt</option>
                <option value="4">Archivált</option>
                <option value="unloaded">Nincs betöltve</option>
              </select>
            </div>
          </div>
        )}

        {isCreateFormOpen && (
          <form
            className="sample-form"
            onSubmit={handleCreateSample}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: '24px',
            }}
          >
            <div className="sample-form-heading">
              <h3>Új minta regisztrálása</h3>
              <p>
                Add meg a laboratóriumi minta alapadatait. A Blockchain ID
                automatikusan generálódik.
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

            {pendingBlockchainRegistration && (
              <button
                type="button"
                className="primary-button"
                style={getButtonStyle('primary', {
                  disabled: isSubmitting,
                })}
                onClick={handleRetryDatabaseSave}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Adatbázis-mentés folyamatban...'
                  : 'Adatbázis-mentés újrapróbálása'}
              </button>
            )}

            <div
              className="sample-form-actions"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                marginTop: '14px',
              }}
            >
              <button
                type="button"
                className="secondary-button"
                style={getButtonStyle('secondary', { disabled: isSubmitting })}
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
                style={getButtonStyle('primary', {
                  disabled:
                    isSubmitting || pendingBlockchainRegistration !== null,
                })}
                disabled={
                  isSubmitting || pendingBlockchainRegistration !== null
                }
              >
                {isSubmitting
                  ? 'Blockchain-regisztráció folyamatban...'
                  : pendingBlockchainRegistration
                    ? 'A blokklánc-regisztráció már sikerült'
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
          <div className="samples-message">Minták betöltése...</div>
        )}

        {!isLoading && error && (
          <div className="samples-error" role="alert">
            {error}
          </div>
        )}

        {!isLoading && !error && samples.length === 0 && (
          <div className="samples-message">Még nincs regisztrált minta.</div>
        )}

        {!isLoading &&
          !error &&
          samples.length > 0 &&
          filteredSamples.length === 0 && (
            <div className="samples-message">
              A megadott keresési vagy szűrési feltételekkel nincs találat.
            </div>
          )}

        {!isLoading && !error && filteredSamples.length > 0 && (
          <div className="samples-table-wrapper">
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Név</th>
                  <th>Blockchain ID</th>
                  <th>Minta típusa</th>
                  <th>Státusz</th>
                  <th>Felelős</th>
                  <th>Létrehozás dátuma</th>
                  <th>Művelet</th>
                </tr>
              </thead>

              <tbody>
                {filteredSamples.map((sample) => {
                  const blockchainInfo =
                    blockchainStatuses[sample.id]

                  const status = blockchainInfo?.status
                  const isRowBusy =
                    isChangingStatus === sample.id
                  const isAnyRowBusy = isChangingStatus !== null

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
                        <div>{sample.name}</div>
                        {sample.description && (
                          <div
                            style={{
                              fontSize: '0.8125rem',
                              color: '#64748b',
                              fontWeight: 400,
                              marginTop: '2px',
                            }}
                          >
                            {sample.description}
                          </div>
                        )}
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

                      <td>{sample.sampleType}</td>

                      <td>
                        <StatusBadge status={status} />
                      </td>

                      <td>
                        {blockchainInfo ? (
                          <div>
                            <strong>
                              {getResponsibleName(
                                blockchainInfo.currentResponsible,
                              )}
                            </strong>
                            <div
                              style={{
                                fontFamily:
                                  'ui-monospace, SFMono-Regular, Menlo, monospace',
                                fontSize: '0.78rem',
                                color: '#64748b',
                                marginTop: '2px',
                              }}
                            >
                              {`${blockchainInfo.currentResponsible.slice(0, 6)}...${blockchainInfo.currentResponsible.slice(-4)}`}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>–</span>
                        )}
                      </td>

                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(sample.createdAtUtc)}
                      </td>

                      <td>
                        {status === 0 || status === 1 ? (
                          <button
                            type="button"
                            className="secondary-button"
                            style={getButtonStyle('secondary', {
                              compact: true,
                              disabled: isAnyRowBusy,
                            })}
                            disabled={isAnyRowBusy}
                            onClick={() => {
                              if (nextStatus !== null) {
                                void handleChangeStatus(sample, nextStatus)
                              }
                            }}
                          >
                            {isRowBusy
                              ? 'Folyamatban...'
                              : status === 0
                                ? 'Feldolgozás indítása'
                                : 'Tárolás'}
                          </button>
                        ) : status === 2 ? (
                          <div
                            className="sample-form-actions"
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '8px',
                              alignItems: 'center',
                            }}
                          >
                            <button
                              type="button"
                              className="secondary-button"
                              style={getButtonStyle('subtle', {
                                compact: true,
                                disabled: isAnyRowBusy,
                              })}
                              disabled={isAnyRowBusy}
                              onClick={() =>
                                void handleChangeStatus(sample, 1)
                              }
                            >
                              {isRowBusy
                                ? 'Folyamatban...'
                                : 'Feldolgozás újraindítása'}
                            </button>

                            <button
                              type="button"
                              className="primary-button"
                              style={getButtonStyle('primary', {
                                compact: true,
                                disabled: isAnyRowBusy,
                              })}
                              disabled={isAnyRowBusy}
                              onClick={() => void handleCloseSample(sample)}
                            >
                              {isRowBusy ? 'Folyamatban...' : 'Minta lezárása'}
                            </button>
                          </div>
                        ) : status === 3 ? (
                          <button
                            type="button"
                            className="primary-button"
                            style={getButtonStyle('primary', {
                              compact: true,
                              disabled: isAnyRowBusy,
                            })}
                            disabled={isAnyRowBusy}
                            onClick={() => void handleArchiveSample(sample)}
                          >
                            {isRowBusy ? 'Folyamatban...' : 'Archiválás'}
                          </button>
                        ) : status === 4 ? (
                          <span
                            style={{ fontSize: '0.85rem', color: '#64748b' }}
                          >
                            Archiválva
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>–</span>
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
