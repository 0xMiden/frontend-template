# Miden Frontend Template

This Vite, React and TypeScript template uses the [Miden Web SDK v0.19.1](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.1). The counter uses a local browser client to publish and consume an increment note without a connected wallet. The separate [mini-app](docs/mini-app-starter.md) delegates sends to Bread.

## Getting Started

For a wallet-managed mini-app, use the [runnable Bread starter](docs/mini-app-starter.md) at `http://localhost:5173/mini-app.html`. It uses the wallet to send a public Testnet note and preserves unresolved requests across reloads. It needs no counter deployment or local client setup. Use Node 24 and Yarn Classic (1.22.22) to start the app-owned counter.

```bash
yarn install --frozen-lockfile
yarn dev
```

Open [http://localhost:5173](http://localhost:5173). The counter starts unconfigured. To use it on Testnet, set `VITE_MIDEN_COUNTER_ADDRESS` in `.env.local` to a compatible public counter and restart Vite. Connecting Bread with the optional wallet button leaves the local client in charge of the counter. See [Counter Demo](#counter-demo).

## Project Structure

```
src/
├── App.tsx                         # Root component
├── providers.tsx                   # MidenProvider + wallet adapter setup
├── config.ts                       # Constants (counter address, explorer URL, SDK config)
├── components/
│   ├── AppContent.tsx              # Page layout, logos, wallet button
│   ├── Counter.tsx                 # Counter UI (configured / unconfigured)
│   └── ConfiguredCounter.tsx       # Counter UI when address is set
├── hooks/
│   └── useIncrementCounter.ts      # Note construction, SDK submission, bounded poll
└── lib/
    ├── funding.ts                  # Fee funding: faucet HTTP/PoW, consume and confirmation
    └── miden.ts                    # Shared Miden utilities

public/packages/
├── counter-account.masp            # Compiled v0.19 counter contract
└── increment-note.masp             # Compiled v0.19 increment note script
```

## Counter Demo

The template demonstrates incrementing a shared on-chain counter on Miden testnet, entirely from the browser via the local WebClient (no wallet required):

1. Deploy a public counter account with `NoAuth`, `BasicWallet` and the component from `counter-account.masp` on the selected v0.19 network. The template ships without a deployment address.
2. On button click the in-browser WebClient restores or creates a local sender, **publishes** a plain increment note (built from `increment-note.masp`, tag `0`, no attachment) as the sender's own output note, then **consumes** it as the counter (NoAuth ⇒ no signature). Both transactions use the configured remote prover and the local client — no wallet involved.
3. Before publishing, `fundAccounts` syncs the client, reads `client.feeFaucetId()` from the protocol configuration, and checks whether new accounts need registration. It ensures sender and counter have a fee reserve (256 base-fee units), reusing available P2ID fee notes or requesting them from the public faucet. The faucet metadata identifies its distribution account, so the helper validates the delivered note's P2ID script and fee asset before consuming it and checking the confirmed balance. `BasicWallet` lets the counter receive these notes; NoAuth accounts still pay fees. This shared demo account must only hold test tokens.
4. The frontend waits for each transaction with `useWaitForCommit`, then re-reads the counter's `StorageMap`. A timeout does not cancel a submission. The template cannot resume a whole increment after a reload.

Both packages in `public/packages/` come from the same clean [project-template](https://github.com/0xMiden/project-template) build for v0.19. The MASP format remains `7.0.0` across these releases. The format alone cannot establish contract compatibility.

### Pointing at your own counter

Vite reads `VITE_MIDEN_COUNTER_ADDRESS` when the dev server starts or the app builds. Restart Vite or rebuild after changing it in `.env.local`.

| `VITE_MIDEN_COUNTER_ADDRESS` value | Effect |
|---|---|
| unset / commented out (default) | Unconfigured — set a compatible v0.19 deployment. |
| empty string (`VITE_MIDEN_COUNTER_ADDRESS=`) | Unconfigured — `<Counter>` renders the "address not configured" card while the provider still attempts its initial sync. |
| any account id — hex (`0x…`) or bech32 (`mtst1…`) | Uses your own deployment (resolved via `AccountId.fromHex` / `fromBech32`). |

The slot name in `src/config.ts` must match the counter's storage map. The app can read the previous Rust counter, but it disables increments unless the account exposes both procedure roots from `counter-account.masp`. It checks again before creating or funding the sender.

Use a local v0.19 `project-template` checkout containing `contracts/counter-account/counter_account.masm` and `contracts/increment-note/increment_note.masm`. The previous Rust contract produces different procedure roots. The note calls those procedures by root, so deploy a new public MASM counter with NoAuth and BasicWallet. No address is bundled.

From the directory containing both templates, build and test the pair with the pinned Rust host.

```bash
(
  cd project-template &&
  cargo run --release --locked --bin assemble &&
  cargo test --release --locked -p integration
) &&
cp project-template/contracts/target/counter-account.masp \
   project-template/contracts/target/increment-note.masp frontend-template/public/packages/ &&
(cd frontend-template && bash .claude/hooks/check-artifacts.sh && yarn test && yarn build)
```

Follow the deployment instructions in the same `project-template` checkout. Set `VITE_MIDEN_COUNTER_ADDRESS` in `.env.local` to the new account ID on the configured network. The hook checks presence and size. Verify the pair with the installed SDK before using it on a network.

To verify a public Testnet increment with [Miden Verify 0.9.0](https://github.com/walnuthq/miden-verify/releases/tag/v0.9.0), set `NOTE_ID` to the output note ID from the publish transaction. Run this command from the matching `project-template` checkout so the verifier can read both the note and account sources.

```bash
miden-verify "$NOTE_ID" --network-id mtst --project-path contracts --entrypoint increment-note
```

## Key Dependencies

| Package | Version pin | Purpose |
|---------|-------------|---------|
| `@miden-sdk/react` | `0.19.1` | React hooks for Miden (useAccount, useSyncState, useMiden, useMidenClient, useTransaction, …) |
| `@miden-sdk/miden-sdk` | `0.19.1` | Core SDK types (Note, NoteScript, AccountId, Word, Felt, …) |
| `@miden-sdk/vite-plugin` | `0.19.1` | Vite plugin that handles WASM loading, top-level await, and COOP/COEP |
| `@miden-sdk/miden-wallet-adapter-react` | `0.19.1` | React context and hooks for Bread |
| `@miden-sdk/miden-wallet-adapter-base` | `0.19.1` | Wallet adapter types and network configuration |
| `@miden-sdk/miden-wallet-adapter-miden` | `0.19.1` | Bread adapter for the wallet-managed mini-app |
| `@miden-sdk/create` | `0.19.1` | Syncs SDK guidance into `.claude/skills/` on install |

## Configuration

SDK settings can be overridden via environment variables (see `.env.example`):

```bash
VITE_MIDEN_RPC_URL=testnet   # "devnet" | "testnet" | "localhost" | custom URL
VITE_MIDEN_PROVER=testnet    # "devnet" | "testnet" | "local" | custom URL
VITE_MIDEN_FAUCET_URL=https://faucet-api.testnet.miden.io
```

Use RPC, prover and note transport services for the same v0.19 network. Custom RPCs require a faucet that distributes that network's fee asset. For private-note applications, set the matching `noteTransportUrl` in `MidenProvider`'s config (`src/providers.tsx`).

On networks enforcing account registration, the helper reports the new account ID before requesting funding or proving. Obtain an invitation and register that account using `client.registerAccount(accountId, invitationCode)` under `runExclusive` after syncing, then retry. Existing on-chain accounts do not need registration.

### Upgrading an existing browser profile

Back up local keys and any private state with the original SDK before upgrading. Close other tabs using this client. Use the same browser profile, origin (including port), network and store name to reopen the existing store.

- The v0.19.1 Web SDK upgrades **stable v0.17 and v0.18 stores** in place on open. It keeps accounts, keys and user settings. You can upgrade this template directly from `0.17.1`. The counter reuses the sender ID under `counter:sender:rc7` and funding note IDs under `counter:funding:<accountId>`.
- The SDK's one-time schema upgrade **clears all data, including local keys**, in stores without a client version or stamped before `0.17.0`. This includes `0.17.0` release candidates. A newer unsupported schema is refused without deletion. See the [SDK store migrations](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/idxdb-store/src/ts/schema.ts).
- Leave `VITE_MIDEN_STORE_NAME` unset or empty to keep the SDK's network default. Set a stable, unique name per workspace and network for isolation, including after a chain reset. The local provider passes it as `storeName`. Changing it opens another database without moving data. Restore the old name to reopen the original. Use one client per store.
- Avoid `clearMidenStorage` and `migrateStorage` for upgrades. Both can delete every IndexedDB database whose name starts with `MidenClientDB_` on this origin. The [Bread mini-app](docs/mini-app-starter.md) keeps its own request journal in `localStorage`. Preserve unresolved requests across upgrades.

## Verification

Automated gates that must all stay green:

```bash
yarn typecheck
yarn lint
yarn test
yarn build                # builds both entries
yarn playwright install chromium  # once per Playwright version
yarn test:browser         # Chromium, with a controlled injected wallet
```

The configured Claude PostToolUse hooks run typecheck, affected tests, and the full test/build suite after Edit/Write operations.

Browser-level verification (render correctness, no console errors, wallet popup, E2E increment) can be done with either:
- **Playwright MCP** for headless render / console checks
- **Claude in Chrome** (via the `/chrome` command) to exercise the Bread extension

## Implementation Notes

### Client execution and signing

`MidenProvider` stays outside `MidenFiSignerProvider`, so its local keystore initializes immediately and the counter works without a connected wallet. Putting the signer outside it gates client initialization on wallet connection.

The provider keeps `useWorker: false` so imported counter state and transaction application share one client. Remote proving keeps proof generation off the main thread. SDK mutation hooks own their locks. The template wraps direct client sequences and `useWaitForCommit` in `runExclusive`. New private senders use the SDK's default Falcon authentication.

### Transaction confirmation and funding

After publishing, the frontend waits for commitment and polls for its exact note ID every `NETWORK_POLL_INTERVAL_MS` (2.5 s), bounded by `NETWORK_POLL_TIMEOUT_MS` (60 s). After consumption commits, it syncs and reads the confirmed count. Fee-enabled transactions also produce a fee note, so the increment note is matched by ID rather than output position.

The standalone `MidenClient` offers `accounts.requestFundingNote` and `accounts.fundAccount`. React's `useMidenClient()` returns the lower-level `WasmWebClient`, so the counter keeps `fundAccounts` in `src/lib/funding.ts`. It preserves known funding note IDs and checks the SDK's consumption record on retries. If the faucet HTTP response fails, it syncs again to find an issued P2ID fee note; later attempts also check existing funding before requesting more tokens. `useMint` executes a faucet account and does not replace the public faucet HTTP request.

## AI Developer Experience

SDK skills are installed from the pinned npm packages into `.claude/skills/` by `yarn install` (`miden-skills sync`). To refresh the ten generated skills or check for sync errors, run `yarn miden-skills sync`. See [AGENTS.md](./AGENTS.md) for this template's configuration and increment flow; it takes precedence over generic examples in the packaged skills.

The committed `miden-concepts` skill follows the [agent-tools protocol guide](https://github.com/0xMiden/agent-tools/blob/main/skills/miden-concepts/SKILL.md) for v0.19, with links to the related upstream skills.
