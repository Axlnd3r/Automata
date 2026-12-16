import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('CommissionVaultModule', (m) => {
  const token = m.getParameter('token', '0xbD875FBC6048461f703691793049Da082CeF9e78');
  const vault = m.contract('CommissionVault', [token]);
  return { vault };
});
