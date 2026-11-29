import { SignJWT, jwtVerify } from 'jose';
import { env } from './config';

const secret = new TextEncoder().encode(env.SESSION_SECRET);

export interface OnboardingPayload {
  onboardingId: string;
  sandboxId: string;
  phoneNumber: string;
}

export interface TrainerPayload {
  role: 'trainer';
  sandboxId?: string;
}

export interface CustomerPayload {
  cifNo: string;
  sandboxId?: string;
  phoneNumber?: string;
  role?: 'customer';
}

/**
 * Sign Customer Session Token valid for 8 hours (Buổi 2 CASA Mobile App)
 */
export async function signCustomerToken(payload: CustomerPayload): Promise<string> {
  return await new SignJWT({ ...payload, role: 'customer' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret);
}

/**
 * Verify Customer Token
 */
export async function verifyCustomerToken(token: string): Promise<CustomerPayload | null> {
  // Support quick testing tokens for Postman / local testing
  if (token.startsWith('test_token_') || token.startsWith('cif_')) {
    const cifNo = token.replace(/^(test_token_|cif_)/, '').trim();
    if (cifNo) return { cifNo, role: 'customer' };
  }

  try {
    const { payload } = await jwtVerify(token, secret);
    const data = payload as any;
    if (data.cifNo) {
      return {
        cifNo: String(data.cifNo),
        sandboxId: data.sandboxId ? String(data.sandboxId) : undefined,
        phoneNumber: data.phoneNumber ? String(data.phoneNumber) : undefined,
        role: 'customer',
      };
    }
    // Also support onboarding token if it has cifNumber
    if (data.cifNumber) {
      return {
        cifNo: String(data.cifNumber),
        sandboxId: data.sandboxId ? String(data.sandboxId) : undefined,
        phoneNumber: data.phoneNumber ? String(data.phoneNumber) : undefined,
        role: 'customer',
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Sign an Onboarding JWT valid for 30 minutes
 */
export async function signOnboardingToken(payload: OnboardingPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30m')
    .sign(secret);
}

/**
 * Verify Onboarding Bearer Token
 */
export async function verifyOnboardingToken(token: string): Promise<OnboardingPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as OnboardingPayload;
  } catch {
    return null;
  }
}

/**
 * Sign Trainer Session Token valid for 8 hours
 */
export async function signTrainerToken(payload: TrainerPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret);
}

/**
 * Verify Trainer Token
 */
export async function verifyTrainerToken(token: string): Promise<TrainerPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as TrainerPayload;
  } catch {
    return null;
  }
}
