import { useState } from 'react'
import type { CSSProperties } from 'react'
import { isAddress, ZeroAddress } from 'ethers'

import {
  connectWallet,
  getSampleTrackingContract,
} from '../services/blockchain/contract'

import userProfileService from '../services/userProfileService'

import type { UserProfile } from '../types/userProfile'

type UserRole = 0 | 1 | 2 | 3

interface BlockchainUser {
  address: string
  role: UserRole
}

const ROLE_LABELS: Record<UserRole, string> = {
  0: 'Nincs jogosultság',
  1: 'Admin',
  2: 'Laboráns',
  3: 'Elemző',
}

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  0: 'Nincs hozzáférése a mintakezelési műveletekhez.',
  1: 'Felhasználók és szerepkörök kezelése, lezárt minták archiválása.',
  2: 'Új minták regisztrálása, státuszkezelés és átadás kezdeményezése.',
  3: 'Minták feldolgozása, átvétele és lezárása.',
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 0, label: 'Nincs jogosultság' },
  { value: 1, label: 'Admin' },
  { value: 2, label: 'Laboráns' },
  { value: 3, label: 'Elemző' },
]

const ROLE_BADGE_STYLES: Record<
  UserRole,
  { background: string; color: string; border: string; dot: string }
> = {
  0: {
    background: '#f8fafc',
    color: '#64748b',
    border: '#e2e8f0',
    dot: '#94a3b8',
  },
  1: {
    background: '#faf5ff',
    color: '#6d28d9',
    border: '#e9d5ff',
    dot: '#7c3aed',
  },
  2: {
    background: '#eff6ff',
    color: '#1d4ed8',
    border: '#bfdbfe',
    dot: '#2563eb',
  },
  3: {
    background: '#f0fdf4',
    color: '#15803d',
    border: '#bbf7d0',
    dot: '#16a34a',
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
    padding: compact ? '6px 12px' : '10px 16px',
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

function RoleBadge({ role }: { role: UserRole }) {
  const palette = ROLE_BADGE_STYLES[role]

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
      {ROLE_LABELS[role]}
    </span>
  )
}

function UsersPage() {
  const [users, setUsers] = useState<BlockchainUser[]>([])
  const [profiles, setProfiles] = useState<UserProfile[]>([])

  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [selectedAddress, setSelectedAddress] = useState('')
  const [selectedFullName, setSelectedFullName] = useState('')
  const [newRole, setNewRole] = useState<UserRole>(2)

  const [profileNames, setProfileNames] = useState<Record<string, string>>({})

  const [isLoading, setIsLoading] = useState(false)
  const [processingAddress, setProcessingAddress] = useState<string | null>(
    null,
  )
  const [savingProfileAddress, setSavingProfileAddress] = useState<string | null>(
    null,
  )

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const formatAddress = (address: string) =>
    `${address.slice(0, 6)}...${address.slice(-4)}`

  const getProfile = (address: string) =>
    profiles.find(
      (profile) =>
        profile.walletAddress.toLowerCase() === address.toLowerCase(),
    )

  // Blockchain-felhasználók és adatbázis-profilok betöltése.
  const loadUsers = async () => {
    setIsLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const { signer, address } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      setWalletAddress(address)

      const currentRole = Number(
        await contract.getUserRole(address),
      ) as UserRole

      if (currentRole !== 1) {
        setUsers([])
        setProfiles([])
        throw new Error(
          'A felhasználók kezeléséhez Admin jogosultság szükséges.',
        )
      }

      const events = await contract.queryFilter(
        contract.filters.UserRoleUpdated(),
        0,
        'latest',
      )

      const addresses = new Set<string>()

      for (const event of events) {
        if ('args' in event && event.args) {
          addresses.add(String(event.args[0]).toLowerCase())
        }
      }

      addresses.add(address.toLowerCase())

      const loadedUsers = await Promise.all(
        Array.from(addresses).map(async (userAddress) => {
          const role = Number(
            await contract.getUserRole(userAddress),
          ) as UserRole

          return {
            address: userAddress,
            role,
          }
        }),
      )

      const loadedProfiles = await userProfileService.getAll()

      loadedUsers.sort((a, b) => a.role - b.role)

      setUsers(loadedUsers)
      setProfiles(loadedProfiles)

      setProfileNames(
        Object.fromEntries(
          loadedProfiles.map((profile) => [
            profile.walletAddress.toLowerCase(),
            profile.fullName,
          ]),
        ),
      )

      setSuccess(
        `${loadedUsers.length} blockchain-felhasználó és ${loadedProfiles.length} felhasználói profil betöltve.`,
      )
    } catch (err: unknown) {
      console.error('Felhasználók betöltési hiba:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Nem sikerült betölteni a felhasználókat.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  // Felhasználói név mentése vagy módosítása az adatbázisban.
  const handleSaveProfile = async (
    targetAddress: string,
    fullName: string,
  ): Promise<boolean> => {
    const normalizedName = fullName.trim()

    if (normalizedName.length < 2) {
      setError('A teljes név legalább 2 karakter hosszú legyen.')
      return false
    }

    if (normalizedName.length > 200) {
      setError('A teljes név legfeljebb 200 karakter lehet.')
      return false
    }

    setError(null)
    setSuccess(null)
    setSavingProfileAddress(targetAddress)

    try {
      const existingProfile = getProfile(targetAddress)

      if (existingProfile) {
        await userProfileService.update(targetAddress, {
          fullName: normalizedName,
        })
      } else {
        await userProfileService.create({
          walletAddress: targetAddress,
          fullName: normalizedName,
        })
      }

      const updatedProfiles = await userProfileService.getAll()

      setProfiles(updatedProfiles)

      setProfileNames(
        Object.fromEntries(
          updatedProfiles.map((profile) => [
            profile.walletAddress.toLowerCase(),
            profile.fullName,
          ]),
        ),
      )

      setSuccess(
        `${formatAddress(targetAddress)} felhasználói profilja sikeresen mentve.`,
      )

      return true
    } catch (err: unknown) {
      console.error('Profilmentési hiba:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Nem sikerült menteni a felhasználói profilt.',
      )

      return false
    } finally {
      setSavingProfileAddress(null)
    }
  }

  // Új szerepkör beállítása vagy meglévő módosítása.
  const handleUpdateRole = async (
    targetAddress: string,
    role: UserRole,
  ): Promise<boolean> => {
    setError(null)
    setSuccess(null)

    if (!isAddress(targetAddress)) {
      setError('Érvénytelen Ethereum-tárcacím.')
      return false
    }

    if (targetAddress.toLowerCase() === ZeroAddress.toLowerCase()) {
      setError('A null címhez nem rendelhető szerepkör.')
      return false
    }

    try {
      setProcessingAddress(targetAddress)

      const { signer } = await connectWallet()
      const contract = getSampleTrackingContract(signer)

      const adminRole = Number(
        await contract.getUserRole(await signer.getAddress()),
      )

      if (adminRole !== 1) {
        throw new Error(
          'Csak Admin jogosultságú felhasználó módosíthat szerepkört.',
        )
      }

      const previousRole = Number(
        await contract.getUserRole(targetAddress),
      ) as UserRole

      if (previousRole === role) {
        throw new Error(
          'A felhasználó már rendelkezik ezzel a szerepkörrel.',
        )
      }

      const transaction = await contract.setUserRole(
        targetAddress,
        role,
      )

      const receipt = await transaction.wait()

      if (!receipt || receipt.status !== 1) {
        throw new Error('A szerepkör módosítása sikertelen volt.')
      }

      setSelectedAddress('')

      await loadUsers()

      setSuccess(
        `A(z) ${formatAddress(targetAddress)} tárca szerepköre sikeresen módosult: ${ROLE_LABELS[role]}. Tranzakció hash: ${transaction.hash}`,
      )

      return true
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
            : 'Váratlan hiba történt a szerepkör módosításakor.',
        )
      }

      return false
    } finally {
      setProcessingAddress(null)
    }
  }

  // Új felhasználó hozzáadása névvel és szerepkörrel.
  const handleAddUser = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    const address = selectedAddress.trim()
    const fullName = selectedFullName.trim()

    if (!address || !isAddress(address)) {
      setError('Adj meg egy érvényes Ethereum-tárcacímet.')
      return
    }

    if (address.toLowerCase() === ZeroAddress.toLowerCase()) {
      setError('A null címhez nem rendelhető szerepkör.')
      return
    }

    if (fullName.length < 2) {
      setError('Add meg a felhasználó teljes nevét.')
      return
    }

    if (fullName.length > 200) {
      setError('A teljes név legfeljebb 200 karakter lehet.')
      return
    }

    const existingUser = users.find(
      (user) =>
        user.address.toLowerCase() === address.toLowerCase(),
    )

    if (existingUser && existingUser.role !== 0) {
      setError(
        'Ez a tárcacím már rendelkezik aktív szerepkörrel. A meglévő felhasználót a listában módosíthatod.',
      )
      return
    }

    const roleUpdated = await handleUpdateRole(address, newRole)

    if (!roleUpdated) {
      return
    }

    const profileSaved = await handleSaveProfile(address, fullName)

    if (profileSaved) {
      setSelectedFullName('')
      setSuccess(
        `${fullName} felhasználó sikeresen hozzáadva a rendszerhez.`,
      )
    }
  }

  const adminCount = users.filter(
    (user) => user.role === 1,
  ).length

  const activeUsers = users.filter(
    (user) => user.role !== 0,
  ).length

  const isBusy =
    isLoading || processingAddress !== null || savingProfileAddress !== null

  const trimmedAddress = selectedAddress.trim()
  const isAddressValid =
    trimmedAddress.length > 0 &&
    isAddress(trimmedAddress) &&
    trimmedAddress.toLowerCase() !== ZeroAddress.toLowerCase()

  const hasFormDraft =
    selectedFullName.trim().length > 0 || trimmedAddress.length > 0

  return (
    <section className="page-section">
      <div className="page-heading">
        <span className="eyebrow">JOGOSULTSÁGKEZELÉS</span>
        <h1>Felhasználók</h1>
        <p>
          A rendszer felhasználóinak, adatbázis-profiljainak és
          blockchain-szerepköreinek kezelése.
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
            <h2 style={{ margin: 0 }}>Blockchain-felhasználók</h2>
            <p style={{ margin: '6px 0 0' }}>
              A tárcacímek, felhasználói nevek és aktuális szerepkörök.
            </p>
          </div>

          <button
            type="button"
            className="primary-button"
            style={getButtonStyle('primary', { disabled: isBusy })}
            onClick={() => void loadUsers()}
            disabled={isBusy}
          >
            {isLoading ? 'Betöltés...' : 'Felhasználók frissítése'}
          </button>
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

        {users.length > 0 && (
          <div
            className="samples-header-actions"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '22px',
            }}
          >
            <span className="samples-count">{users.length} tárca</span>
            <span className="samples-count">
              {activeUsers} aktív felhasználó
            </span>
            <span className="samples-count">{adminCount} Admin</span>
            <span className="samples-count">
              {profiles.length} adatbázis-profil
            </span>
          </div>
        )}

        <form
          className="sample-form"
          onSubmit={handleAddUser}
          style={{
            background: '#ffffff',
            border: '1px solid #dbeafe',
            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
            borderRadius: '14px',
            padding: '24px 28px',
            marginBottom: '28px',
          }}
        >
          <div
            className="sample-form-heading"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '12px',
              paddingBottom: '16px',
              marginBottom: '20px',
              borderBottom: '1px solid #f1f5f9',
            }}
          >
            <div>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#2563eb',
                  marginBottom: '4px',
                }}
              >
                Új jogosultság kiosztása
              </span>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
                Új felhasználó hozzáadása
              </h3>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: '0.88rem',
                  color: '#64748b',
                }}
              >
                Add meg a felhasználó nevét és Ethereum-tárcacímét, majd rendelj
                hozzá szerepkört.
              </p>
            </div>

            <RoleBadge role={newRole} />
          </div>

          <div
            className="sample-form-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '18px',
              alignItems: 'start',
            }}
          >
            <div
              className="form-field"
              style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
            >
              <label
                htmlFor="userFullName"
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: '#334155',
                }}
              >
                Teljes név *
              </label>
              <input
                id="userFullName"
                type="text"
                value={selectedFullName}
                onChange={(event) =>
                  setSelectedFullName(event.target.value)
                }
                placeholder="Pl. Kovács Anna"
                maxLength={200}
                required
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  fontSize: '0.9rem',
                  color: '#0f172a',
                }}
              />
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                Megjelenik a minták és átadások listájában.
              </span>
            </div>

            <div
              className="form-field"
              style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <label
                  htmlFor="userAddress"
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: '#334155',
                  }}
                >
                  Tárcacím *
                </label>
                {trimmedAddress.length > 0 && (
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color: isAddressValid ? '#15803d' : '#b91c1c',
                    }}
                  >
                    {isAddressValid ? 'Érvényes 0x cím' : 'Hibás címformátum'}
                  </span>
                )}
              </div>
              <input
                id="userAddress"
                type="text"
                value={selectedAddress}
                onChange={(event) =>
                  setSelectedAddress(event.target.value)
                }
                placeholder="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
                required
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: `1px solid ${
                    trimmedAddress.length === 0
                      ? '#cbd5e1'
                      : isAddressValid
                        ? '#86efac'
                        : '#fca5a5'
                  }`,
                  background: '#f8fafc',
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '0.84rem',
                  color: '#0f172a',
                }}
              />
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                42 karakteres Ethereum / MetaMask tárcacím.
              </span>
            </div>

            <div
              className="form-field"
              style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
            >
              <label
                htmlFor="newRole"
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: '#334155',
                }}
              >
                Szerepkör *
              </label>
              <select
                id="newRole"
                value={newRole}
                onChange={(event) =>
                  setNewRole(Number(event.target.value) as UserRole)
                }
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  fontSize: '0.9rem',
                  fontWeight: 500,
                  color: '#0f172a',
                }}
              >
                <option value={2}>Laboráns</option>
                <option value={3}>Elemző</option>
                <option value={1}>Admin</option>
              </select>
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                {ROLE_DESCRIPTIONS[newRole]}
              </span>
            </div>
          </div>

          <div
            className="sample-form-actions"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              paddingTop: '18px',
              marginTop: '20px',
              borderTop: '1px solid #f1f5f9',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              A mentés előbb a smart contractban állítja be a szerepkört, majd
              elmenti a nevet.
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {hasFormDraft && (
                <button
                  type="button"
                  className="secondary-button"
                  style={getButtonStyle('secondary', {
                    disabled:
                      processingAddress !== null ||
                      savingProfileAddress !== null,
                  })}
                  disabled={
                    processingAddress !== null ||
                    savingProfileAddress !== null
                  }
                  onClick={() => {
                    setSelectedFullName('')
                    setSelectedAddress('')
                    setNewRole(2)
                    setError(null)
                  }}
                >
                  Mezők törlése
                </button>
              )}

              <button
                type="submit"
                className="primary-button"
                style={getButtonStyle('primary', {
                  disabled:
                    processingAddress !== null ||
                    savingProfileAddress !== null,
                })}
                disabled={
                  processingAddress !== null ||
                  savingProfileAddress !== null
                }
              >
                {processingAddress || savingProfileAddress
                  ? 'Mentés folyamatban...'
                  : '+ Felhasználó hozzáadása'}
              </button>
            </div>
          </div>
        </form>

        <div
          className="sample-form-heading"
          style={{ marginTop: '8px', marginBottom: '14px' }}
        >
          <h3 style={{ margin: 0 }}>Regisztrált felhasználók</h3>
          <p style={{ margin: '6px 0 0' }}>
            A blockchainen regisztrált tárcacímek és az adatbázisban tárolt
            felhasználói profilok.
          </p>
        </div>

        {users.length === 0 && !isLoading && (
          <div
            className="samples-message"
            style={{
              padding: '14px 18px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              marginBottom: '20px',
            }}
          >
            A felhasználók betöltéséhez kattints a frissítés gombra.
          </div>
        )}

        {users.length > 0 && (
          <div
            className="samples-table-wrapper"
            style={{ marginBottom: '22px' }}
          >
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Teljes név</th>
                  <th>Tárcacím</th>
                  <th>Szerepkör</th>
                  <th>Művelet</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => {
                  const profile = getProfile(user.address)
                  const addressKey = user.address.toLowerCase()
                  const isSelfAdmin =
                    user.address.toLowerCase() ===
                    walletAddress?.toLowerCase()
                  const hasNameText = Boolean(profileNames[addressKey]?.trim())

                  return (
                    <tr key={user.address}>
                      <td>
                        <input
                          type="text"
                          value={profileNames[addressKey] ?? ''}
                          onChange={(event) =>
                            setProfileNames((previous) => ({
                              ...previous,
                              [addressKey]: event.target.value,
                            }))
                          }
                          placeholder="Nincs megadva"
                          maxLength={200}
                          aria-label={`Felhasználó neve: ${formatAddress(user.address)}`}
                          style={{
                            width: '100%',
                            minWidth: '170px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                          }}
                        />
                      </td>

                      <td title={user.address}>
                        <code
                          style={{
                            fontFamily:
                              'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: '0.82rem',
                            background: '#f1f5f9',
                            padding: '3px 8px',
                            borderRadius: '6px',
                          }}
                        >
                          {formatAddress(user.address)}
                        </code>
                      </td>

                      <td>
                        <RoleBadge role={user.role} />
                      </td>

                      <td>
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
                            style={getButtonStyle('secondary', {
                              compact: true,
                              disabled:
                                savingProfileAddress !== null ||
                                processingAddress !== null ||
                                !hasNameText,
                            })}
                            disabled={
                              savingProfileAddress !== null ||
                              processingAddress !== null ||
                              !hasNameText
                            }
                            onClick={() =>
                              void handleSaveProfile(
                                user.address,
                                profileNames[addressKey] ?? '',
                              )
                            }
                          >
                            {savingProfileAddress === user.address
                              ? 'Mentés...'
                              : profile
                                ? 'Név módosítása'
                                : 'Név mentése'}
                          </button>

                          <select
                            value={user.role}
                            disabled={
                              processingAddress !== null ||
                              savingProfileAddress !== null ||
                              isSelfAdmin
                            }
                            onChange={(event) =>
                              void handleUpdateRole(
                                user.address,
                                Number(event.target.value) as UserRole,
                              )
                            }
                            aria-label={`Szerepkör módosítása: ${formatAddress(user.address)}`}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              background: isSelfAdmin ? '#f8fafc' : '#ffffff',
                              fontSize: '0.8125rem',
                            }}
                          >
                            {ROLE_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>

                          {isSelfAdmin && (
                            <span
                              style={{
                                fontSize: '0.8rem',
                                color: '#64748b',
                                paddingLeft: '4px',
                              }}
                            >
                              Saját Admin-fiók
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div
          className="samples-message"
          style={{
            padding: '14px 18px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            fontSize: '0.85rem',
            color: '#475569',
          }}
        >
          A szerepkörök módosítása blockchain-tranzakcióval történik. A
          felhasználói nevek a PostgreSQL-adatbázisban tárolódnak. A végső
          jogosultsági és Admin-védelmi ellenőrzést a smart contract és a
          backend végzi.
        </div>
      </div>
    </section>
  )
}

export default UsersPage