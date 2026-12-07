
import { useEffect, useMemo, useState } from 'react'
import sampleService from '../services/api/sampleService'
import {
  getConfiguredChainId,
  getReadOnlySampleTrackingContractForSample,
} from '../services/blockchain/contract'
import type { Sample } from '../types/sample'

type BlockchainSampleInfo = {
  status: number
  currentResponsible: string
}

type DashboardSample = Sample & {
  blockchainStatus?: number
  currentResponsible?: string
  blockchainAvailable: boolean
}

const statusLabels: Record<number, string> = {
  0: 'Regisztrált',
  1: 'Feldolgozás alatt',
  2: 'Tárolt',
  3: 'Lezárt',
  4: 'Archivált',
}

const statusClassNames: Record<number, string> = {
  0: 'status-registered',
  1: 'status-processing',
  2: 'status-stored',
  3: 'status-closed',
  4: 'status-archived',
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('hu-HU', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function shortenAddress(address?: string) {
  if (!address) return '—'

  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function DashboardPage() {
  const [samples, setSamples] = useState<DashboardSample[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [blockchainError, setBlockchainError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadDashboard() {
      setIsLoading(true)
      setError('')
      setBlockchainError('')

      try {
        const apiSamples = await sampleService.getAll()

        if (!isMounted) return

        if (apiSamples.length === 0) {
          setSamples([])
          setIsLoading(false)
          return
        }

        const configuredChainId = getConfiguredChainId()

        const blockchainResults = await Promise.all(
          apiSamples.map(async (sample: Sample): Promise<DashboardSample> => {
            try {
              if (
                !sample.blockchainDeploymentId ||
                !sample.blockchainChainId ||
                !sample.blockchainContractAddress ||
                BigInt(sample.blockchainChainId) !== configuredChainId
              ) {
                throw new Error('Blockchain deployment is unavailable.')
              }

              const contract =
                await getReadOnlySampleTrackingContractForSample(sample)

              const blockchainSample = await contract.getSample(
                BigInt(sample.blockchainSampleId)
              ) as BlockchainSampleInfo

              return {
                ...sample,
                blockchainStatus: Number(blockchainSample.status),
                currentResponsible: blockchainSample.currentResponsible,
                blockchainAvailable: true,
              }
            } catch {
              return {
                ...sample,
                blockchainAvailable: false,
              }
            }
          })
        )

        if (!isMounted) return

        setSamples(blockchainResults)

        const unavailableCount = blockchainResults.filter(
        (sample: DashboardSample) => !sample.blockchainAvailable
        ).length

        if (unavailableCount > 0) {
          setBlockchainError(
            `${unavailableCount} minta blockchain-adata nem érhető el. Ellenőrizd a helyi hálózatot és a szerződés állapotát.`
          )
        }
      } catch (err) {
        if (!isMounted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Nem sikerült betölteni a Dashboard adatait.'
        )
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      isMounted = false
    }
  }, [])

  const statistics = useMemo(() => {
    const availableSamples = samples.filter(
      (sample) => sample.blockchainAvailable
    )

    const countByStatus = (status: number) =>
      availableSamples.filter(
        (sample) => sample.blockchainStatus === status
      ).length

    const responsibleCount = new Set(
      availableSamples
        .map((sample) => sample.currentResponsible?.toLowerCase())
        .filter(Boolean)
    ).size

    return {
      total: samples.length,
      registered: countByStatus(0),
      processing: countByStatus(1),
      stored: countByStatus(2),
      closed: countByStatus(3),
      archived: countByStatus(4),
      responsibleCount,
      available: availableSamples.length,
    }
  }, [samples])

  const recentSamples = useMemo(() => {
    return [...samples]
      .sort(
        (a, b) =>
          new Date(b.createdAtUtc).getTime() -
          new Date(a.createdAtUtc).getTime()
      )
      .slice(0, 5)
  }, [samples])

  const statisticCards = [
    {
      label: 'Összes minta',
      value: statistics.total,
      className: 'stat-total',
      description: 'Regisztrált mintarekord',
    },
    {
      label: 'Regisztrált',
      value: statistics.registered,
      className: 'stat-registered',
      description: 'Feldolgozásra vár',
    },
    {
      label: 'Feldolgozás alatt',
      value: statistics.processing,
      className: 'stat-processing',
      description: 'Aktív feldolgozás',
    },
    {
      label: 'Tárolt',
      value: statistics.stored,
      className: 'stat-stored',
      description: 'Tárolási állapotban',
    },
    {
      label: 'Lezárt',
      value: statistics.closed,
      className: 'stat-closed',
      description: 'Lezárt minták',
    },
    {
      label: 'Archivált',
      value: statistics.archived,
      className: 'stat-archived',
      description: 'Archivált minták',
    },
  ]

  return (
    <section className="page-section dashboard-page">
      <div className="page-heading">
        <span className="eyebrow">ÁTTEKINTÉS</span>
        <h1>Dashboard</h1>
        <p>
          A laboratóriumi minták, státuszok és felelősök
          aktuális összesítése.
        </p>
      </div>

      {error && (
        <div className="dashboard-alert dashboard-alert-error">
          <strong>Adatbetöltési hiba</strong>
          <p>{error}</p>
        </div>
      )}

      {blockchainError && (
        <div className="dashboard-alert dashboard-alert-warning">
          <strong>Blockchain-adatok figyelmeztetése</strong>
          <p>{blockchainError}</p>
        </div>
      )}

      <div className="dashboard-section-heading">
        <div>
          <h2>Rendszerstatisztikák</h2>
          <p>Aktuális mintaszámok és státuszok</p>
        </div>

        <span className="dashboard-data-label">
          {isLoading ? 'Adatok betöltése...' : 'Élő adatok'}
        </span>
      </div>

      <div className="dashboard-stat-grid">
        {statisticCards.map((card) => (
          <div
            className={`dashboard-stat-card ${card.className}`}
            key={card.label}
          >
            <span className="dashboard-stat-label">
              {card.label}
            </span>

            <strong className="dashboard-stat-value">
              {isLoading ? '—' : card.value}
            </strong>

            <span className="dashboard-stat-description">
              {card.description}
            </span>
          </div>
        ))}
      </div>

      <div className="dashboard-secondary-grid">
        <div className="dashboard-info-card">
          <span className="dashboard-info-label">
            Aktív felelősök
          </span>

          <strong>
            {isLoading ? '—' : statistics.responsibleCount}
          </strong>

          <p>
            A mintákhoz jelenleg hozzárendelt egyedi wallet címek
          </p>
        </div>

        <div className="dashboard-info-card">
          <span className="dashboard-info-label">
            Blockchain-elérhetőség
          </span>

          <strong>
            {isLoading
              ? 'Ellenőrzés...'
              : statistics.available === statistics.total &&
                  statistics.total > 0
                ? 'Elérhető'
                : statistics.available > 0
                  ? 'Részleges'
                  : 'Nem ellenőrizhető'}
          </strong>

          <p>
            {isLoading
              ? 'A smart contract lekérdezése folyamatban.'
              : `${statistics.available} / ${statistics.total} minta blockchain-adata elérhető.`}
          </p>
        </div>
      </div>

      <div className="dashboard-recent-panel">
        <div className="dashboard-panel-header">
          <div>
            <h2>Legutóbbi minták</h2>
            <p>Az utoljára regisztrált öt minta</p>
          </div>

          <span className="dashboard-panel-count">
            {samples.length} minta
          </span>
        </div>

        {isLoading ? (
          <div className="dashboard-empty-state">
            Minták betöltése...
          </div>
        ) : recentSamples.length === 0 ? (
          <div className="dashboard-empty-state">
            <strong>Még nincs regisztrált minta.</strong>
            <p>
              Az első minta létrehozása után itt jelennek meg a
              legfrissebb adatok.
            </p>
          </div>
        ) : (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Minta neve</th>
                  <th>Blockchain ID</th>
                  <th>Státusz</th>
                  <th>Felelős</th>
                  <th>Regisztráció</th>
                </tr>
              </thead>

              <tbody>
                {recentSamples.map((sample) => (
                  <tr key={sample.id}>
                    <td className="dashboard-sample-name">
                      {sample.name}
                    </td>

                    <td>
                      <div>#{sample.blockchainSampleId}</div>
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
                      {sample.blockchainAvailable &&
                      sample.blockchainStatus !== undefined ? (
                        <span
                          className={`dashboard-status ${
                            statusClassNames[sample.blockchainStatus] ??
                            ''
                          }`}
                        >
                          {statusLabels[sample.blockchainStatus] ??
                            'Ismeretlen'}
                        </span>
                      ) : (
                        <span className="dashboard-status status-unavailable">
                          Nem elérhető
                        </span>
                      )}
                    </td>

                    <td>
                      {shortenAddress(sample.currentResponsible)}
                    </td>

                    <td>{formatDate(sample.createdAtUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default DashboardPage
