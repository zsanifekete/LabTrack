export interface Sample {
  id: string
  blockchainSampleId: string
  name: string
  description: string | null
  sampleType: string
  createdAtUtc: string
}

export interface CreateSampleRequest {
  blockchainSampleId: string
  name: string
  description?: string | null
  sampleType: string
}

export interface UpdateSampleRequest {
  name: string
  description?: string | null
  sampleType: string
}