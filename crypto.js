/**
 * Secure Exam Platform Cryptography Module
 * Implements AES-GCM 256-bit End-to-End Encryption (E2EE) using Web Crypto API.
 * Password-based key derivation uses PBKDF2 with SHA-256 and 100,000 iterations.
 */

const CryptoEngine = (() => {
    // Convert a buffer to a Hex string
    function bufToHex(buffer) {
        return Array.from(new Uint8Array(buffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }

    // Convert a Hex string to a Uint8Array
    function hexToBuf(hex) {
        const bytes = new Uint8Array(hex.length / 2);
        for (let i = 0; i < hex.length; i += 2) {
            bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
        }
        return bytes;
    }

    /**
     * Derives an AES-GCM key from a passphrase and a salt.
     * @param {string} passphrase 
     * @param {Uint8Array} salt 
     * @returns {Promise<CryptoKey>}
     */
    async function deriveKey(passphrase, salt) {
        const encoder = new TextEncoder();
        const passphraseKey = await window.crypto.subtle.importKey(
            "raw",
            encoder.encode(passphrase),
            { name: "PBKDF2" },
            false,
            ["deriveKey"]
        );

        return await window.crypto.subtle.deriveKey(
            {
                name: "PBKDF2",
                salt: salt,
                iterations: 100000,
                hash: "SHA-256"
            },
            passphraseKey,
            { name: "AES-GCM", length: 256 },
            false,
            ["encrypt", "decrypt"]
        );
    }

    /**
     * Encrypts a plaintext string using AES-GCM with a passphrase.
     * @param {string} plaintext 
     * @param {string} passphrase 
     * @returns {Promise<string>} Format: salt_hex:iv_hex:ciphertext_hex
     */
    async function encrypt(plaintext, passphrase) {
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(plaintext);

            // Generate a random 16-byte salt and 12-byte IV (Initialization Vector)
            const salt = window.crypto.getRandomValues(new Uint8Array(16));
            const iv = window.crypto.getRandomValues(new Uint8Array(12));

            // Derive the key
            const key = await deriveKey(passphrase, salt);

            // Encrypt the data
            const ciphertextBuffer = await window.crypto.subtle.encrypt(
                {
                    name: "AES-GCM",
                    iv: iv
                },
                key,
                data
            );

            // Convert to HEX for easy transmission and representation
            const saltHex = bufToHex(salt);
            const ivHex = bufToHex(iv);
            const ciphertextHex = bufToHex(ciphertextBuffer);

            // Pack the components together
            return `${saltHex}:${ivHex}:${ciphertextHex}`;
        } catch (e) {
            console.error("Encryption failed:", e);
            throw new Error("Encryption failed. Check platform crypto compatibility.");
        }
    }

    /**
     * Decrypts a ciphertext pack using AES-GCM and a passphrase.
     * @param {string} encryptedPack Format: salt_hex:iv_hex:ciphertext_hex
     * @param {string} passphrase 
     * @returns {Promise<string>} Decrypted plaintext
     */
    async function decrypt(encryptedPack, passphrase) {
        try {
            const parts = encryptedPack.split(':');
            if (parts.length !== 3) {
                throw new Error("Invalid encrypted format. Expected salt:iv:ciphertext");
            }

            const salt = hexToBuf(parts[0]);
            const iv = hexToBuf(parts[1]);
            const ciphertext = hexToBuf(parts[2]);

            // Derive the key using the exact same salt and iterations
            const key = await deriveKey(passphrase, salt);

            // Decrypt the ciphertext
            const decryptedBuffer = await window.crypto.subtle.decrypt(
                {
                    name: "AES-GCM",
                    iv: iv
                },
                key,
                ciphertext
            );

            // Decode buffer back to plaintext string
            const decoder = new TextDecoder();
            return decoder.decode(decryptedBuffer);
        } catch (e) {
            console.error("Decryption failed:", e);
            throw new Error("Decryption failed. Invalid credentials, wrong passphrase, or tampered payload.");
        }
    }

    return {
        encrypt,
        decrypt
    };
})();

// Export globally for browser environment
window.CryptoEngine = CryptoEngine;
