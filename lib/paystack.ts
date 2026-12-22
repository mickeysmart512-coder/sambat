import crypto from 'crypto';

const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export function getPaystackSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) {
    throw new Error('PAYSTACK_SECRET_KEY is not configured.');
  }
  return key;
}

export type PaystackInitializeInput = {
  email: string;
  amountNaira: number;
  currency?: string;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
};

export type PaystackInitializeResponse = {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
};

export async function initializePaystackTransaction(
  input: PaystackInitializeInput
): Promise<PaystackInitializeResponse> {
  const secretKey = getPaystackSecretKey();
  const amountKobo = Math.round(Number(input.amountNaira) * 100);
  if (!Number.isFinite(amountKobo) || amountKobo <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      amount: amountKobo,
      currency: (input.currency || 'NGN').toUpperCase(),
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata || {},
    }),
  });

  const payload = await response.json();
  if (!response.ok || !payload?.status || !payload?.data?.authorization_url) {
    throw new Error(payload?.message || 'Unable to initialize Paystack checkout.');
  }

  return {
    authorizationUrl: payload.data.authorization_url,
    accessCode: payload.data.access_code,
    reference: payload.data.reference,
  };
}

export type PaystackVerificationData = {
  id: number;
  status: string;
  reference: string;
  amount: number; // in kobo
  currency: string;
  paid_at?: string;
  channel?: string;
  gateway_response?: string;
  customer?: { email?: string };
  metadata?: Record<string, unknown>;
};

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerificationData> {
  const secretKey = getPaystackSecretKey();
  const safeRef = encodeURIComponent(reference.trim());

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${safeRef}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
    cache: 'no-store',
  });

  const payload = await response.json();
  if (!response.ok || !payload?.status || !payload?.data) {
    throw new Error(payload?.message || 'Paystack transaction verification failed.');
  }

  return payload.data as PaystackVerificationData;
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) return false;

  const expected = crypto
    .createHmac('sha512', secretKey)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf8');

  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
