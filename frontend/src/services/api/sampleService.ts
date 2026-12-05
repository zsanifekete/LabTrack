import apiClient from './axios'
import type {
  Sample,
  CreateSampleRequest,
  UpdateSampleRequest,
} from '../../types/sample'

const sampleService = {
  async getAll(): Promise<Sample[]> {
    const response = await apiClient.get<Sample[]>('/api/Samples')
    return response.data
  },

  async getById(id: string): Promise<Sample> {
    const response = await apiClient.get<Sample>(`/api/Samples/${id}`)
    return response.data
  },

  async create(data: CreateSampleRequest): Promise<Sample> {
    const response = await apiClient.post<Sample>('/api/Samples', data)
    return response.data
  },

  async update(id: string, data: UpdateSampleRequest): Promise<void> {
    await apiClient.put(`/api/Samples/${id}`, data)
  },
}

export default sampleService