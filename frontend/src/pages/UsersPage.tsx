
import { useState } from 'react'
import { isAddress, ZeroAddress } from 'ethers'

import {
  connectWallet,
  getSampleTrackingContract,
} from '../services/blockchain/contract'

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

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 0, label: 'Nincs jogosultság' },
  { value: 1, label: 'Admin' },
  { value: 2, label: 'Laboráns' },
  { value: 3, label: 'Elemző' },
]

function UsersPage() {
  const [users, setUsers] = useState<BlockchainUser[]>([])
  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [selectedAddress, setSelectedAddress] = useState('')
  const [newRole, setNewRole] = useState<UserRole>(2)

  const [isLoading, setIsLoading] = useState(false)
  const [processingAddress, setProcessingAddress] = useState<string | null>(
    null,
  )

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const formatAddress = (address: string) =>
    `${address.slice(0, 6)}...${address.slice(-4)}`

  // Felhasználók és aktuális szerepkörök betöltése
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
        throw new Error(
          'A felhasználók kezeléséhez Admin jogosultság szükséges.',
        )
      }

      // Szerepkörváltozási események lekérdezése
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

      // A csatlakoztatott Admin is szerepeljen a listában
      addresses.add(address.toLowerCase())

      // Aktuális szerepkörök lekérdezése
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

      loadedUsers.sort((a, b) => a.role - b.role)

      setUsers(loadedUsers)
      setSuccess(
        `${loadedUsers.length} blockchain-felhasználó betöltve.`,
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

  // Új szerepkör beállítása vagy meglévő módosítása
  const handleUpdateRole = async (
    targetAddress: string,
    role: UserRole,
  ) => {
    setError(null)
    setSuccess(null)

    if (!isAddress(targetAddress)) {
      setError('Érvénytelen Ethereum-tárcacím.')
      return
    }

    if (targetAddress.toLowerCase() === ZeroAddress.toLowerCase()) {
      setError('A null címhez nem rendelhető szerepkör.')
      return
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
        throw new Error(
          'A szerepkör módosítása sikertelen volt.',
        )
      }

      setSuccess(
        `A(z) ${formatAddress(targetAddress)} tárca szerepköre sikeresen módosult: ${ROLE_LABELS[role]}. Tranzakció hash: ${transaction.hash}`,
      )

      setSelectedAddress('')

      await loadUsers()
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
    } finally {
      setProcessingAddress(null)
    }
  }

  // Új felhasználó hozzáadása
  const handleAddUser = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    const address = selectedAddress.trim()

    if (!address || !isAddress(address)) {
      setError('Adj meg egy érvényes Ethereum-tárcacímet.')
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

    await handleUpdateRole(address, newRole)
  }

  const adminCount = users.filter(
    (user) => user.role === 1,
  ).length

  const activeUsers = users.filter(
    (user) => user.role !== 0,
  ).length

  return (
    <section className="page-section">
      <div className="page-heading">
        <span className="eyebrow">JOGOSULTSÁGKEZELÉS</span>
        <h1>Felhasználók</h1>
        <p>
          A rendszer felhasználóinak és blockchain-szerepköreinek
          kezelése.
        </p>
      </div>

      <div className="samples-panel">
        <div className="samples-panel-header">
          <div>
            <h2>Blockchain-felhasználók</h2>
            <p>
              A tárcacímek és a hozzájuk rendelt aktuális szerepkörök.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => void loadUsers()}
            disabled={isLoading || processingAddress !== null}
          >
            {isLoading ? 'Betöltés...' : 'Felhasználók frissítése'}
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

        {users.length > 0 && (
          <div className="samples-header-actions">
            <span className="samples-count">
              {users.length} tárca
            </span>
            <span className="samples-count">
              {activeUsers} aktív felhasználó
            </span>
            <span className="samples-count">
              {adminCount} Admin
            </span>
          </div>
        )}

        <form
          className="sample-form"
          onSubmit={handleAddUser}
        >
          <div className="sample-form-heading">
            <h3>Új felhasználó hozzáadása</h3>
            <p>
              Adj meg egy Ethereum-tárcacímet, majd rendelj hozzá
              szerepkört.
            </p>
          </div>

          <div className="sample-form-grid">
            <div className="form-field">
              <label htmlFor="userAddress">Tárcacím *</label>
              <input
                id="userAddress"
                type="text"
                value={selectedAddress}
                onChange={(event) =>
                  setSelectedAddress(event.target.value)
                }
                placeholder="0x..."
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="newRole">Szerepkör *</label>
              <select
                id="newRole"
                value={newRole}
                onChange={(event) =>
                  setNewRole(Number(event.target.value) as UserRole)
                }
              >
                <option value={2}>Laboráns</option>
                <option value={3}>Elemző</option>
                <option value={1}>Admin</option>
              </select>
            </div>
          </div>

          <div className="sample-form-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={processingAddress !== null}
            >
              {processingAddress
                ? 'Tranzakció folyamatban...'
                : 'Szerepkör hozzárendelése'}
            </button>
          </div>
        </form>

        <div className="sample-form-heading">
          <h3>Regisztrált tárcacímek</h3>
          <p>
            A korábbi szerepkörváltozási eseményekből összegyűjtött
            tárcacímek aktuális jogosultságai.
          </p>
        </div>

        {users.length === 0 && !isLoading && (
          <div className="samples-message">
            A felhasználók betöltéséhez kattints a frissítés gombra.
          </div>
        )}

        {users.length > 0 && (
          <div className="samples-table-wrapper">
            <table className="samples-table">
              <thead>
                <tr>
                  <th>Tárcacím</th>
                  <th>Szerepkör</th>
                  <th>Művelet</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => (
                  <tr key={user.address}>
                    <td title={user.address}>
                      {formatAddress(user.address)}
                    </td>

                    <td>{ROLE_LABELS[user.role]}</td>

                    <td>
                      <select
                        value={user.role}
                        disabled={
                          processingAddress !== null ||
                          user.address.toLowerCase() ===
                            walletAddress?.toLowerCase()
                        }
                        onChange={(event) =>
                          void handleUpdateRole(
                            user.address,
                            Number(event.target.value) as UserRole,
                          )
                        }
                        aria-label={`Szerepkör módosítása: ${formatAddress(user.address)}`}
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

                      {user.address.toLowerCase() ===
                        walletAddress?.toLowerCase() && (
                        <span className="samples-message">
                          Saját Admin-fiók
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="samples-message">
          A szerepkörök módosítása blockchain-tranzakcióval történik.
          A végső jogosultsági és Admin-védelmi ellenőrzést a smart
          contract végzi.
        </div>
      </div>
    </section>
  )
}

export default UsersPage
