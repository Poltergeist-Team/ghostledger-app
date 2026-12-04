import { ExternalLink, CheckCircle } from "lucide-react";
import type { ReportRecord } from "@ghostledger/sdk";

interface Props {
  record: ReportRecord;
  txHash: string;
  network?: "testnet" | "mainnet";
}

const SEVERITY_LABEL: Record<number, string> = { 3: "HIGH", 2: "MED", 1: "LOW" };

export function AnchorStatus({ record, txHash, network = "testnet" }: Props) {
  const explorerBase = network === "mainnet"
    ? "https://stellar.expert/explorer/public"
    : "https://stellar.expert/explorer/testnet";

  const shortHash = `${record.hash.slice(0, 12)}...${record.hash.slice(-8)}`;
  const shortTx   = `${txHash.slice(0, 8)}...${txHash.slice(-8)}`;
  const anchored  = new Date(record.anchored_at * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";

  return (
    <div className="border border-hairline rounded-sm bg-glass p-4 font-mono text-xs text-text-dim space-y-2">
      <div className="flex items-center gap-2 text-text">
        <CheckCircle size={13} className="text-accent flex-shrink-0" />
        <span className="font-medium">Anchored on Stellar</span>
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pl-5">
        <span className="text-text-ghost">HASH</span>
        <span className="break-all">{shortHash}</span>

        <span className="text-text-ghost">SEVERITY</span>
        <span className="text-accent">{SEVERITY_LABEL[record.severity] ?? record.severity}</span>

        <span className="text-text-ghost">FINDINGS</span>
        <span>{record.findings}</span>

        <span className="text-text-ghost">ANCHORED</span>
        <span>{anchored}</span>

        <span className="text-text-ghost">TX</span>
        <a
          href={`${explorerBase}/tx/${txHash}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-accent hover:underline"
        >
          {shortTx} <ExternalLink size={10} />
        </a>
      </div>
    </div>
  );
}
