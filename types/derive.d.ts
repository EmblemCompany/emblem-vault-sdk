export declare const deriveSolanaFromMnemonic: (phrase: string) => {
    address: string;
    secretKey: string;
    path: string;
    coin: string;
};
declare global {
    interface Window {
        bitcoin: any;
    }
}
export declare const generateTaprootAddressFromMnemonic: (phrase: string) => Promise<{
    p2tr: any;
    tweakedSigner: import("bip32/types/bip32").Signer;
    pubKey: Buffer<ArrayBuffer>;
    path: string;
    coin: string;
}>;
export declare const getPsbtTxnSize: (phrase: string, psbtBase64: string) => any;
