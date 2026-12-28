import {
    RecaptchaVerifier,
    signInWithPhoneNumber,
    linkWithPhoneNumber,
    ConfirmationResult,
    User
} from 'firebase/auth';
import { auth } from './firebase';

let confirmationResult: ConfirmationResult | null = null;
let recaptchaVerifier: RecaptchaVerifier | null = null;
let recaptchaInitialized = false;

/**
 * Initialize reCAPTCHA verifier
 */
export async function initRecaptcha(containerId: string): Promise<RecaptchaVerifier | null> {
    if (!auth) {
        console.error('Firebase Auth not configured');
        return null;
    }

    // Check if the DOM element exists
    const container = document.getElementById(containerId);
    if (!container) {
        console.error(`reCAPTCHA container element #${containerId} not found in DOM`);
        return null;
    }

    // Clear any existing verifier
    if (recaptchaVerifier) {
        try {
            recaptchaVerifier.clear();
        } catch (e) {
            // Ignore clear errors
        }
        recaptchaVerifier = null;
        recaptchaInitialized = false;
    }

    try {
        // Create RecaptchaVerifier with the container element
        recaptchaVerifier = new RecaptchaVerifier(auth, container, {
            size: 'invisible',
            callback: () => {
                console.log('reCAPTCHA verified');
            },
            'expired-callback': () => {
                console.log('reCAPTCHA expired');
                recaptchaInitialized = false;
            }
        });

        // Render the reCAPTCHA widget - this is required for invisible reCAPTCHA
        await recaptchaVerifier.render();
        recaptchaInitialized = true;
        console.log('reCAPTCHA initialized successfully');
        return recaptchaVerifier;
    } catch (error) {
        console.error('Failed to initialize reCAPTCHA:', error);
        recaptchaVerifier = null;
        recaptchaInitialized = false;
        return null;
    }
}


/**
 * Check if reCAPTCHA is initialized
 */
export function isRecaptchaReady(): boolean {
    return recaptchaInitialized && recaptchaVerifier !== null;
}

/**
 * Clear reCAPTCHA verifier
 */
export function clearRecaptcha(): void {
    if (recaptchaVerifier) {
        try {
            recaptchaVerifier.clear();
        } catch (e) {
            // Ignore clear errors
        }
        recaptchaVerifier = null;
        recaptchaInitialized = false;
    }
}

/**
 * Send OTP to phone number
 */
export async function sendOTP(
    phoneNumber: string,
    verifier?: RecaptchaVerifier
): Promise<void> {
    if (!auth) {
        throw new Error('Firebase Auth not configured');
    }

    const captcha = verifier || recaptchaVerifier;
    if (!captcha || !recaptchaInitialized) {
        throw new Error('reCAPTCHA not initialized. Please wait and try again.');
    }

    // Ensure phone number has country code (default to India +91)
    const formattedNumber = phoneNumber.startsWith('+')
        ? phoneNumber
        : `+91${phoneNumber.replace(/^0+/, '')}`;

    confirmationResult = await signInWithPhoneNumber(
        auth,
        formattedNumber,
        captcha
    );
}

/**
 * Verify OTP and sign in
 */
export async function verifyOTP(otp: string): Promise<User> {
    if (!confirmationResult) {
        throw new Error('Please request OTP first');
    }

    const result = await confirmationResult.confirm(otp);
    return result.user;
}

/**
 * Get current user
 */
export function getCurrentUser(): User | null {
    return auth?.currentUser || null;
}

/**
 * Get current user ID
 */
export function getCurrentUserId(): string | null {
    return auth?.currentUser?.uid || null;
}

/**
 * Check if user is signed in
 */
export function isUserSignedIn(): boolean {
    return auth?.currentUser !== null;
}

/**
 * Link a phone number to the currently signed-in user
 * Used for India Razorpay enrollment where phone verification is required
 * but the user is already authenticated (e.g., via email/Google)
 */
export async function linkPhoneToCurrentUser(
    phoneNumber: string,
    verifier?: RecaptchaVerifier
): Promise<ConfirmationResult> {
    const currentUser = auth?.currentUser;
    if (!currentUser) throw new Error("No user signed in");

    const verifierToUse = verifier || recaptchaVerifier;
    if (!verifierToUse) throw new Error("reCAPTCHA not initialized");

    // Format phone number — same logic as sendOTP
    const formattedNumber = phoneNumber.startsWith('+')
        ? phoneNumber
        : `+91${phoneNumber.replace(/^0+/, '')}`;

    const result = await linkWithPhoneNumber(currentUser, formattedNumber, verifierToUse);
    confirmationResult = result;  // Store for verifyOTP to use
    return result;
}
