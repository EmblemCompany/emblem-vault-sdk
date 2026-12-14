"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestClaimKeys = requestClaimKeys;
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
const utils_1 = require("./utils");
function requestClaimKeys(baseUrl, apiKey, tokenId, chainId, signMessage, callback) {
    return __awaiter(this, void 0, void 0, function* () {
        callback === null || callback === void 0 ? void 0 : callback('requesting claim challenge');
        const challenge = yield (0, utils_1.fetchData)(`${baseUrl}/claim-keys/challenge`, apiKey, 'POST', { tokenId: String(tokenId) });
        if (!challenge || challenge.success !== true || typeof challenge.message !== 'string') {
            throw new Error(claimKeysError(challenge, 'Failed to get a claim challenge'));
        }
        callback === null || callback === void 0 ? void 0 : callback('signing claim challenge');
        const signature = yield signMessage(challenge.message);
        callback === null || callback === void 0 ? void 0 : callback('requesting vault keys');
        const keys = yield (0, utils_1.fetchData)(`${baseUrl}/claim-keys`, apiKey, 'POST', {
            tokenId: String(tokenId),
            message: challenge.message,
            signature,
            chainId: String(chainId),
        });
        if (!keys || keys.success !== true || typeof keys.jwt !== 'string') {
            throw new Error(claimKeysError(keys, 'Failed to get vault keys'));
        }
        return keys;
    });
}
function claimKeysError(res, fallback) {
    if (res && res.maintenance)
        return res.msg || 'Claims are temporarily unavailable due to maintenance.';
    if (res && typeof res.error === 'string')
        return `${fallback}: ${res.error}`;
    return fallback;
}
