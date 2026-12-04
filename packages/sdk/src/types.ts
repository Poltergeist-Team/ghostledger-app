// TypeScript mirror of the Soroban ReportRecord struct
// and related types used across the SDK.

export interface ReportRecord {
  analyst:     string;  // Stellar G-address of the analyst
  hash:        string;  // hex-encoded 32-byte SHA-256 hash
  severity:    number;  // 3=high  2=medium  1=low
  findings:    number;  // count of findings in the report
  anchored_at: number;  // Unix timestamp (seconds) from ledger
  scenario:    string;  // "upload"|"port_scan"|"brute_force"|"data_exfiltration"
}

export interface AnchorResult {
  txHash:   string;        // Stellar transaction hash
  record:   ReportRecord;  // the anchored record returned by the contract
  explorer: string;        // link to stellar.expert
}

export interface AnchorParams {
  contractId:        string;  // deployed contract address
  rpcUrl:            string;  // Soroban RPC endpoint
  networkPassphrase: string;  // Stellar network passphrase
  network:           "testnet" | "mainnet";
}

// Severity encoded as u32 matching the Soroban contract
export const SEVERITY = {
  high:   3,
  medium: 2,
  low:    1,
} as const;

export type SeverityLevel = keyof typeof SEVERITY;

// Map an AnalysisResult severity summary to a single u32
// Use the highest severity present
export function encodeSeverity(sev: { high: number; medium: number; low: number }): number {
  if (sev.high > 0)   return SEVERITY.high;
  if (sev.medium > 0) return SEVERITY.medium;
  return SEVERITY.low;
}
