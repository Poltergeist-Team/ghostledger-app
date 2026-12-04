import { useState, useCallback } from "react";
import { Anchor, Loader, ExternalLink, AlertCircle } from "lucide-react";
import { anchorReport, hashReport, encodeSeverity } from "@ghostledger/sdk";
import type { AnchorResult } from "@ghostledger/sdk";
import type { AnalysisResult } from "../../../Poltergeist/app/contract";

interface Props {
  result: AnalysisResult;
  apiBase: string;  // Poltergeist backend URL e.g. http://localhost:8000
}

type State =
  | { status: "idle" }
  | { status: "hashing" }
  | { status: "waiting_signature" }
  | { status: "submitting" }
  | { status: "done"; data: AnchorResult }
  | { status: "error"; message: string };

const CONTRACT_ID        = import.meta.env.VITE_GHOSTLEDGER_CONTRACT_ID as string;
const STELLAR_NETWORK    = (import.meta.env.VITE_STELLAR_NETWORK ?? "testnet") as "testnet" | "mainnet";
const STELLAR_RPC_URL    = import.meta.env.VITE_STELLAR_RPC_URL as string;
const NETWORK_PASSPHRASE = STELLAR_NETWORK === "mainnet"
  ? "Public Global Stellar Network ; September 2015"
  : "Test SDF Network ; September 2015";

export function AnchorButton({ result, apiBase }: Props) {
  const [state, setState] = useState<State>({ status: "idle" });

  const handleAnchor = useCallback(async () => {
    setState({ status: "hashing" });

    try {
      // 1. Get the canonical hash from the backend (Python matches Rust verification)
      const hashRes = await fetch(`${apiBase}/anchor/hash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result),
      });
      if (!hashRes.ok) throw new Error("Failed to compute hash from backend");
      const { hash } = await hashRes.json() as { hash: string };

      // 2. Get analyst address from Freighter
      setState({ status: "waiting_signature" });
      const { isConnected, getPublicKey } = await import("@stellar/freighter-api");
      const connected = await isConnected();
      if (!connected.isConnected) {
        throw new Error("Freighter wallet not found. Install it at freighter.app");
      }
      const { publicKey: analystAddress } = await getPublicKey();
      if (!analystAddress) throw new Error("No public key returned from Freighter");

      // 3. Encode severity from summary
      const severity = encodeSeverity(result.summary.severity);
      const findings = result.findings.length;
      const scenario = result.scenario;

      // 4. Call the contract
      setState({ status: "submitting" });
      const anchorResult = await anchorReport(
        {
          contractId:        CONTRACT_ID,
          rpcUrl:            STELLAR_RPC_URL,
          networkPassphrase: NETWORK_PASSPHRASE,
          network:           STELLAR_NETWORK,
        },
        hash,
        analystAddress,
        severity,
        findings,
        scenario
      );

      // 5. Record in backend
      await fetch(`${apiBase}/anchor/record`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hash,
          tx_hash: anchorResult.txHash,
          scenario,
          severity,
        }),
      });

      setState({ status: "done", data: anchorResult });

    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setState({ status: "error", message });
    }
  }, [result, apiBase]);

  // Idle state - show the button
  if (state.status === "idle") {
    return (
      <button
        onClick={handleAnchor}
        className="flex items-center gap-2 rounded-full border border-hairline bg-transparent px-5 py-2 font-mono text-sm text-text transition-all hover:bg-glass hover:border-accent/40"
      >
        <Anchor size={14} className="text-accent" />
        Anchor report on Stellar
      </button>
    );
  }

  // Loading states
  if (
    state.status === "hashing" ||
    state.status === "waiting_signature" ||
    state.status === "submitting"
  ) {
    const label = {
      hashing:           "Computing hash...",
      waiting_signature: "Waiting for Freighter signature...",
      submitting:        "Submitting to Stellar...",
    }[state.status];

    return (
      <div className="flex items-center gap-2 rounded-full border border-hairline px-5 py-2 font-mono text-sm text-text-dim">
        <Loader size={14} className="animate-spin text-accent" />
        {label}
      </div>
    );
  }

  // Success state
  if (state.status === "done") {
    const short = `${state.data.txHash.slice(0, 8)}...${state.data.txHash.slice(-8)}`;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 rounded-full border border-accent/30 bg-glass px-5 py-2 font-mono text-sm text-text">
          <Anchor size={14} className="text-accent" />
          Anchored on Stellar
        </div>
        <a
          href={state.data.explorer}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 font-mono text-xs text-text-dim hover:text-text transition-colors"
        >
          <ExternalLink size={11} />
          tx: {short}
        </a>
      </div>
    );
  }

  // Error state
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-full border border-hairline px-5 py-2 font-mono text-sm text-text-dim">
        <AlertCircle size={14} className="text-accent-hot" />
        Anchor failed
      </div>
      <p className="font-mono text-xs text-text-dim">{state.message}</p>
      <button
        onClick={() => setState({ status: "idle" })}
        className="font-mono text-xs text-accent hover:underline text-left"
      >
        Try again
      </button>
    </div>
  );
}
