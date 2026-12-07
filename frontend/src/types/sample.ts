export interface Sample {
  id: string
  blockchainSampleId: string
  blockchainDeploymentId: string | null
  blockchainChainId: string | null
  blockchainContractAddress: string | null
  name: string
  description: string | null
  sampleType: string
  createdAtUtc: string
}

export interface CreateSampleRequest {
  blockchainSampleId: string
  blockchainDeploymentId: string
  blockchainChainId: string
  blockchainContractAddress: string
  name: string
  description?: string | null
  sampleType: string
}

export interface UpdateSampleRequest {
  name: string
  description?: string | null
  sampleType: string
}