#!/usr/bin/env node
/**
 * Generates a fresh Ed25519 keypair for PASETO v4.public signing.
 * Run once per environment (DEV / UAT / PROD each get their OWN keypair —
 * never reuse a keypair across environments).
 *
 * Usage:
 *   node scripts/generate-paseto-keys.js
 *
 * Copy the printed values into that environment's secret store
 * (GitHub Environment secrets / Doppler / AWS Secrets Manager, etc.)
 * as PASETO_PRIVATE_KEY and PASETO_PUBLIC_KEY.
 */
const { generateKeyPairSync } = require('crypto');

const { publicKey, privateKey } = generateKeyPairSync('ed25519');

const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' });

console.log('PASETO_PRIVATE_KEY=' + Buffer.from(privatePem).toString('base64'));
console.log('PASETO_PUBLIC_KEY=' + Buffer.from(publicPem).toString('base64'));
console.log('');
console.log('Keep the private key in your backend secret store. Never commit it, never send it to the frontend.');
