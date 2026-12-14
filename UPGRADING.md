# Upgrading the claim process (SDK 2.14.0)

Claim **step 2** (key reveal) works differently from 2.14.0 on. Step 1, the on-chain claim or burn, hasn't changed.

## What changed and why

| | Before (≤ 2.13) | From 2.14.0 |
|---|---|---|
| What the wallet signs | The fixed message `Claim: <tokenId or serial>` | A **single-use challenge** from the API, valid for 5 minutes |
| Who it's sent to | tor-us `/sign` (`TORUS_SIGNER_API`), directly | v2 `POST /claim-keys` (`baseUrl`) |
| What comes back | A JWT or the key, depending on version | `{ jwt, ciphertextV2, addresses }`, only for the wallet that claimed the vault (or created it, if it was never minted) |
| Where `ciphertextV2` comes from | Vault metadata (`fetchMetadata`) | The `/claim-keys` response. **Metadata no longer carries it.** |
| Where the key is made | Torus nodes (`@toruslabs/torus.js` 6) | Torus nodes, in your app (`@toruslabs/torus.js` 19). The key never passes through Emblem's servers |

The old signature never changed, so anyone who saw it once could replay it forever. tor-us `/sign` is closed, so code on the old path now fails.

## If you use the SDK's claim methods

Upgrade to `emblem-vault-sdk@^2.14.0`. **No code changes are needed** for:

- `performClaimChainWithClient(client, tokenId, chainId, callback)`
- `performClaimChain(web3, tokenId, serialNumber, callback)` (`serialNumber` is now ignored)

The user is now asked to sign the challenge text (it starts with `Emblem Vault: release the keys for vault …`), not `Claim: …`. Update any UI copy that tells users what they'll sign.

## If you called the step-2 building blocks yourself

```js
// Before (no longer works)
const sig = await signer.signMessage(`Claim: ${tokenId}`);
const jwt = await sdk.requestRemoteClaimToken(web3, tokenId, sig);  // tor-us /sign
const dkeys = await sdk.requestRemoteKey(tokenId, jwt);
const keys = await sdk.decryptVaultKeys(tokenId, dkeys);             // read ciphertextV2 from metadata

// After
const claimKeys = await sdk.requestClaimKeys(web3, tokenId);         // challenge -> sign -> /claim-keys
const dkeys = await sdk.requestRemoteKey(tokenId, claimKeys);        // Torus nodes, with claimKeys.jwt
const keys = await sdk.decryptVaultKeys(tokenId, dkeys, null, claimKeys); // ciphertextV2 from claimKeys
```

Without web3, use the standalone helper with any signer:

```js
import { requestClaimKeys } from 'emblem-vault-sdk/dist/claim-keys';
import { getTorusKeys, decryptKeys } from 'emblem-vault-sdk/dist/utils';

const claimKeys = await requestClaimKeys(baseUrl, apiKey, tokenId, chainId, (m) => signer.signMessage(m));
const dkeys = await getTorusKeys(tokenId, claimKeys.jwt);            // { privateKey: { privKey } }
const payload = await decryptKeys(claimKeys.ciphertextV2, dkeys, claimKeys.addresses); // { phrase, values, ... }
```

`requestRemoteClaimToken` is deprecated and calls a closed endpoint, so remove it.

## If you talk to the API directly (no SDK)

1. `POST {v2}/claim-keys/challenge` with `{ "tokenId": "<id>" }` returns `{ success, message, nonce, expiresAt }`.
2. Have the claimer's wallet `personal_sign` the exact `message`. Don't change it.
3. `POST {v2}/claim-keys` with `{ "tokenId", "message", "signature", "chainId" }` returns `{ success, jwt, verifier: "tor-us-signer-vercel", verifierId: tokenId, ciphertextV2, addresses }`.
4. Get the key from the Torus nodes with `@toruslabs/torus.js` 19 and `@toruslabs/fetch-node-details` 17, on network `mainnet` (the legacy network, **not** `sapphire_mainnet`). Pass `retrieveShares({ endpoints, indexes, verifier, verifierParams: { verifier_id: tokenId }, idToken: jwt, nodePubkeys, checkCommitment: true })`. The key is `finalKeyData.privKey`, 64 hex characters with no `0x`.
5. Decrypt: `CryptoJS.AES.decrypt(ciphertextV2, key)`, which gives JSON with `phrase`.

Each challenge works **once**. To retry, request a new challenge.

### Error responses

| Status / `error` | Meaning |
|---|---|
| 503 `maintenance: true` | Claims are paused. Show `msg` |
| 400 `invalid_message` | The message isn't the issued challenge, or it's for another vault |
| 401 `challenge_expired`, `challenge_used_or_unknown` | Request a new challenge |
| 401 `invalid_signature` | The signature didn't recover |
| 403 `not_claimer`, `vault_not_claimed` | This wallet didn't claim the vault, or the vault is still held. Run step 1 first |
| 404 `vault_not_found`, 409 `no_vault_keys` / `vault_moving` | Vault state problem |
| 502 `key_service_failed` | Temporary error; retry with a new challenge |

## Dependency notes

- `@toruslabs/torus.js` ^19 and `@toruslabs/fetch-node-details` ^17 replace 6.x and 8.x. The old positional `retrieveShares(endpoints, indexes, verifier, params, idToken)` call no longer works on the network.
- These packages ship ES modules. Webpack/Next and esbuild handle them. Browserify doesn't, so the SDK's own `dist/bundle.js` is now built with esbuild (`npm run bundle`).
