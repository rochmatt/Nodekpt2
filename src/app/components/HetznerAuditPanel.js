'use client';
import HetznerInvoicesPanel from './HetznerInvoicesPanel';
// Both admin tabs consume the same report snapshot and allocation categories.
export default function HetznerAuditPanel() { return <HetznerInvoicesPanel auditOnly/>; }
