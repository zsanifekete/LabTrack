
import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  type Signer,
  type Eip1193Provider,
} from "ethers";

import SampleTrackingAbi from "../../contracts/SampleTracking.json";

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
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("A MetaMask nincs telepítve vagy nem érhető el.");
  }

  const provider = new BrowserProvider(window.ethereum);

  await provider.send("eth_requestAccounts", []);

  const network = await provider.getNetwork();

  if (network.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(
      "Nem megfelelő hálózat. Válts át a Hardhat Local hálózatra (Chain ID: 31337)."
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
export function getSampleTrackingContract(signer: Signer) {
  if (!CONTRACT_ADDRESS) {
    throw new Error("A smart contract címe nincs beállítva.");
  }

  return new Contract(
    CONTRACT_ADDRESS,
    SampleTrackingAbi,
    signer
  );
}

// Read-only kapcsolat a smart contracthoz (tranzakciók nélkül)
export function getReadOnlySampleTrackingContract() {
  if (!CONTRACT_ADDRESS) {
    throw new Error("A smart contract címe nincs beállítva.");
  }

  const provider = new JsonRpcProvider(RPC_URL);

  return new Contract(
    CONTRACT_ADDRESS,
    SampleTrackingAbi,
    provider
  );
}
