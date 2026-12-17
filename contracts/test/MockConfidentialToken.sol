// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @notice Test-only ERC-7984 token for the local mock network. Never deploy it to a public network.
contract MockConfidentialToken is ZamaBscConfig, ERC7984 {
    constructor() ERC7984("Confidential USDC Mock", "cUSDCMock", "") {}

    /// @notice Mints `amount` base units to `to`. Anyone can mint, so this token is for local tests only.
    function mint(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
