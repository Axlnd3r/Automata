// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE, ebool, euint32, euint64, externalEuint32, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title CommissionVault
/// @notice Pays promoters a per-referral commission in a confidential ERC-7984 token.
/// Rates, referral counts, budgets and payouts are encrypted. Addresses, timing and
/// the number of promoters are public.
contract CommissionVault is ZamaBscConfig, IERC7984Receiver, ReentrancyGuard {
    /// @notice Highest commission per verified referral, in token base units (100 tokens at 6 decimals).
    uint64 public constant MAX_RATE = 100_000_000;
    /// @notice Highest referral count accepted for one promoter in one epoch.
    uint32 public constant MAX_REFERRALS_PER_EPOCH = 500;
    /// @notice Highest number of promoters per campaign; keeps one batch well under the HCU limit.
    uint256 public constant MAX_PROMOTERS = 20;

    IERC7984 public immutable TOKEN;

    struct Campaign {
        address organizer;
        address verifier;
        address auditor;
        bool auditorFull;
        bool withdrawn;
        uint64 referralDeadline;
        uint64 claimDeadline;
        uint64 lastEpoch;
        euint64 budget;
        euint64 funded;
        euint64 paid;
    }

    uint256 public campaignCount;
    mapping(uint256 id => Campaign) private _campaigns;
    mapping(uint256 id => address[]) private _promoters;
    mapping(uint256 id => mapping(address promoter => bool)) public isPromoter;
    mapping(uint256 id => mapping(address promoter => euint64)) private _rate;
    mapping(uint256 id => mapping(address promoter => euint32)) private _pendingReferrals;
    mapping(uint256 id => mapping(address promoter => euint64)) private _paidTo;

    event CampaignCreated(
        uint256 indexed id,
        address indexed organizer,
        address verifier,
        uint64 referralDeadline,
        uint64 claimDeadline
    );
    event PromotersAdded(uint256 indexed id, uint256 total);
    event Funded(uint256 indexed id);
    event BatchRecorded(uint256 indexed id, uint64 epoch);
    event Claimed(uint256 indexed id, address indexed promoter);
    event AuditorGranted(uint256 indexed id, address indexed auditor, bool full);
    event RemainderWithdrawn(uint256 indexed id);

    error ZeroAddress();
    error UnknownCampaign(uint256 id);
    error InvalidDeadlines();
    error NotOrganizer();
    error NotVerifier();
    error NotPromoter();
    error LengthMismatch();
    error TooManyPromoters();
    error DuplicatePromoter(address promoter);
    error ReferralWindowClosed();
    error ClaimWindowClosed();
    error ClaimWindowOpen();
    error StaleEpoch(uint64 epoch);
    error UnexpectedToken(address sender);
    error FundingNotFromOrganizer(address from);
    error AlreadyWithdrawn();

    modifier onlyOrganizer(uint256 id) {
        if (msg.sender != _campaign(id).organizer) revert NotOrganizer();
        _;
    }

    /// @param token ERC-7984 token used for funding and payouts (cUSDCMock on BSC testnet).
    constructor(IERC7984 token) {
        if (address(token) == address(0)) revert ZeroAddress();
        TOKEN = token;
    }

    /// @notice Creates a campaign owned by the caller. Deadlines are Unix seconds and each window
    /// includes its deadline second.
    /// @return id The new campaign ID; IDs start at 1.
    function createCampaign(
        address verifier,
        uint64 referralDeadline,
        uint64 claimDeadline
    ) external returns (uint256 id) {
        if (verifier == address(0)) revert ZeroAddress();
        if (referralDeadline <= block.timestamp || claimDeadline <= referralDeadline) revert InvalidDeadlines();

        id = ++campaignCount;
        Campaign storage c = _campaigns[id];
        c.organizer = msg.sender;
        c.verifier = verifier;
        c.referralDeadline = referralDeadline;
        c.claimDeadline = claimDeadline;
        c.budget = FHE.asEuint64(0);
        c.funded = FHE.asEuint64(0);
        c.paid = FHE.asEuint64(0);
        _shareTotals(c);

        emit CampaignCreated(id, msg.sender, verifier, referralDeadline, claimDeadline);
    }

    /// @notice Registers promoters with encrypted per-referral rates, capped at `MAX_RATE`.
    /// Organizer only, until the referral deadline.
    /// @param encryptedRates One rate per promoter, encrypted by the organizer for this contract.
    function addPromoters(
        uint256 id,
        address[] calldata promoters,
        externalEuint64[] calldata encryptedRates,
        bytes calldata inputProof
    ) external onlyOrganizer(id) {
        Campaign storage c = _campaigns[id];
        if (block.timestamp > c.referralDeadline) revert ReferralWindowClosed();
        if (promoters.length != encryptedRates.length) revert LengthMismatch();
        if (_promoters[id].length + promoters.length > MAX_PROMOTERS) revert TooManyPromoters();

        for (uint256 i = 0; i < promoters.length; ++i) {
            _addPromoter(id, c, promoters[i], encryptedRates[i], inputProof);
        }

        emit PromotersAdded(id, _promoters[id].length);
    }

    /// @notice ERC-7984 transfer-and-call hook. The organizer funds a campaign with
    /// `TOKEN.confidentialTransferAndCall(vault, amount, proof, abi.encode(id))`.
    function onConfidentialTransferReceived(
        address,
        address from,
        euint64 amount,
        bytes calldata data
    ) external returns (ebool) {
        if (msg.sender != address(TOKEN)) revert UnexpectedToken(msg.sender);
        uint256 id = abi.decode(data, (uint256));
        Campaign storage c = _campaign(id);
        if (from != c.organizer) revert FundingNotFromOrganizer(from);
        if (block.timestamp > c.claimDeadline) revert ClaimWindowClosed();

        c.budget = FHE.add(c.budget, amount);
        c.funded = FHE.add(c.funded, amount);
        _shareTotals(c);
        emit Funded(id);

        ebool accepted = FHE.asEbool(true);
        FHE.allowTransient(accepted, msg.sender);
        return accepted;
    }

    /// @notice Adds one encrypted referral count per promoter, in the order of `promotersOf(id)`.
    /// Every promoter is touched in every batch, so the transaction does not reveal who earned.
    function recordBatch(
        uint256 id,
        uint64 epoch,
        externalEuint32[] calldata encryptedCounts,
        bytes calldata inputProof
    ) external {
        Campaign storage c = _campaign(id);
        if (msg.sender != c.verifier) revert NotVerifier();
        if (block.timestamp > c.referralDeadline) revert ReferralWindowClosed();
        if (epoch <= c.lastEpoch) revert StaleEpoch(epoch);
        address[] storage list = _promoters[id];
        if (encryptedCounts.length != list.length) revert LengthMismatch();

        c.lastEpoch = epoch;
        for (uint256 i = 0; i < list.length; ++i) {
            address promoter = list[i];
            euint32 count = FHE.min(FHE.fromExternal(encryptedCounts[i], inputProof), MAX_REFERRALS_PER_EPOCH);
            euint32 pending = FHE.add(_pendingReferrals[id][promoter], count);
            _pendingReferrals[id][promoter] = pending;
            _share(pending, c, promoter);
        }

        emit BatchRecorded(id, epoch);
    }

    /// @notice Pays rate x pending referrals if the remaining budget covers it, otherwise pays zero
    /// and keeps the referrals pending. Nothing reverts on the encrypted outcome.
    function claim(uint256 id) external nonReentrant {
        Campaign storage c = _campaign(id);
        if (!isPromoter[id][msg.sender]) revert NotPromoter();
        if (block.timestamp > c.claimDeadline) revert ClaimWindowClosed();

        euint32 pending = _pendingReferrals[id][msg.sender];
        euint64 owed = FHE.mul(_rate[id][msg.sender], FHE.asEuint64(pending));
        ebool affordable = FHE.le(owed, c.budget);
        euint64 payment = FHE.select(affordable, owed, FHE.asEuint64(0));

        FHE.allowTransient(payment, address(TOKEN));
        // ERC-7984 moves an encrypted zero instead of reverting, so only the returned amount is trusted.
        euint64 sent = TOKEN.confidentialTransfer(msg.sender, payment);

        ebool settled = FHE.eq(sent, owed);
        euint32 stillPending = FHE.select(settled, FHE.asEuint32(0), pending);
        euint64 paidToPromoter = FHE.add(_paidTo[id][msg.sender], sent);

        _pendingReferrals[id][msg.sender] = stillPending;
        _paidTo[id][msg.sender] = paidToPromoter;
        c.budget = FHE.sub(c.budget, sent);
        c.paid = FHE.add(c.paid, sent);

        _share(stillPending, c, msg.sender);
        _share(paidToPromoter, c, msg.sender);
        _shareTotals(c);

        emit Claimed(id, msg.sender);
    }

    /// @notice Lets `auditor` decrypt the totals, and with `full` also every promoter's values.
    /// FHEVM access cannot be revoked: a replaced auditor keeps access to values shared before.
    function grantAuditor(uint256 id, address auditor, bool full) external onlyOrganizer(id) {
        if (auditor == address(0)) revert ZeroAddress();
        Campaign storage c = _campaigns[id];
        c.auditor = auditor;
        c.auditorFull = full;
        _shareTotals(c);

        if (full) {
            address[] storage list = _promoters[id];
            for (uint256 i = 0; i < list.length; ++i) {
                address promoter = list[i];
                FHE.allow(_rate[id][promoter], auditor);
                FHE.allow(_pendingReferrals[id][promoter], auditor);
                FHE.allow(_paidTo[id][promoter], auditor);
            }
        }

        emit AuditorGranted(id, auditor, full);
    }

    /// @notice Returns the unspent budget to the organizer once the claim window has closed.
    function withdrawRemaining(uint256 id) external onlyOrganizer(id) nonReentrant {
        Campaign storage c = _campaigns[id];
        if (block.timestamp <= c.claimDeadline) revert ClaimWindowOpen();
        if (c.withdrawn) revert AlreadyWithdrawn();
        c.withdrawn = true;

        euint64 remaining = c.budget;
        FHE.allowTransient(remaining, address(TOKEN));
        euint64 sent = TOKEN.confidentialTransfer(c.organizer, remaining);
        c.budget = FHE.sub(remaining, sent);
        _shareTotals(c);

        emit RemainderWithdrawn(id);
    }

    /// @notice Public campaign metadata. Reverts with `UnknownCampaign` for an unknown ID.
    function campaign(
        uint256 id
    )
        external
        view
        returns (
            address organizer,
            address verifier,
            address auditor,
            bool auditorFull,
            bool withdrawn,
            uint64 referralDeadline,
            uint64 claimDeadline,
            uint64 lastEpoch
        )
    {
        Campaign storage c = _campaign(id);
        return (
            c.organizer,
            c.verifier,
            c.auditor,
            c.auditorFull,
            c.withdrawn,
            c.referralDeadline,
            c.claimDeadline,
            c.lastEpoch
        );
    }

    /// @notice Handles of the remaining budget, total funded and total paid. Only the organizer and
    /// the auditor can decrypt them.
    function totals(uint256 id) external view returns (euint64 budget, euint64 funded, euint64 paid) {
        Campaign storage c = _campaign(id);
        return (c.budget, c.funded, c.paid);
    }

    /// @notice Promoters in registration order, which is the order `recordBatch` expects.
    function promotersOf(uint256 id) external view returns (address[] memory) {
        return _promoters[id];
    }

    /// @notice Handle of the promoter's per-referral rate; zero handle if `promoter` is not registered.
    function rateOf(uint256 id, address promoter) external view returns (euint64) {
        return _rate[id][promoter];
    }

    /// @notice Handle of the promoter's unpaid referral count; zero handle if `promoter` is not registered.
    function pendingReferralsOf(uint256 id, address promoter) external view returns (euint32) {
        return _pendingReferrals[id][promoter];
    }

    /// @notice Handle of the total paid to the promoter; zero handle if `promoter` is not registered.
    function paidTo(uint256 id, address promoter) external view returns (euint64) {
        return _paidTo[id][promoter];
    }

    function _addPromoter(
        uint256 id,
        Campaign storage c,
        address promoter,
        externalEuint64 encryptedRate,
        bytes calldata inputProof
    ) private {
        if (promoter == address(0)) revert ZeroAddress();
        if (isPromoter[id][promoter]) revert DuplicatePromoter(promoter);
        isPromoter[id][promoter] = true;
        _promoters[id].push(promoter);

        // Arithmetic wraps on overflow, so every input is bounded before it is used.
        euint64 rate = FHE.min(FHE.fromExternal(encryptedRate, inputProof), MAX_RATE);
        _rate[id][promoter] = rate;
        _share(rate, c, promoter);

        euint32 pending = FHE.asEuint32(0);
        _pendingReferrals[id][promoter] = pending;
        _share(pending, c, promoter);

        euint64 paidSoFar = FHE.asEuint64(0);
        _paidTo[id][promoter] = paidSoFar;
        _share(paidSoFar, c, promoter);
    }

    function _campaign(uint256 id) private view returns (Campaign storage c) {
        c = _campaigns[id];
        if (c.organizer == address(0)) revert UnknownCampaign(id);
    }

    /// @dev Every FHE operation returns a new handle with no persistent access, so access is granted after each update.
    function _shareTotals(Campaign storage c) private {
        _grantTotal(c.budget, c);
        _grantTotal(c.funded, c);
        _grantTotal(c.paid, c);
    }

    function _grantTotal(euint64 handle, Campaign storage c) private {
        FHE.allowThis(handle);
        FHE.allow(handle, c.organizer);
        if (c.auditor != address(0)) FHE.allow(handle, c.auditor);
    }

    function _share(euint64 handle, Campaign storage c, address promoter) private {
        FHE.allowThis(handle);
        FHE.allow(handle, c.organizer);
        FHE.allow(handle, promoter);
        if (c.auditorFull) FHE.allow(handle, c.auditor);
    }

    function _share(euint32 handle, Campaign storage c, address promoter) private {
        FHE.allowThis(handle);
        FHE.allow(handle, c.organizer);
        FHE.allow(handle, promoter);
        if (c.auditorFull) FHE.allow(handle, c.auditor);
    }
}
