
import axios from 'axios'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
})

// JWT automatikus hozzáadása a kimenő API-kérésekhez.
apiClient.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('labtrack_access_token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error),
)

// Lejárt vagy érvénytelen JWT kezelése.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      sessionStorage.removeItem('labtrack_access_token')

      // Csak akkor irányítunk át, ha még nem a bejelentkezési oldalon vagyunk.
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }

    return Promise.reject(error)
  },
)

export default apiClient
