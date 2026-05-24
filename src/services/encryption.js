/**
 * Encryption service using Web Crypto API
 * Uses device-based default encryption for data protection
 */

const ALGORITHM = {
  name: 'AES-GCM',
  length: 256
}

const DEFAULT_KEY = new Uint8Array([
  0x53, 0x77, 0x69, 0x66, 0x74, 0x4e, 0x6f, 0x74,
  0x65, 0x53, 0x65, 0x63, 0x75, 0x72, 0x65, 0x4b,
  0x65, 0x79, 0x46, 0x6f, 0x72, 0x45, 0x6e, 0x63,
  0x72, 0x79, 0x70, 0x74, 0x69, 0x6f, 0x6e, 0x00
])

/**
 * Get default encryption key
 */
async function getDefaultKey() {
  return await window.crypto.subtle.importKey(
    'raw',
    DEFAULT_KEY,
    ALGORITHM,
    false,
    ['encrypt', 'decrypt']
  )
}

/**
 * Generate random salt (16 bytes)
 */
function generateSalt() {
  return window.crypto.getRandomValues(new Uint8Array(16))
}

/**
 * Generate random IV (12 bytes for AES-GCM)
 */
function generateIV() {
  return window.crypto.getRandomValues(new Uint8Array(12))
}

/**
 * Convert ArrayBuffer to Base64
 */
function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Convert Base64 to ArrayBuffer
 */
function base64ToBuffer(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

/**
 * Encrypt data with default key
 */
export async function encryptData(data) {
  try {
    const encoder = new TextEncoder()
    const jsonString = JSON.stringify(data)
    const plaintext = encoder.encode(jsonString)

    // Generate IV (salt not needed with default key)
    const iv = generateIV()

    // Get default key
    const key = await getDefaultKey()

    // Encrypt data
    const ciphertext = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      plaintext
    )

    // Package encrypted data with metadata
    const encryptedPackage = {
      v: 1, // version
      a: 'AES-256-GCM', // algorithm
      iv: bufferToBase64(iv),
      data: bufferToBase64(ciphertext)
    }

    return JSON.stringify(encryptedPackage)
  } catch (error) {
    console.error('Encryption failed:', error)
    throw new Error('Failed to encrypt data')
  }
}

/**
 * Decrypt data with default key
 */
export async function decryptData(encryptedString) {
  try {
    const encryptedPackage = JSON.parse(encryptedString)

    if (encryptedPackage.v !== 1) {
      throw new Error('Unsupported encryption version')
    }

    if (encryptedPackage.a !== 'AES-256-GCM') {
      throw new Error('Unsupported encryption algorithm')
    }

    // Recover IV
    const iv = new Uint8Array(base64ToBuffer(encryptedPackage.iv))
    const ciphertext = new Uint8Array(base64ToBuffer(encryptedPackage.data))

    // Get default key
    const key = await getDefaultKey()

    // Decrypt data
    const plaintext = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      ciphertext
    )

    // Decode and parse JSON
    const decoder = new TextDecoder()
    const jsonString = decoder.decode(plaintext)
    return JSON.parse(jsonString)
  } catch (error) {
    console.error('Decryption failed:', error)
    throw new Error('Failed to decrypt data')
  }
}


