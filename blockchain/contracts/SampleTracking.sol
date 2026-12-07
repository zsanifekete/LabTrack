
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

contract SampleTracking {

    // -------------------------
    // Enums
    // -------------------------

    enum Role {
        None,
        Admin,
        Laborant,
        Analyst
    }

    enum SampleStatus {
        Registered,
        Processing,
        Stored,
        Closed,
        Archived
    }

    // -------------------------
    // Structs
    // -------------------------

    struct Sample {
        uint256 id;
        address creator;
        address currentResponsible;
        SampleStatus status;
        uint256 createdAt;
        uint256 updatedAt;
        bool exists;
    }

    struct PendingTransfer {
        address from;
        address to;
        bool exists;
    }

    // -------------------------
    // State variables
    // -------------------------

    bytes32 public immutable deploymentId;
    address public admin;
    uint256 private nextSampleId = 1;

    mapping(address => Role) public userRoles;
    mapping(uint256 => Sample) private samples;
    mapping(uint256 => PendingTransfer) private pendingTransfers;

    uint256 public adminCount;

    // -------------------------
    // Events
    // -------------------------

    event UserRoleUpdated(
        address indexed user,
        Role previousRole,
        Role newRole
    );

    event SampleRegistered(
        uint256 indexed sampleId,
        address indexed creator,
        address indexed responsible,
        uint256 timestamp
    );

    event SampleStatusChanged(
        uint256 indexed sampleId,
        SampleStatus previousStatus,
        SampleStatus newStatus,
        address responsible,
        uint256 timestamp
    );

    event TransferInitiated(
        uint256 indexed sampleId,
        address indexed from,
        address indexed to,
        uint256 timestamp
    );

    event TransferAccepted(
        uint256 indexed sampleId,
        address indexed from,
        address indexed to,
        uint256 timestamp
    );

    event TransferRejected(
        uint256 indexed sampleId,
        address indexed from,
        address indexed to,
        uint256 timestamp
    );

    event SampleClosed(
        uint256 indexed sampleId,
        address indexed responsible,
        uint256 timestamp
    );

    event SampleArchived(
        uint256 indexed sampleId,
        address indexed admin,
        uint256 timestamp
    );

    // -------------------------
    // Constructor
    // -------------------------

    constructor(bytes32 deploymentId_) {
        if (deploymentId_ == bytes32(0)) {
            revert InvalidDeploymentId();
        }

        deploymentId = deploymentId_;
        admin = msg.sender;
        userRoles[msg.sender] = Role.Admin;
        adminCount = 1;

        emit UserRoleUpdated(
            msg.sender,
            Role.None,
            Role.Admin
        );
    }

    // -------------------------
    // Modifiers
    // -------------------------

    modifier onlyAdmin() {
        if (userRoles[msg.sender] != Role.Admin) {
            revert Unauthorized();
        }
        _;
    }

    modifier onlyRole(Role requiredRole) {
        if (userRoles[msg.sender] != requiredRole) {
            revert Unauthorized();
        }
        _;
    }

    // -------------------------
    // Role management
    // -------------------------

    function setUserRole(
        address user,
        Role newRole
    ) external onlyAdmin {

        if (user == address(0)) {
            revert InvalidAddress();
        }

        if (uint8(newRole) > uint8(Role.Analyst)) {
            revert InvalidRole();
        }

        Role previousRole = userRoles[user];

        if (previousRole == newRole) {
            return;
        }

        if (previousRole == Role.Admin) {
            if (adminCount <= 1) {
                revert LastAdmin();
            }

            adminCount--;
        }

        if (newRole == Role.Admin) {
            adminCount++;
        }

        userRoles[user] = newRole;

        emit UserRoleUpdated(
            user,
            previousRole,
            newRole
        );
    }

    function getUserRole(
        address user
    ) external view returns (Role) {
        return userRoles[user];
    }

    // -------------------------
    // Sample registration
    // -------------------------

    function registerSample()
        external
        onlyRole(Role.Laborant)
        returns (uint256)
    {
        uint256 sampleId = nextSampleId++;
        uint256 timestamp = block.timestamp;

        samples[sampleId] = Sample({
            id: sampleId,
            creator: msg.sender,
            currentResponsible: msg.sender,
            status: SampleStatus.Registered,
            createdAt: timestamp,
            updatedAt: timestamp,
            exists: true
        });

        emit SampleRegistered(
            sampleId,
            msg.sender,
            msg.sender,
            timestamp
        );

        return sampleId;
    }

    function getSample(
        uint256 sampleId
    ) external view returns (Sample memory) {
        if (!samples[sampleId].exists) {
            revert SampleNotFound();
        }

        return samples[sampleId];
    }

    // -------------------------
    // Sample status management
    // -------------------------

    function changeStatus(
        uint256 sampleId,
        SampleStatus newStatus
    ) external {

        Sample storage sample = samples[sampleId];

        if (!sample.exists) {
            revert SampleNotFound();
        }

        if (sample.currentResponsible != msg.sender) {
            revert NotSampleResponsible();
        }

        if (pendingTransfers[sampleId].exists) {
            revert PendingTransferExists();
        }

        if (sample.status == SampleStatus.Closed) {
            revert SampleAlreadyClosed();
        }

        if (sample.status == SampleStatus.Archived) {
            revert SampleAlreadyArchived();
        }

        bool validTransition =
            (sample.status == SampleStatus.Registered &&
                newStatus == SampleStatus.Processing) ||

            (sample.status == SampleStatus.Processing &&
                newStatus == SampleStatus.Stored) ||

            (sample.status == SampleStatus.Stored &&
                newStatus == SampleStatus.Processing);

        if (!validTransition) {
            revert InvalidStatusTransition();
        }

        SampleStatus previousStatus = sample.status;

        sample.status = newStatus;
        sample.updatedAt = block.timestamp;

        emit SampleStatusChanged(
            sampleId,
            previousStatus,
            newStatus,
            msg.sender,
            block.timestamp
        );
    }

    // -------------------------
    // Sample closure
    // -------------------------

    function closeSample(
        uint256 sampleId
    ) external {

        Sample storage sample = samples[sampleId];

        if (!sample.exists) {
            revert SampleNotFound();
        }

        if (sample.currentResponsible != msg.sender) {
            revert NotSampleResponsible();
        }

        if (userRoles[msg.sender] != Role.Analyst) {
            revert Unauthorized();
        }

        if (pendingTransfers[sampleId].exists) {
            revert PendingTransferExists();
        }

        if (sample.status == SampleStatus.Closed) {
            revert SampleAlreadyClosed();
        }

        if (sample.status == SampleStatus.Archived) {
            revert SampleAlreadyArchived();
        }

        if (sample.status != SampleStatus.Stored) {
            revert InvalidStatusTransition();
        }

        SampleStatus previousStatus = sample.status;

        sample.status = SampleStatus.Closed;
        sample.updatedAt = block.timestamp;

        emit SampleStatusChanged(
            sampleId,
            previousStatus,
            SampleStatus.Closed,
            msg.sender,
            block.timestamp
        );

        emit SampleClosed(
            sampleId,
            msg.sender,
            block.timestamp
        );
    }

    // -------------------------
    // Sample archival
    // -------------------------

    function archiveSample(
        uint256 sampleId
    ) external onlyAdmin {

        Sample storage sample = samples[sampleId];

        if (!sample.exists) {
            revert SampleNotFound();
        }

        if (sample.status == SampleStatus.Archived) {
            revert SampleAlreadyArchived();
        }

        if (sample.status != SampleStatus.Closed) {
            revert InvalidStatusTransition();
        }

        SampleStatus previousStatus = sample.status;

        sample.status = SampleStatus.Archived;
        sample.updatedAt = block.timestamp;

        emit SampleStatusChanged(
            sampleId,
            previousStatus,
            SampleStatus.Archived,
            msg.sender,
            block.timestamp
        );

        emit SampleArchived(
            sampleId,
            msg.sender,
            block.timestamp
        );
    }

    // -------------------------
    // Sample transfer management
    // -------------------------

    function initiateTransfer(
        uint256 sampleId,
        address recipient
    ) external {

        Sample storage sample = samples[sampleId];

        if (!sample.exists) {
            revert SampleNotFound();
        }

        if (sample.currentResponsible != msg.sender) {
            revert NotSampleResponsible();
        }

        if (pendingTransfers[sampleId].exists) {
            revert PendingTransferExists();
        }

        if (sample.status == SampleStatus.Closed) {
            revert SampleAlreadyClosed();
        }

        if (sample.status == SampleStatus.Archived) {
            revert SampleAlreadyArchived();
        }

        if (recipient == address(0)) {
            revert InvalidAddress();
        }

        if (recipient == msg.sender) {
            revert InvalidTransferRecipient();
        }

        Role recipientRole = userRoles[recipient];

        if (
            recipientRole != Role.Laborant &&
            recipientRole != Role.Analyst
        ) {
            revert InvalidTransferRecipient();
        }

        pendingTransfers[sampleId] = PendingTransfer({
            from: msg.sender,
            to: recipient,
            exists: true
        });

        emit TransferInitiated(
            sampleId,
            msg.sender,
            recipient,
            block.timestamp
        );
    }

    function getPendingTransfer(
        uint256 sampleId
    ) external view returns (
        address from,
        address to,
        bool exists
    ) {
        if (!samples[sampleId].exists) {
            revert SampleNotFound();
        }

        PendingTransfer memory transfer = pendingTransfers[sampleId];

        return (
            transfer.from,
            transfer.to,
            transfer.exists
        );
    }

    function acceptTransfer(
        uint256 sampleId
    ) external {

        Sample storage sample = samples[sampleId];

        if (!sample.exists) {
            revert SampleNotFound();
        }

        PendingTransfer storage transfer = pendingTransfers[sampleId];

        if (!transfer.exists) {
            revert NoPendingTransfer();
        }

        if (transfer.to != msg.sender) {
            revert NotTransferRecipient();
        }

        Role recipientRole = userRoles[msg.sender];

        if (
            recipientRole != Role.Laborant &&
            recipientRole != Role.Analyst
        ) {
            revert InvalidTransferRecipient();
        }

        address previousResponsible = transfer.from;

        sample.currentResponsible = msg.sender;
        sample.updatedAt = block.timestamp;

        delete pendingTransfers[sampleId];

        emit TransferAccepted(
            sampleId,
            previousResponsible,
            msg.sender,
            block.timestamp
        );
    }

    function rejectTransfer(
        uint256 sampleId
    ) external {

        if (!samples[sampleId].exists) {
            revert SampleNotFound();
        }

        PendingTransfer storage transfer = pendingTransfers[sampleId];

        if (!transfer.exists) {
            revert NoPendingTransfer();
        }

        if (transfer.to != msg.sender) {
            revert NotTransferRecipient();
        }

        address previousResponsible = transfer.from;
        address rejectedRecipient = transfer.to;

        delete pendingTransfers[sampleId];

        emit TransferRejected(
            sampleId,
            previousResponsible,
            rejectedRecipient,
            block.timestamp
        );
    }

    // -------------------------
    // Custom errors
    // -------------------------

    error Unauthorized();
    error InvalidAddress();
    error InvalidRole();
    error SampleNotFound();
    error InvalidStatusTransition();
    error PendingTransferExists();
    error NoPendingTransfer();
    error InvalidTransferRecipient();
    error NotTransferRecipient();
    error NotSampleResponsible();
    error LastAdmin();
    error SampleAlreadyClosed();
    error SampleAlreadyArchived();
    error InvalidDeploymentId();
}
