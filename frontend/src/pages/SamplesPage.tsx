
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import axios from 'axios'
import sampleService from '../services/api/sampleService'
import type {
  CreateSampleRequest,
  Sample,
} from '../types/sample'

function SamplesPage() {
  const [samples, setSamples] = useState<Sample[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [formData, setFormData] = useState<CreateSampleRequest>({
    blockchainSampleId: '',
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
      blockchainSampleId: '',
      name: '',
      sampleType: '',
      description: '',
    })

    setFormError(null)
  }

  // Új minta létrehozása
  const handleCreateSample = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setFormError(null)
    setSuccessMessage(null)

    const requestData: CreateSampleRequest = {
      blockchainSampleId: formData.blockchainSampleId.trim(),
      name: formData.name.trim(),
      sampleType: formData.sampleType.trim(),
      description: formData.description?.trim() || null,
    }

    // Blockchain ID ellenőrzése
    if (!/^[0-9]{1,78}$/.test(requestData.blockchainSampleId)) {
      setFormError(
        'A Blockchain ID kizárólag számjegyeket tartalmazhat, legfeljebb 78 karakter hosszúságban.',
      )
      return
    }

    // Minta nevének ellenőrzése
    if (
      requestData.name.length < 2 ||
      requestData.name.length > 200
    ) {
      setFormError(
        'A minta nevének 2 és 200 karakter között kell lennie.',
      )
      return
    }

    // Mintatípus ellenőrzése
    if (
      requestData.sampleType.length < 2 ||
      requestData.sampleType.length > 100
    ) {
      setFormError(
        'A mintatípusnak 2 és 100 karakter között kell lennie.',
      )
      return
    }

    try {
      setIsSubmitting(true)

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
      setSuccessMessage('A minta sikeresen létrejött.')
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 409) {
          setFormError(
            'Ez a Blockchain ID már szerepel a rendszerben.',
          )
        } else {
          setFormError(
            err.response?.data?.detail ??
              'Nem sikerült létrehozni a mintát.',
          )
        }
      } else {
        setFormError(
          'Váratlan hiba történt a minta létrehozásakor.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  // Dátum formázása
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
            <p>A rendszerben nyilvántartott laboratóriumi minták.</p>
          </div>

          <div className="samples-header-actions">
            <span className="samples-count">
              {samples.length} minta
            </span>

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
              <p>Add meg a laboratóriumi minta alapadatait.</p>
            </div>

            <div className="sample-form-grid">
              <div className="form-field">
                <label htmlFor="blockchainSampleId">
                  Blockchain ID *
                </label>

                <input
                  id="blockchainSampleId"
                  name="blockchainSampleId"
                  type="text"
                  inputMode="numeric"
                  maxLength={78}
                  value={formData.blockchainSampleId}
                  onChange={handleInputChange}
                  placeholder="Például: 1001"
                  required
                />

                <span className="form-hint">
                  Tesztazonosító – jelenleg kézzel kell megadni.
                </span>
              </div>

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
                  ? 'Mentés...'
                  : 'Minta regisztrálása'}
              </button>
            </div>
          </form>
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
                  <th>Létrehozás dátuma</th>
                </tr>
              </thead>

              <tbody>
                {samples.map((sample) => (
                  <tr key={sample.id}>
                    <td className="sample-name">
                      {sample.name}
                    </td>
                    <td>{sample.blockchainSampleId}</td>
                    <td>{sample.sampleType}</td>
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

export default SamplesPage
