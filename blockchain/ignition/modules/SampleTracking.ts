
import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const SampleTrackingModule = buildModule(
  "SampleTrackingModule",
  (m) => {
    const deploymentId = m.getParameter("deploymentId");
    const sampleTracking = m.contract("SampleTracking", [deploymentId]);

    return { sampleTracking };
  }
);

export default SampleTrackingModule;
