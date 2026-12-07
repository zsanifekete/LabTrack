
import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  type Signer,
  type Eip1193Provider,
} from "ethers";

import SampleTrackingAbi from "../../contracts/SampleTracking.json";
import type { Sample } from "../../types/sample";

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const EXPECTED_CHAIN_ID = BigInt(import.meta.env.VITE_CHAIN_ID);

const RPC_URL =
  import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

// MetaMask tárca csatlakoztatása tranzakciókhoz
export async function connectWallet(expectedChainId = EXPECTED_CHAIN_ID) {
  if (!window.ethereum) {
    throw new Error("A MetaMask nincs telepítve vagy nem érhető el.");
  }

  const provider = new BrowserProvider(window.ethereum);

  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();

  if (network.chainId !== expectedChainId) {
    throw new Error(
      `Nem megfelelő hálózat. Válts át a ${expectedChainId.toString()} Chain ID-jú hálózatra.`
    );
  }

  const signer = await provider.getSigner();
  const address = await signer.getAddress();

  return {
    provider,
    signer,
    address,
  };
}

// Smart contract elérése aláíróval (tranzakciókhoz)
export function getSampleTrackingContract(
  signer: Signer,
  contractAddress = CONTRACT_ADDRESS,
) {
  if (!contractAddress) {
    throw new Error("A smart contract címe nincs beállítva.");
  }

  return new Contract(
    contractAddress,
    SampleTrackingAbi,
    signer
  );
}

// Read-only kapcsolat a smart contracthoz (tranzakciók nélkül)
export function getReadOnlySampleTrackingContract(
  contractAddress = CONTRACT_ADDRESS,
) {
  if (!contractAddress) {
    throw new Error("A smart contract címe nincs beállítva.");
  }

  const provider = new JsonRpcProvider(RPC_URL);

  return new Contract(
    contractAddress,
    SampleTrackingAbi,
    provider
  );
}

export function getSampleDeployment(
  sample: Pick<
    Sample,
    | "blockchainDeploymentId"
    | "blockchainChainId"
    | "blockchainContractAddress"
  >,
) {
  if (
    !sample.blockchainDeploymentId ||
    !sample.blockchainChainId ||
    !sample.blockchainContractAddress
  ) {
    throw new Error(
      "A minta korábbi telepítésből származik, a blockchain-hálózat vagy szerződéscím nincs rögzítve.",
    );
  }

  return {
    deploymentId: sample.blockchainDeploymentId,
    chainId: BigInt(sample.blockchainChainId),
    contractAddress: sample.blockchainContractAddress,
  };
}

export async function getSampleTrackingContractForSample(
  signer: Signer,
  sample: Sample,
) {
  const deployment = getSampleDeployment(sample);
  const contract = getSampleTrackingContract(
    signer,
    deployment.contractAddress,
  );
  await verifyDeploymentIdentity(contract, deployment.deploymentId);
  return contract;
}

export async function getReadOnlySampleTrackingContractForSample(
  sample: Sample,
) {
  const deployment = getSampleDeployment(sample);
  const contract = getReadOnlySampleTrackingContract(
    deployment.contractAddress,
  );
  await verifyDeploymentIdentity(contract, deployment.deploymentId);
  return contract;
}

export function getConfiguredChainId() {
  return EXPECTED_CHAIN_ID;
}

async function verifyDeploymentIdentity(
  contract: Contract,
  expectedDeploymentId: string,
) {
  const actualDeploymentId = await contract.deploymentId();

  if (
    actualDeploymentId.toLowerCase() !==
    expectedDeploymentId.toLowerCase()
  ) {
    throw new Error(
      "A minta egy másik szerződéstelepítéshez tartozik, ezért a láncbeli adata nem érhető el.",
    );
  }
}
