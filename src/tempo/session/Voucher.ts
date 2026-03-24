import { type Address, Signature } from 'ox'
import { SignatureEnvelope } from 'ox/tempo'
import type { Account, Client, Hex } from 'viem'
import {
  compactSignatureToSignature,
  parseCompactSignature,
  parseSignature,
  recoverTypedDataAddress,
  serializeSignature,
} from 'viem'
import { signTypedData } from 'viem/actions'

import * as TempoAddress from '../internal/address.js'
import type { SignedVoucher, Voucher } from './Types.js'

/** Must match the on-chain TempoStreamChannel DOMAIN_SEPARATOR name. */
const DOMAIN_NAME = 'Tempo Stream Channel'
/** Must match the on-chain TempoStreamChannel DOMAIN_SEPARATOR version. */
const DOMAIN_VERSION = '1'

/**
 * EIP-712 domain for voucher signing.
 */
function getVoucherDomain(escrowContract: Address.Address, chainId: number) {
  return {
    name: DOMAIN_NAME,
    version: DOMAIN_VERSION,
    chainId,
    verifyingContract: escrowContract,
  } as const
}

/**
 * EIP-712 types for voucher signing.
 * Matches @tempo/stream-channels/voucher and on-chain VOUCHER_TYPEHASH.
 */
const voucherTypes = {
  Voucher: [
    { name: 'channelId', type: 'bytes32' },
    { name: 'cumulativeAmount', type: 'uint128' },
  ],
} as const

const secp256k1N = BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141')
const secp256k1HalfN = secp256k1N / 2n

/**
 * Sign a voucher with an account.
 */
export async function signVoucher(
  client: Client,
  account: Account,
  message: Voucher,
  escrowContract: Address.Address,
  chainId: number,
  authorizedSigner?: Address.Address | undefined,
): Promise<Hex> {
  const signature = await signTypedData(client, {
    account,
    domain: getVoucherDomain(escrowContract, chainId),
    types: voucherTypes,
    primaryType: 'Voucher',
    message: {
      channelId: message.channelId,
      cumulativeAmount: message.cumulativeAmount,
    },
  })

  // When a separate authorizedSigner is used (e.g. access key), unwrap the
  // keychain envelope — the escrow contract verifies raw ECDSA signatures
  // against authorizedSigner, not keychain-wrapped ones.
  // TODO: when TIP-1020 is implemented, we can remove this.
  if (authorizedSigner) {
    try {
      const envelope = SignatureEnvelope.from(signature as SignatureEnvelope.Serialized)
      if (envelope.type === 'keychain' && envelope.inner.type === 'secp256k1')
        return Signature.toHex(envelope.inner.signature)
    } catch {}
  }

  return signature
}

/**
 * Verify a voucher signature matches the expected signer.
 *
 * Only accepts raw secp256k1 signatures — the escrow contract verifies
 * via ecrecover. Keychain, p256, and webAuthn signatures are rejected.
 */
export async function verifyVoucher(
  escrowContract: Address.Address,
  chainId: number,
  voucher: SignedVoucher,
  expectedSigner: Address.Address,
): Promise<boolean> {
  try {
    const domain = getVoucherDomain(escrowContract, chainId)
    const message = {
      channelId: voucher.channelId,
      cumulativeAmount: voucher.cumulativeAmount,
    }

    // Accept canonical (65-byte) and compact (EIP-2098, 64-byte) secp256k1
    // signatures. Non-secp256k1 envelope formats fail to parse here.
    const parsed = (() => {
      try {
        return parseSignature(voucher.signature)
      } catch {
        return compactSignatureToSignature(parseCompactSignature(voucher.signature))
      }
    })()
    const canonical = serializeSignature(parsed)

    // Reject high-s signatures to avoid ECDSA malleability variants.
    if (BigInt(parsed.s) > secp256k1HalfN) return false

    const signer = await recoverTypedDataAddress({
      domain,
      types: voucherTypes,
      primaryType: 'Voucher',
      message,
      signature: canonical,
    })
    return TempoAddress.isEqual(signer, expectedSigner)
  } catch {
    return false
  }
}

/**
 * Parse a voucher from credential payload.
 */
export function parseVoucherFromPayload(
  channelId: Hex,
  cumulativeAmount: string,
  signature: Hex,
): SignedVoucher {
  return {
    channelId,
    cumulativeAmount: BigInt(cumulativeAmount),
    signature,
  }
}
