import { requestClaimKeys } from '../src/claim-keys';

const BASE = 'https://v2.example';
const MESSAGE = 'Emblem Vault: release the keys for vault 42\nNonce: ' + 'ab'.repeat(16) + '\nExpires: 2026-12-14T20:05:00.000Z';

function mockFetch(responses: any[]) {
    const calls: any[] = [];
    (global as any).fetch = jest.fn(async (url: string, opts: any) => {
        calls.push({ url, body: opts.body ? JSON.parse(opts.body) : null, headers: opts.headers });
        return { json: async () => responses.shift() };
    });
    return calls;
}

describe('requestClaimKeys (claim step 2)', () => {
    it('signs the challenge message and returns jwt + ciphertext', async () => {
        const calls = mockFetch([
            { success: true, message: MESSAGE, nonce: 'ab'.repeat(16) },
            { success: true, tokenId: '42', jwt: 'a.b.c', ciphertextV2: 'U2F', addresses: [] },
        ]);
        const signed: string[] = [];
        const res = await requestClaimKeys(BASE, 'key', '42', 1, async (m) => { signed.push(m); return '0xsig'; });
        expect(signed).toEqual([MESSAGE]);
        expect(calls[0].url).toBe(`${BASE}/claim-keys/challenge`);
        expect(calls[0].body).toEqual({ tokenId: '42' });
        expect(calls[1].url).toBe(`${BASE}/claim-keys`);
        expect(calls[1].body).toEqual({ tokenId: '42', message: MESSAGE, signature: '0xsig', chainId: '1' });
        expect(calls[1].headers['x-api-key']).toBe('key');
        expect(res.jwt).toBe('a.b.c');
        expect(res.ciphertextV2).toBe('U2F');
    });

    it('never signs when the challenge is refused (maintenance)', async () => {
        mockFetch([{ success: false, maintenance: true, msg: 'Claims are temporarily unavailable' }]);
        const sign = jest.fn();
        await expect(requestClaimKeys(BASE, 'key', '42', 1, sign)).rejects.toThrow('Claims are temporarily unavailable');
        expect(sign).not.toHaveBeenCalled();
    });

    it('surfaces the server refusal reason', async () => {
        mockFetch([
            { success: true, message: MESSAGE },
            { success: false, error: 'not_claimer' },
        ]);
        await expect(requestClaimKeys(BASE, 'key', '42', 1, async () => '0xsig')).rejects.toThrow('not_claimer');
    });
});
