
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

    constructor() {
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

        if (newRole == Role.None) {
            // Role.None is allowed for revoking a role.
        } else if (
            newRole != Role.Admin &&
            newRole != Role.Laborant &&
            newRole != Role.Analyst
        ) {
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

    function registerSample() external onlyRole(Role.Laborant) returns (uint256) {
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

}
