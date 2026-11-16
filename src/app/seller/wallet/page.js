'use client';

import SellerMoneyNav from '../../components/SellerMoneyNav';
import WalletPanel from '../../components/WalletPanel';

// Sellers have a personal wallet (User.walletBalance) — separate from their
// store earnings (SellerProfile.balance on the Finance page). They top it up
// here to spend on package boosts, NodeKPT+, or buying VPS for themselves.
export default function SellerWalletPage() {
  return <><SellerMoneyNav /><WalletPanel /></>;
}
