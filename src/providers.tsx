import { type ReactNode } from "react";
import { MidenProvider } from "@miden-sdk/react";
import { MidenFiSignerProvider } from "@miden-sdk/miden-wallet-adapter-react";
import { WalletAdapterNetwork } from "@miden-sdk/miden-wallet-adapter-base";
import { APP_NAME, MIDEN_RPC_URL, MIDEN_PROVER, MIDEN_STORE_NAME } from "@/config";

// Keep the config stable across renders so the provider reuses its local client.
const midenConfig = {
  rpcUrl: MIDEN_RPC_URL,
  prover: MIDEN_PROVER,
  storeName: MIDEN_STORE_NAME,
  // Keep imported counter state and transaction application in the same client.
  useWorker: false,
};

// The counter signs locally. Keep the optional wallet provider inside MidenProvider
// so client initialization never waits for a connected signer.
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <MidenProvider
      config={midenConfig}
      loadingComponent={<div className="loading">Loading Miden WASM...</div>}
    >
      <MidenFiSignerProvider
        appName={APP_NAME}
        network={WalletAdapterNetwork.Testnet}
        autoConnect={false}
      >
        {children}
      </MidenFiSignerProvider>
    </MidenProvider>
  );
}
