import { useMiden, useSyncState } from "@miden-sdk/react";
import { useMidenFiWallet } from "@miden-sdk/miden-wallet-adapter-react";
import { WalletReadyState } from "@miden-sdk/miden-wallet-adapter-base";
import reactLogo from "@/assets/react.svg";
import midenLogo from "@/assets/miden.svg";
import viteLogo from "/vite.svg";
import { Counter } from "@/components/Counter";
import "./AppContent.css";

function WalletButton() {
  // Wait for injection or a supported mobile handoff. Calling connect() while
  // NotDetected opens the extension store instead of connecting to Bread.
  const { wallet, connected, connecting, connect, disconnect } =
    useMidenFiWallet();
  const readyState = wallet?.readyState;
  const walletReady =
    readyState === WalletReadyState.Installed ||
    readyState === WalletReadyState.Loadable;

  if (!walletReady) {
    return <button disabled>Install Bread Wallet</button>;
  }
  if (connected) {
    return <button onClick={disconnect}>Disconnect Wallet</button>;
  }
  if (connecting) {
    return <button disabled>Connecting...</button>;
  }
  return <button onClick={() => connect()}>Connect Wallet</button>;
}

export function AppContent() {
  const { isReady, isInitializing, error } = useMiden();
  const { syncHeight } = useSyncState();

  if (error) {
    return (
      <div className="loading">
        <p>Failed to initialize Miden client</p>
        <p className="error">{error.message}</p>
      </div>
    );
  }

  if (isInitializing || !isReady) {
    return <div className="loading">Initializing Miden client...</div>;
  }

  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank" rel="noreferrer">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank" rel="noreferrer">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
        <a href="https://docs.miden.xyz" target="_blank" rel="noreferrer">
          <img src={midenLogo} className="logo miden" alt="Miden logo" />
        </a>
      </div>
      <h1>Vite + React + Miden</h1>
      <div className="wallet-section">
        <WalletButton />
      </div>
      <Counter />
      <p className="read-the-docs">
        Testnet block: {syncHeight ?? "syncing..."} | Click on the Vite, React,
        and Miden logos to learn more
      </p>
    </>
  );
}
