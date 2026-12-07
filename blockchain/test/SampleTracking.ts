
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();
const TEST_DEPLOYMENT_ID = ethers.id("sampletracking-test-deployment");

// =====================================================
// Role Management Tests
// =====================================================

describe("SampleTracking - Role Management", function () {

  async function deploySampleTracking() {
    return await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);
  }

  it("Should assign Admin role to the deployer", async function () {
    const [admin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    expect(await contract.getUserRole(admin.address)).to.equal(1n);
    expect(await contract.adminCount()).to.equal(1n);
    expect(await contract.admin()).to.equal(admin.address);
    expect(await contract.deploymentId()).to.equal(TEST_DEPLOYMENT_ID);
  });

  it("Should reject a zero deployment ID", async function () {
    const SampleTracking = await ethers.getContractFactory("SampleTracking");

    await expect(
      SampleTracking.deploy(ethers.ZeroHash)
    ).to.be.revertedWithCustomError(SampleTracking, "InvalidDeploymentId");
  });

  it("Should allow Admin to assign Laborant role", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);

    expect(await contract.getUserRole(laborant.address)).to.equal(2n);
  });

  it("Should allow Admin to assign Analyst role", async function () {
    const [, analyst] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(analyst.address, 3);

    expect(await contract.getUserRole(analyst.address)).to.equal(3n);
  });

  it("Should emit UserRoleUpdated event", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await expect(contract.setUserRole(laborant.address, 2))
      .to.emit(contract, "UserRoleUpdated")
      .withArgs(laborant.address, 0n, 2n);
  });

  it("Should reject role assignment by non-Admin", async function () {
    const [, laborant, analyst] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);

    await expect(
      contract.connect(laborant).setUserRole(analyst.address, 3)
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject zero address", async function () {
    const contract = await deploySampleTracking();

    await expect(
      contract.setUserRole(ethers.ZeroAddress, 2)
    ).to.be.revertedWithCustomError(contract, "InvalidAddress");
  });

  it("Should not allow removing the last Admin", async function () {
    const [admin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await expect(
      contract.setUserRole(admin.address, 0)
    ).to.be.revertedWithCustomError(contract, "LastAdmin");
  });

  it("Should allow assigning a second Admin", async function () {
    const [, secondAdmin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(secondAdmin.address, 1);

    expect(await contract.adminCount()).to.equal(2n);
    expect(await contract.getUserRole(secondAdmin.address)).to.equal(1n);
  });

  it("Should allow demoting an Admin when another Admin exists", async function () {
    const [admin, secondAdmin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(secondAdmin.address, 1);
    await contract.setUserRole(admin.address, 0);

    expect(await contract.adminCount()).to.equal(1n);
    expect(await contract.getUserRole(admin.address)).to.equal(0n);
    expect(await contract.getUserRole(secondAdmin.address)).to.equal(1n);
  });

});

// =====================================================
// Sample Registration Tests
// =====================================================

describe("SampleTracking - Sample Registration", function () {

  async function deploySampleTracking() {
    return await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);
  }

  it("Should allow Laborant to register a sample", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);

    const tx = await contract.connect(laborant).registerSample();
    const receipt = await tx.wait();

    const event = receipt?.logs
      .map((log) => {
        try {
          return contract.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((parsed) => parsed?.name === "SampleRegistered");

    expect(event).to.not.equal(undefined);
    expect(event!.args.sampleId).to.equal(1n);
    expect(event!.args.creator).to.equal(laborant.address);
    expect(event!.args.responsible).to.equal(laborant.address);
  });

  it("Should assign unique sample IDs", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).registerSample();

    const firstSample = await contract.getSample(1);
    const secondSample = await contract.getSample(2);

    expect(firstSample.id).to.equal(1n);
    expect(secondSample.id).to.equal(2n);
  });

  it("Should initialize sample with Registered status", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();

    const sample = await contract.getSample(1);

    expect(sample.status).to.equal(0n);
    expect(sample.exists).to.equal(true);
  });

  it("Should assign creator and responsible correctly", async function () {
    const [, laborant] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();

    const sample = await contract.getSample(1);

    expect(sample.creator).to.equal(laborant.address);
    expect(sample.currentResponsible).to.equal(laborant.address);
  });

  it("Should reject registration by Analyst", async function () {
    const [, analyst] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await contract.setUserRole(analyst.address, 3);

    await expect(
      contract.connect(analyst).registerSample()
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject registration by Admin", async function () {
    const [admin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await expect(
      contract.connect(admin).registerSample()
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject registration by an unassigned user", async function () {
    const [, user] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    await expect(
      contract.connect(user).registerSample()
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject querying a non-existing sample", async function () {
    const contract = await deploySampleTracking();

    await expect(
      contract.getSample(999)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

});


describe("SampleTracking - Sample Status Management", function () {
  async function deployWithSample() {
    const [admin, laborant] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();

    return { contract, laborant };
  }

  it("Should allow Registered → Processing", async function () {
    const { contract, laborant } = await deployWithSample();

    await contract.connect(laborant).changeStatus(1, 1);

    const sample = await contract.getSample(1);
    expect(sample.status).to.equal(1n);
  });

  it("Should allow Processing → Stored", async function () {
    const { contract, laborant } = await deployWithSample();

    await contract.connect(laborant).changeStatus(1, 1);
    await contract.connect(laborant).changeStatus(1, 2);

    const sample = await contract.getSample(1);
    expect(sample.status).to.equal(2n);
  });

  it("Should reject status change by another user", async function () {
    const { contract } = await deployWithSample();
    const [, , otherUser] = await ethers.getSigners();

    await expect(
      contract.connect(otherUser).changeStatus(1, 1)
    ).to.be.revertedWithCustomError(contract, "NotSampleResponsible");
  });

  it("Should reject invalid status transition", async function () {
    const { contract, laborant } = await deployWithSample();

    await expect(
      contract.connect(laborant).changeStatus(1, 2)
    ).to.be.revertedWithCustomError(contract, "InvalidStatusTransition");
  });

  it("Should emit SampleStatusChanged event", async function () {
    const { contract, laborant } = await deployWithSample();

    await expect(
      contract.connect(laborant).changeStatus(1, 1)
    )
      .to.emit(contract, "SampleStatusChanged")
      .withArgs(
        1n,
        0n,
        1n,
        laborant.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );
  });
});


describe("SampleTracking - Transfer Initiation", function () {
  async function deployWithSample() {
    const [admin, laborant, analyst, otherUser] =
      await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();

    return { contract, admin, laborant, analyst, otherUser };
  }

  it("Should allow responsible Laborant to initiate transfer", async function () {
    const { contract, laborant, analyst } = await deployWithSample();

    await expect(
      contract.connect(laborant).initiateTransfer(1, analyst.address)
    )
      .to.emit(contract, "TransferInitiated")
      .withArgs(
        1n,
        laborant.address,
        analyst.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );
  });

  it("Should reject transfer by non-responsible user", async function () {
    const { contract, analyst, otherUser } = await deployWithSample();

    await expect(
      contract.connect(analyst).initiateTransfer(1, otherUser.address)
    ).to.be.revertedWithCustomError(contract, "NotSampleResponsible");
  });

  it("Should reject transfer to zero address", async function () {
    const { contract, laborant } = await deployWithSample();

    await expect(
      contract.connect(laborant).initiateTransfer(1, ethers.ZeroAddress)
    ).to.be.revertedWithCustomError(contract, "InvalidAddress");
  });

  it("Should reject transfer to self", async function () {
    const { contract, laborant } = await deployWithSample();

    await expect(
      contract.connect(laborant).initiateTransfer(1, laborant.address)
    ).to.be.revertedWithCustomError(contract, "InvalidTransferRecipient");
  });

  it("Should reject transfer to user without valid role", async function () {
    const { contract, laborant, otherUser } = await deployWithSample();

    await expect(
      contract.connect(laborant).initiateTransfer(1, otherUser.address)
    ).to.be.revertedWithCustomError(contract, "InvalidTransferRecipient");
  });

  it("Should reject a second pending transfer", async function () {
    const { contract, laborant, analyst, otherUser } = await deployWithSample();

    await contract.connect(laborant).initiateTransfer(1, analyst.address);

    await expect(
      contract.connect(laborant).initiateTransfer(1, otherUser.address)
    ).to.be.revertedWithCustomError(contract, "PendingTransferExists");
  });

  it("Should reject transfer for non-existing sample", async function () {
    const { contract, laborant, analyst } = await deployWithSample();

    await expect(
      contract.connect(laborant).initiateTransfer(999, analyst.address)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

  it("Should keep current responsible unchanged after initiation", async function () {
    const { contract, laborant, analyst } = await deployWithSample();

    await contract.connect(laborant).initiateTransfer(1, analyst.address);

    const sample = await contract.getSample(1);

    expect(sample.currentResponsible).to.equal(laborant.address);
  });
});


describe("SampleTracking - Transfer Acceptance", function () {
  async function deployWithPendingTransfer() {
    const [, laborant, analyst, otherUser] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).initiateTransfer(1, analyst.address);

    return { contract, laborant, analyst, otherUser };
  }

  it("Should allow the recipient to accept transfer", async function () {
    const { contract, laborant, analyst } =
      await deployWithPendingTransfer();

    await expect(
      contract.connect(analyst).acceptTransfer(1)
    )
      .to.emit(contract, "TransferAccepted")
      .withArgs(
        1n,
        laborant.address,
        analyst.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );

    const sample = await contract.getSample(1);
    expect(sample.currentResponsible).to.equal(analyst.address);
  });

  it("Should reject acceptance by a different user", async function () {
    const { contract, otherUser } = await deployWithPendingTransfer();

    await expect(
      contract.connect(otherUser).acceptTransfer(1)
    ).to.be.revertedWithCustomError(contract, "NotTransferRecipient");
  });

  it("Should reject acceptance without pending transfer", async function () {
    const [, , analyst] = await ethers.getSigners();
    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await expect(
      contract.connect(analyst).acceptTransfer(1)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

  it("Should reject acceptance when no transfer is pending", async function () {
    const [, laborant, analyst] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);
    await contract.connect(laborant).registerSample();

    await expect(
      contract.connect(analyst).acceptTransfer(1)
    ).to.be.revertedWithCustomError(contract, "NoPendingTransfer");
  });

  it("Should remove pending transfer after acceptance", async function () {
    const { contract, analyst } = await deployWithPendingTransfer();

    await contract.connect(analyst).acceptTransfer(1);

    await expect(
      contract.connect(analyst).acceptTransfer(1)
    ).to.be.revertedWithCustomError(contract, "NoPendingTransfer");
  });

  it("Should update the updatedAt timestamp", async function () {
    const { contract, analyst } = await deployWithPendingTransfer();

    await contract.connect(analyst).acceptTransfer(1);

    const sample = await contract.getSample(1);
    const latestBlock = await ethers.provider.getBlock("latest");

    expect(sample.updatedAt).to.equal(latestBlock!.timestamp);
  });
});


describe("SampleTracking - Transfer Rejection", function () {
  async function deployWithPendingTransfer() {
    const [, laborant, analyst, otherUser] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).initiateTransfer(1, analyst.address);

    return { contract, laborant, analyst, otherUser };
  }

  it("Should allow the recipient to reject transfer", async function () {
    const { contract, laborant, analyst } =
      await deployWithPendingTransfer();

    await expect(
      contract.connect(analyst).rejectTransfer(1)
    )
      .to.emit(contract, "TransferRejected")
      .withArgs(
        1n,
        laborant.address,
        analyst.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );
  });

  it("Should keep the original responsible after rejection", async function () {
    const { contract, laborant, analyst } =
      await deployWithPendingTransfer();

    await contract.connect(analyst).rejectTransfer(1);

    const sample = await contract.getSample(1);

    expect(sample.currentResponsible).to.equal(laborant.address);
  });

  it("Should reject rejection by a different user", async function () {
    const { contract, otherUser } = await deployWithPendingTransfer();

    await expect(
      contract.connect(otherUser).rejectTransfer(1)
    ).to.be.revertedWithCustomError(contract, "NotTransferRecipient");
  });

  it("Should reject rejection when no transfer is pending", async function () {
    const [, laborant] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();

    await expect(
      contract.connect(laborant).rejectTransfer(1)
    ).to.be.revertedWithCustomError(contract, "NoPendingTransfer");
  });

  it("Should reject rejection for non-existing sample", async function () {
    const [, , analyst] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await expect(
      contract.connect(analyst).rejectTransfer(999)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

  it("Should allow a new transfer after rejection", async function () {
    const { contract, laborant, analyst, otherUser } =
      await deployWithPendingTransfer();

    await contract.setUserRole(otherUser.address, 3);

    await contract.connect(analyst).rejectTransfer(1);

    await contract.connect(laborant).initiateTransfer(1, otherUser.address);

    await expect(
      contract.connect(otherUser).acceptTransfer(1)
    ).to.emit(contract, "TransferAccepted");
  });
});


describe("SampleTracking - Sample Closure", function () {
  async function deployWithStoredSample() {
    const [, laborant, analyst, otherUser] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).changeStatus(1, 1);
    await contract.connect(laborant).changeStatus(1, 2);

    await contract.connect(laborant).initiateTransfer(1, analyst.address);
    await contract.connect(analyst).acceptTransfer(1);

    return { contract, laborant, analyst, otherUser };
  }

  it("Should allow the responsible Analyst to close a sample", async function () {
    const { contract, analyst } = await deployWithStoredSample();

    await expect(contract.connect(analyst).closeSample(1))
      .to.emit(contract, "SampleClosed");

    const sample = await contract.getSample(1);

    expect(sample.status).to.equal(3n);
    expect(sample.currentResponsible).to.equal(analyst.address);
  });

  it("Should emit SampleStatusChanged event", async function () {
    const { contract, analyst } = await deployWithStoredSample();

    await expect(contract.connect(analyst).closeSample(1))
      .to.emit(contract, "SampleStatusChanged")
      .withArgs(
        1n,
        2n,
        3n,
        analyst.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );
  });

  it("Should reject closure by a Laborant", async function () {
    const [, laborant] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).changeStatus(1, 1);
    await contract.connect(laborant).changeStatus(1, 2);

    await expect(
      contract.connect(laborant).closeSample(1)
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject closure by a non-responsible Analyst", async function () {
    const { contract, otherUser } = await deployWithStoredSample();

    await contract.setUserRole(otherUser.address, 3);

    await expect(
      contract.connect(otherUser).closeSample(1)
    ).to.be.revertedWithCustomError(contract, "NotSampleResponsible");
  });

  it("Should reject closure before Stored status", async function () {
    const [, laborant, analyst] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).initiateTransfer(1, analyst.address);
    await contract.connect(analyst).acceptTransfer(1);

    await expect(
      contract.connect(analyst).closeSample(1)
    ).to.be.revertedWithCustomError(contract, "InvalidStatusTransition");
  });

  it("Should reject closure for non-existing sample", async function () {
    const [, , analyst] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await expect(
      contract.connect(analyst).closeSample(999)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

  it("Should reject closing an already closed sample", async function () {
    const { contract, analyst } = await deployWithStoredSample();

    await contract.connect(analyst).closeSample(1);

    await expect(
      contract.connect(analyst).closeSample(1)
    ).to.be.revertedWithCustomError(contract, "SampleAlreadyClosed");
  });

  it("Should reject closure while a transfer is pending", async function () {
    const { contract, laborant, analyst } = await deployWithStoredSample();

    const [, , , otherUser] = await ethers.getSigners();

    await contract.setUserRole(otherUser.address, 2);

    await contract.connect(analyst).initiateTransfer(1, otherUser.address);

    await expect(
      contract.connect(analyst).closeSample(1)
    ).to.be.revertedWithCustomError(contract, "PendingTransferExists");
  });

  it("Should update the updatedAt timestamp", async function () {
    const { contract, analyst } = await deployWithStoredSample();

    await contract.connect(analyst).closeSample(1);

    const sample = await contract.getSample(1);
    const latestBlock = await ethers.provider.getBlock("latest");

    expect(sample.updatedAt).to.equal(latestBlock!.timestamp);
  });
});


describe("SampleTracking - Sample Archival", function () {
  async function deployWithClosedSample() {
    const [admin, laborant, analyst, otherUser] =
      await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.setUserRole(analyst.address, 3);

    await contract.connect(laborant).registerSample();
    await contract.connect(laborant).changeStatus(1, 1);
    await contract.connect(laborant).changeStatus(1, 2);

    await contract.connect(laborant).initiateTransfer(1, analyst.address);
    await contract.connect(analyst).acceptTransfer(1);
    await contract.connect(analyst).closeSample(1);

    return { contract, admin, laborant, analyst, otherUser };
  }

  it("Should allow Admin to archive a closed sample", async function () {
    const { contract, admin } = await deployWithClosedSample();

    await expect(contract.connect(admin).archiveSample(1))
      .to.emit(contract, "SampleArchived");

    const sample = await contract.getSample(1);

    expect(sample.status).to.equal(4n);
  });

  it("Should emit SampleStatusChanged event", async function () {
    const { contract, admin } = await deployWithClosedSample();

    await expect(contract.connect(admin).archiveSample(1))
      .to.emit(contract, "SampleStatusChanged")
      .withArgs(
        1n,
        3n,
        4n,
        admin.address,
        (await ethers.provider.getBlock("latest"))!.timestamp + 1
      );
  });

  it("Should reject archival by a non-Admin user", async function () {
    const { contract, analyst } = await deployWithClosedSample();

    await expect(
      contract.connect(analyst).archiveSample(1)
    ).to.be.revertedWithCustomError(contract, "Unauthorized");
  });

  it("Should reject archival of a non-closed sample", async function () {
    const [, laborant] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await contract.setUserRole(laborant.address, 2);
    await contract.connect(laborant).registerSample();

    await expect(
      contract.archiveSample(1)
    ).to.be.revertedWithCustomError(contract, "InvalidStatusTransition");
  });

  it("Should reject archival of a non-existing sample", async function () {
    const [admin] = await ethers.getSigners();

    const contract = await ethers.deployContract("SampleTracking", [TEST_DEPLOYMENT_ID]);

    await expect(
      contract.connect(admin).archiveSample(999)
    ).to.be.revertedWithCustomError(contract, "SampleNotFound");
  });

  it("Should reject archival of an already archived sample", async function () {
    const { contract, admin } = await deployWithClosedSample();

    await contract.connect(admin).archiveSample(1);

    await expect(
      contract.connect(admin).archiveSample(1)
    ).to.be.revertedWithCustomError(contract, "SampleAlreadyArchived");
  });

  it("Should update the updatedAt timestamp", async function () {
    const { contract, admin } = await deployWithClosedSample();

    await contract.connect(admin).archiveSample(1);

    const sample = await contract.getSample(1);
    const latestBlock = await ethers.provider.getBlock("latest");

    expect(sample.updatedAt).to.equal(latestBlock!.timestamp);
  });
});

