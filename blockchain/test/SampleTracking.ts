
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

// =====================================================
// Role Management Tests
// =====================================================

describe("SampleTracking - Role Management", function () {

  async function deploySampleTracking() {
    return await ethers.deployContract("SampleTracking");
  }

  it("Should assign Admin role to the deployer", async function () {
    const [admin] = await ethers.getSigners();
    const contract = await deploySampleTracking();

    expect(await contract.getUserRole(admin.address)).to.equal(1n);
    expect(await contract.adminCount()).to.equal(1n);
    expect(await contract.admin()).to.equal(admin.address);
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
    return await ethers.deployContract("SampleTracking");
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

    const contract = await ethers.deployContract("SampleTracking");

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

