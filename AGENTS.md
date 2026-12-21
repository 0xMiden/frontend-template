# Miden Frontend App

React 19 + TypeScript + Vite frontend for Miden v0.19. Keep all seven direct `@miden-sdk/*` packages pinned to `0.19.1` together.

## Project Structure

- `src/` — React application source
- `src/components/` — UI components (Counter, AppContent)
- `src/mini-app/` — Independent wallet-managed starter at `/mini-app.html`; see `docs/mini-app-starter.md`
- `e2e/` — Production-browser mini-app checks with controlled injected providers (`yarn test:browser`)
- `src/hooks/` — Custom hooks (useIncrementCounter)
- `src/lib/` — Shared utilities
- `src/__tests__/` — Test infrastructure (mocks, fixtures, patterns)
- `src/components/__tests__/` — Component tests
- `vite.config.ts` — Vite config with midenVitePlugin() from @miden-sdk/vite-plugin
- `vitest.config.ts` — Vitest test runner config
- `package.json` — Dependencies: @miden-sdk/react, @miden-sdk/miden-sdk

## Build, Dev & Test

```
yarn install --frozen-lockfile  # Install and sync the packaged SDK skills
yarn dev             # Start dev server (Vite)
yarn build           # Type check + production build (tsc -b && vite build)
yarn lint            # ESLint
yarn test            # Run all tests once (vitest --run)
yarn test:watch      # Run tests in watch mode (vitest)
yarn test:coverage   # Run tests with coverage report
```

Type checking alone:
```
yarn typecheck
```

## SDK Choice: React SDK Hooks First

The mini-app entry deliberately uses `WalletProvider` + `useWallet`, with Bread owning send execution. Do not mount the counter's `AppProviders` or create an app-owned client for it. Adapter WASM types still load for address validation and output-note decoding. Its journal must be saved before dispatch; preserve unresolved requests and serialize tabs with Web Locks. Tests simulate wallet injection and do not establish native-client or live-chain acceptance. Keep the counter's workflow separate.

ALWAYS prefer `@miden-sdk/react` hooks over low-level `WasmWebClient` methods.
Only use the WASM client directly via `useMidenClient()` for operations not covered by hooks.

### Setup — this template's actual providers (`src/providers.tsx`)
```tsx
import { MidenProvider } from "@miden-sdk/react";
import { AppContent } from "@/components/AppContent";
import { APP_NAME, MIDEN_RPC_URL, MIDEN_PROVER, MIDEN_STORE_NAME } from "@/config";
import { MidenFiSignerProvider } from "@miden-sdk/miden-wallet-adapter-react";
import { WalletAdapterNetwork } from "@miden-sdk/miden-wallet-adapter-base";

const midenConfig = {
  rpcUrl: MIDEN_RPC_URL,
  prover: MIDEN_PROVER,
  storeName: MIDEN_STORE_NAME,
  useWorker: false,
};

<MidenProvider
  config={midenConfig}
  loadingComponent={<div className="loading">Loading Miden WASM...</div>}
>
  <MidenFiSignerProvider
    appName={APP_NAME}
    network={WalletAdapterNetwork.Testnet}
    autoConnect={false}
  >
    <AppContent />
  </MidenFiSignerProvider>
</MidenProvider>
```

Keep the counter's `MidenProvider` outside `MidenFiSignerProvider`. Its local keystore is available without connecting a wallet. The inner signer provider supports the optional connect button. Use `() => connect()` for that button. An ancestor signer instead gates client initialization on connection and selects its own store. Keep the provider config stable across renders.

### Query Hooks
Check each result type for its loading and refresh fields. For example, `useSyncState()` exposes `isSyncing` and `sync`.
```tsx
const { accounts } = useAccounts();           // wallets is @deprecated (mirrors accounts); faucets is @deprecated and always empty — detect faucets per-account from components
const { account, assets, getBalance } = useAccount(accountId);
const { notes, consumableNotes } = useNotes();
const { syncHeight, sync } = useSyncState();
const { assetMetadata } = useAssetMetadata([faucetId]);
```

### Mutation Hooks
`useCreateWallet()` exposes `isCreating`. Transaction hooks such as `useTransaction()` expose `isLoading` and `stage` (`idle → executing → proving → submitting → complete`).
```tsx
const { createWallet } = useCreateWallet();
const { send, stage } = useSend();
const { consume } = useConsume();
const { mint } = useMint();
const { swap } = useSwap();
const { execute } = useTransaction();  // arbitrary tx requests
```

### Token Amounts Are BigInt
```tsx
import { formatAssetAmount, parseAssetAmount } from "@miden-sdk/react";
const display = formatAssetAmount(balance, 8);  // bigint → string
const amount = parseAssetAmount("1.5", 8);       // string → bigint
```

For hook API guidance, read `node_modules/@miden-sdk/react/AGENTS.md` and its packaged `skills/react-sdk-patterns/SKILL.md`; check `dist/index.d.ts` and `dist/index.mjs` for the installed signatures and behavior.

## TDD Workflow

When building features, follow this test-driven cycle:

1. **Write a failing test** for the feature/component
2. **Run tests** — confirm the test fails (red)
3. **Implement** the minimum code to make the test pass
4. **Run tests** — confirm all tests pass (green)
5. **Refactor** if needed, re-run tests
6. Type checking runs automatically after each edit (PostToolUse hook)
7. Affected tests run automatically after each edit (PostToolUse hook)

### Test file conventions
- Component tests: `src/components/__tests__/ComponentName.test.tsx`
- Hook tests: `src/hooks/__tests__/hookName.test.ts`
- Pattern references: `src/__tests__/patterns/` — copy and adapt these

### Writing tests for Miden components
```tsx
// 1. Mock the SDK at module level (always required)
vi.mock("@miden-sdk/react", () => import("@/__tests__/mocks/miden-sdk-react"));

// 2. Import hooks to override per-test
import { useAccounts } from "@miden-sdk/react";

// 3. Override in individual tests
vi.mocked(useAccounts).mockReturnValue({
  accounts: [], wallets: [], faucets: [],
  isLoading: false, error: null, refetch: vi.fn(),
});
```

Use the mock factory in `src/__tests__/mocks/miden-sdk-react.ts`. The `testing-patterns` example omits two fields required in v0.19.1. Local `useMiden()` mocks need `hasSigner: false` and `clientStoreName: null` even for a named local store.

## Verification Sequence

Automated verification runs in layers (each catches different failure classes):

1. **TypeScript type check** (auto, per-edit) — catches type errors immediately
2. **Affected tests** (auto, per-edit) — catches logic regressions from changes
3. **Full test suite + type check + build** (auto, on each edit via PostToolUse) — catches integration issues
4. **Browser verification** (Playwright MCP / Claude in Chrome) — catches "compiles but doesn't work" failures

### Browser verification (when needed)

Two tools are available for browser verification. Use whichever is appropriate:

#### Playwright MCP (visual verification, no wallet)
Configured in `.mcp.json`. Use for checking that the UI renders correctly, no console errors, layout looks right. Cannot interact with the Bread wallet extension.

1. Start dev server: `yarn dev`
2. Use Playwright MCP tools to navigate to `http://localhost:5173`
3. Take a screenshot, check for render errors
4. Check the browser console for errors

#### Claude in Chrome (full verification, with wallet)
Use for wallet-dependent features. Connects to the user's real browser where Bread is installed.

1. Start Claude Code with `claude --chrome` (or run `/chrome` in session)
2. Start dev server: `yarn dev`
3. Navigate to `http://localhost:5173`
4. Interact with wallet connect, transaction flows, etc.

## Contract Artifact Handoff

The frontend fetches both packages at runtime. Check both procedure roots from `counter-account.masp` when reading the count and again before creating or funding a sender. Keep incompatible counters read-only.

### Artifact location
```
public/packages/
├── counter-account.masp    # Counter account component
└── increment-note.masp     # Increment note script
```

### Building artifacts
From the matching MASM `project-template/` checkout with `frontend-template/` alongside it:
```bash
cargo run --release --locked --bin assemble
cargo test --release --locked -p integration
cp contracts/target/counter-account.masp contracts/target/increment-note.masp ../frontend-template/public/packages/
```

### Validate artifacts
```bash
bash .claude/hooks/check-artifacts.sh
```
The hook checks presence and size. Test both packages together with the installed SDK to verify compatibility.

### v0.19 compatibility

Use the v0.19 project-template host and the two MASM sources. The new note calls different procedure roots from the earlier Rust deployment. Replace the two format-7 packages from the same build. Deploy a public counter with NoAuth + BasicWallet and set `VITE_MIDEN_COUNTER_ADDRESS`. No deployment is bundled.

### Local storage and upgrades

- Back up keys and private state first. Keep the same origin, profile, network and store name for upgrades. Leave `VITE_MIDEN_STORE_NAME` unset to reuse the previous network default. For isolated workspaces or a chain reset, set a distinct stable `storeName` per workspace and network. A different name opens another store without copying anything.
- The browser SDK upgrades stable v0.17 and v0.18 stores in place. Its one-time cutover clears stores with no client stamp or a stamp below `0.17.0`, including prereleases of that version. A newer schema is refused without deletion. See [Upgrading an existing browser profile](README.md#upgrading-an-existing-browser-profile).
- Never call `migrateStorage` or `clearMidenStorage` on startup. They can delete every database prefixed `MidenClientDB_` on this origin. Keep one live client per store. Preserve the mini-app's separate `localStorage` journal.

### Failure recovery
- **Missing artifacts**: Build both packages with the commands above
- **Stale artifacts**: Rebuild and re-copy after contract changes
- If deserialization fails at runtime, rebuild both contracts in the matching project-template checkout with its pinned Rust host and lockfile.

## v0.19 Increment Flow

The counter combines **public NoAuth + BasicWallet + the compiled counter component**. NoAuth still pays fees, and BasicWallet is required to receive P2ID funding. This publicly writable demo must only hold test tokens.

1. Restore the local sender from SDK settings or create it with `useCreateWallet`; persist its ID so fee balances survive reloads.
2. Call `fundAccounts` from `src/lib/funding.ts` to sync, read `client.feeFaucetId()` from the protocol configuration and fetch the synced block's verification base fee. `BlockHeader.feeFaucetId()` no longer exists. New accounts must pass `isAccountAllowed` before funding/proving; existing accounts bypass registration. If sender or counter balance is below 256 base-fee units, look for an available P2ID note containing the fee asset before requesting more tokens. Otherwise request public faucet tokens, solve PoW, and validate the delivered note's P2ID script and fee-asset issuer before consuming it. Faucet metadata `id` names its distribution account, not the asset issuer; do not compare it with `client.feeFaucetId()`. Clear a rejected note ID so a corrected faucet configuration can be retried. Preserve known note IDs for retries. Read an existing consumption ID from the SDK before trusting an optimistic balance, and check the resulting balance after commitment.
3. Build the compiled increment note and capture its ID before ownership moves into the request. Build a fee-aware request and publish it with `useTransaction`.
4. Wait for transaction commitment; re-import the public counter and discover the exact increment note by ID.
5. Consume the exact note ID with `useConsume`. Await `useWaitForCommit` before reading and displaying the updated count.

Funding behavior is unit-tested; also verify the complete increment flow on a fee-enabled network. `outputNotes()` includes the fee note on fee-enabled chains; never use output index 0 to identify a user note.

### Retained client configuration

- **`useWorker: false` on `MidenProvider`** (`src/providers.tsx`) keeps imported counter state and transaction application in the same client instance. This was introduced for the v0.16 worker's separate in-memory SMT forests and remains this template's configuration.
- **Remote prover for submits.** `useTransaction` and `useConsume` use the provider's prover configuration, keeping proof generation off the main thread. Use RPC, prover and note transport services for the same v0.19 network. For custom networks using private notes, set the matching `noteTransportUrl` in the provider config too.

On a network enforcing registration, obtain an invitation and call `client.registerAccount(accountId, invitationCode)` under `runExclusive` after syncing. The funding helper reports the new account ID needing registration before requesting tokens or proving.

Use `const { createWallet } = useCreateWallet()` and `await createWallet({ storageMode: "private" })`. Falcon is the default. Keep `counter:sender:rc7` and `counter:funding:<accountId>` in SDK settings to recover funded senders and pending funding notes.

Mutation hooks acquire their own locks. Wrap `waitForCommit(txId, pollOptions)` and sequences of direct client calls in `runExclusive`. Never nest locks.

Keep this template's publish/consume flow simple: do not add a persistent pending-operation state machine or resume UI unless requested. Keep the local sender ID and returned funding note ID in SDK settings. Timeouts do not cancel submissions; recovery of the whole operation across retries or reloads is outside this example's scope.

Keep HTTP and PoW in `src/lib/funding.ts` behind `fundAccounts`. The standalone `MidenClient` has `accounts.fundAccount` and `accounts.requestFundingNote`. The raw `WasmWebClient` from `useMidenClient()` lacks those resources. Avoid opening a second client on the same store. Avoid additional hooks or recovery abstractions. If an HTTP request fails, sync and check for an issued funding note before surfacing the error. Reuse available funding on subsequent attempts, selecting only standard P2ID notes with the chain's fee asset. `useMint` executes the issuer's faucet account; it does not request tokens from the public faucet HTTP API.

Keep bounded polling for the exact funding and increment note IDs. `useWaitForNotes` filters for standard payments and cannot target the compiled increment note. After commitment, sync and read the count directly.

## Critical Pitfalls

Gate components calling `useMidenClient()` on `useMiden().isReady`. The provider can render children before `loadingComponent` appears. Keep SDK calls in order and serialize multi-step operations with `runExclusive`.

**COOP/COEP for multi-threaded WASM**: The SDK's default single-threaded build does not require isolation headers. The `/mt` build uses SharedArrayBuffer and requires `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` in development and production. This template already opts into those headers in `vite.config.ts`.

**Token amounts are bigint, not number**: `send({ amount: 1000 })` will fail. Use `amount: 1000n` or `parseAssetAmount("10", 8)`.

## PM Workflow

For non-developer users building with this template:

1. Clone the repository and run `yarn install`
2. Start Claude Code in the project directory
3. Describe the app you want to build in natural language
4. Claude will implement features using TDD — tests are written first, then code
5. Automated hooks verify correctness at every step
6. Automated hooks run full tests + build after each code edit
7. Review the app in the browser: `yarn dev` → open `http://localhost:5173`
8. If using wallet features, install the Bread browser extension to test

### Known limitations
- **Visual correctness**: Automated tests verify structure and behavior, not visual appearance. Review the app in the browser for styling issues.
- Verify wallet interactions with the Bread extension or app. The mini-app browser tests run the released adapter against a controlled provider.
- **Network-dependent features**: Some features (syncing, transaction submission) require testnet connectivity.

## Miden Skills

Use these skills for SDK APIs; the tutorial-specific configuration and increment flow above take precedence over generic examples.

For Miden-specific guidance, Claude auto-loads these skills when relevant:
- `react-sdk-patterns` — Complete React SDK hook API reference
- `web-client-usage` — Standalone client resources and low-level API boundaries
- `testing-patterns` — Test mock factory, fixtures, and TDD conventions
- `frontend-pitfalls` — All frontend/WASM/browser pitfalls with safe/unsafe examples
- `vite-wasm-setup` — Vite + WASM configuration, deployment headers, troubleshooting
- `signer-integration` — External signer setup (Para, Turnkey, MidenFi)
- `chain-anchored-execution` — Block-bound execution and offline co-signing
- `observability` — Client tracing and metrics
- `wallet-adapter-integration` — Connecting through the MidenFi wallet adapter, its lifecycle and error taxonomy
- `frontend-source-guide` — Source lookup for advanced frontend work
- `miden-concepts` — Miden architecture from a developer perspective

The ten SDK skills come from the installed packages. `yarn install` runs the `prepare` hook. Run `yarn miden-skills sync` to refresh them explicitly. Check `.claude/skills/.miden-skills.json` and compare the copies with the installed packages, since the hook tolerates sync failures. Keep generated skills untracked.

The committed `miden-concepts` skill follows [agent-tools](https://github.com/0xMiden/agent-tools/blob/main/skills/miden-concepts/SKILL.md) for v0.19. Check the installed React types and implementation when an example disagrees. In v0.19.1, `MidenConfig.storeName` is supported for local clients despite the older guidance in `react-sdk-patterns`.

## General Frontend Skills (Recommended)

For general React, TypeScript, and design capabilities, install these official skills alongside our Miden-specific ones:

```bash
# Vercel's React/design skills
git clone https://github.com/vercel-labs/agent-skills.git
# Install: react-best-practices, web-design-guidelines, composition-patterns

# Anthropic's frontend design skill (Claude Code plugin)
# See: https://github.com/anthropics/claude-code/tree/main/plugins/frontend-design
```

## Advanced Development

For complex applications beyond basic hook usage (custom signers, direct WasmWebClient access, advanced note flows):

1. Clone the `0xMiden/web-sdk` repo alongside this project — it holds the React SDK source (`packages/react-sdk/`), web-client (`crates/web-client/`), and the idxdb store (`crates/idxdb-store/`). (miden-client was renamed to `0xMiden/rust-sdk`, the Rust client only.) See the `frontend-source-guide` skill.
2. Use Plan Mode first — Claude explores React SDK source + examples before coding
3. Claude uses sub-agents to explore repos efficiently without filling main context

The basic skills cover ~80% of patterns. Source repos provide the remaining 20% for advanced builders.

<!-- BEGIN:miden-agent-rules -->
## Miden

This project uses the Miden web SDK. Your training data is likely out of date:
Miden is pre-1.0 and its API changes between minor versions.

Before writing or reviewing Miden code, read the version-matched guide that
ships inside the package you are touching:

- `node_modules/@miden-sdk/miden-sdk/AGENTS.md`
- `node_modules/@miden-sdk/miden-wallet-adapter-base/AGENTS.md`
- `node_modules/@miden-sdk/react/AGENTS.md`
- `node_modules/@miden-sdk/vite-plugin/AGENTS.md`

Task-specific skills are synced into `.claude/skills/` on install, and also
ship in each package's `skills/` directory. Read the relevant skill before
implementing, not after.

These files ship in the published tarball, so they describe the exact version
you have installed. The version is in the same directory's `package.json`; if a
guide disagrees with what you expected, the guide is right and your assumption
is stale.
<!-- END:miden-agent-rules -->
