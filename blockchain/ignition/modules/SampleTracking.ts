
import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const SampleTrackingModule = buildModule(
  "SampleTrackingModule",
  (m) => {
    const sampleTracking = m.contract("SampleTracking");

    return { sampleTracking };
  }
);

export default SampleTrackingModule;
