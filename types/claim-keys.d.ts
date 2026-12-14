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
export declare function requestClaimKeys(baseUrl: string, apiKey: string, tokenId: string, chainId: number | string, signMessage: SignMessage, callback?: ProgressCallback | null): Promise<ClaimKeysResponse>;
