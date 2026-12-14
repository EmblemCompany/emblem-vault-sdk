// Claim step 2 (key release) through serverless-metadata-v2 /claim-keys (2026-12-14).
//
//   1. POST {baseUrl}/claim-keys/challenge {tokenId} -> a single-use message (5 min)
//   2. the claimer signs it (personal_sign)
//   3. POST {baseUrl}/claim-keys {tokenId, message, signature, chainId}
//      -> {jwt, ciphertextV2, addresses}, only for the wallet that claimed the vault
//   4. getTorusKeys(tokenId, jwt) gets the vault key from the Torus nodes, and
//      decryptKeys() decrypts ciphertextV2 locally. The key never leaves the client.
//
// Replaces signing the fixed "Claim: <tokenId>" message and sending it to the tor-us
// /sign endpoint, which could be replayed by anyone who saw the signature once.
import { fetchData } from './utils';
import type { ProgressCallback } from './types';

export interface ClaimKeysResponse {
    success: true;
    tokenId: string;
    jwt: string;
    verifier: string;
    verifierId: string;
    ciphertextV2: string | null;
    ciphertext?: string;
    addresses: unknown;
}

export type SignMessage = (message: string) => Promise<string>;

export async function requestClaimKeys(
    baseUrl: string,
    apiKey: string,
    tokenId: string,
    chainId: number | string,
    signMessage: SignMessage,
    callback?: ProgressCallback | null
): Promise<ClaimKeysResponse> {
    callback?.('requesting claim challenge');
    const challenge = await fetchData(`${baseUrl}/claim-keys/challenge`, apiKey, 'POST', { tokenId: String(tokenId) });
    if (!challenge || challenge.success !== true || typeof challenge.message !== 'string') {
        throw new Error(claimKeysError(challenge, 'Failed to get a claim challenge'));
    }

    callback?.('signing claim challenge');
    const signature = await signMessage(challenge.message);

    callback?.('requesting vault keys');
    const keys = await fetchData(`${baseUrl}/claim-keys`, apiKey, 'POST', {
        tokenId: String(tokenId),
        message: challenge.message,
        signature,
        chainId: String(chainId),
    });
    if (!keys || keys.success !== true || typeof keys.jwt !== 'string') {
        throw new Error(claimKeysError(keys, 'Failed to get vault keys'));
    }
    return keys as ClaimKeysResponse;
}

function claimKeysError(res: any, fallback: string): string {
    if (res && res.maintenance) return res.msg || 'Claims are temporarily unavailable due to maintenance.';
    if (res && typeof res.error === 'string') return `${fallback}: ${res.error}`;
    return fallback;
}
