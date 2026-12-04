import {
  Contract,
  SorobanRpc,
  TransactionBuilder,
  Networks,
  BASE_FEE,
  xdr,
  nativeToScVal,
  scValToNative,
  Address,
} from "@stellar/stellar-sdk";

import type { AnchorParams, AnchorResult, ReportRecord } from "./types";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS  = 30000;

// ---- helpers ---------------------------------------------------------------

function networkPassphraseFor(network: "testnet" | "mainnet"): string {
  return network === "mainnet" ? Networks.PUBLIC : Networks.TESTNET;
}

function explorerBase(network: "testnet" | "mainnet"): string {
  return network === "mainnet"
    ? "https://stellar.expert/explorer/public/tx"
    : "https://stellar.expert/explorer/testnet/tx";
}

function hashHexToScVal(hex: string): xdr.ScVal {
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) throw new Error(`Hash must be 32 bytes, got ${buf.length}`);
  return xdr.ScVal.scvBytes(buf);
}

function scValToRecord(val: xdr.ScVal): ReportRecord {
  const native = scValToNative(val) as Record<string, unknown>;
  return {
    analyst:     native["analyst"] as string,
    hash:        Buffer.from(native["hash"] as Uint8Array).toString("hex"),
    severity:    Number(native["severity"]),
    findings:    Number(native["findings"]),
    anchored_at: Number(native["anchored_at"]),
    scenario:    native["scenario"] as string,
  };
}

// ---- poll until confirmed --------------------------------------------------

async function pollTransaction(
  server: SorobanRpc.Server,
  txHash: string
): Promise<SorobanRpc.Api.GetTransactionResponse> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const res = await server.getTransaction(txHash);
    if (res.status !== SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
      return res;
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
  throw new Error(`Transaction ${txHash} not confirmed within ${POLL_TIMEOUT_MS}ms`);
}

// ---- public API ------------------------------------------------------------

/**
 * Anchor a report hash on-chain via the GhostLedger contract.
 *
 * Requires Freighter wallet to be installed and connected.
 * The analyst must have already approved the connection.
 */
export async function anchorReport(
  params: AnchorParams,
  hashHex: string,
  analystAddress: string,
  severity: number,
  findings: number,
  scenario: string
): Promise<AnchorResult> {
  const server = new SorobanRpc.Server(params.rpcUrl, { allowHttp: false });
  const contract = new Contract(params.contractId);

  // Load analyst account
  const account = await server.getAccount(analystAddress);

  // Build the transaction
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: networkPassphraseFor(params.network),
  })
    .addOperation(
      contract.call(
        "anchor",
        nativeToScVal(analystAddress, { type: "address" }),
        hashHexToScVal(hashHex),
        nativeToScVal(severity, { type: "u32" }),
        nativeToScVal(findings, { type: "u32" }),
        nativeToScVal(scenario, { type: "symbol" })
      )
    )
    .setTimeout(30)
    .build();

  // Simulate to get the prepared transaction (with footprint + fee)
  const simResponse = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResponse)) {
    throw new Error(`Simulation failed: ${simResponse.error}`);
  }
  const prepared = SorobanRpc.assembleTransaction(tx, simResponse).build();

  // Sign with Freighter
  const { signTransaction } = await import("@stellar/freighter-api");
  const { signedTxXdr } = await signTransaction(prepared.toXDR(), {
    networkPassphrase: networkPassphraseFor(params.network),
  });

  // Submit
  const submitRes = await server.sendTransaction(
    TransactionBuilder.fromXDR(signedTxXdr, networkPassphraseFor(params.network))
  );

  if (submitRes.status === "ERROR") {
    throw new Error(`Submit failed: ${submitRes.errorResult?.toXDR("base64")}`);
  }

  // Poll for confirmation
  const confirmed = await pollTransaction(server, submitRes.hash);
  if (confirmed.status !== SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction failed on-chain: ${confirmed.status}`);
  }

  // Parse return value
  const returnVal = confirmed.returnValue;
  if (!returnVal) throw new Error("No return value from contract");

  // The contract returns Result<ReportRecord, AnchorError>
  // On success the outer Ok wrapper is stripped by the SDK
  const record = scValToRecord(returnVal);

  return {
    txHash:   submitRes.hash,
    record,
    explorer: `${explorerBase(params.network)}/${submitRes.hash}`,
  };
}

/**
 * Read a previously anchored report from the contract (read-only, no wallet needed).
 */
export async function getAnchoredReport(
  params: Pick<AnchorParams, "contractId" | "rpcUrl" | "network">,
  hashHex: string
): Promise<ReportRecord | null> {
  const server = new SorobanRpc.Server(params.rpcUrl, { allowHttp: false });
  const contract = new Contract(params.contractId);

  // Use a throwaway source account for simulation
  const dummyKey = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN";
  const account  = await server.getAccount(dummyKey).catch(() => null);
  if (!account) return null;

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: networkPassphraseFor(params.network),
  })
    .addOperation(contract.call("get_report", hashHexToScVal(hashHex)))
    .setTimeout(30)
    .build();

  const simResponse = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResponse)) return null;

  const result = simResponse.result;
  if (!result?.retval) return null;

  // Option<ReportRecord>: check if None
  const native = scValToNative(result.retval);
  if (native === null || native === undefined) return null;

  return scValToRecord(result.retval);
}
