/**
 * Secure Authentication Library
 * Handles password hashing, verification, and secure authentication
 */
import bcrypt from 'bcryptjs';

/**
 * Password hashing configuration
 */
const SALT_ROUNDS = 12; // High security salt rounds

/**
 * Hash a password securely with bcrypt
 * @param password Plain text password
 * @returns Promise<string> Hashed password with salt
 */
export const hashPassword = async (password: string): Promise<string> => {
  try {
    // Generate salt and hash password in one step
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    return hashedPassword;
  } catch (error) {
    console.error('❌ Password hashing failed:', error);
    throw new Error('Failed to hash password');
  }
};

/**
 * Verify a password against its hash
 * @param password Plain text password to verify
 * @param hashedPassword Stored hashed password
 * @returns Promise<boolean> True if password matches
 */
export const verifyPassword = async (password: string, hashedPassword: string): Promise<boolean> => {
  try {
    // Validate inputs
    if (!password || typeof password !== 'string' || !hashedPassword || typeof hashedPassword !== 'string') {
      console.error('❌ Password verification failed: missing password or hash');
      return false;
    }
    
    // Ensure both are strings
    const passwordStr = password.trim();
    const hashStr = hashedPassword.trim();
    
    if (!passwordStr || !hashStr) {
      console.error('❌ Password verification failed: empty password or hash after trimming');
      return false;
    }
    
    // Validate hash format (bcrypt hashes start with $2a$, $2b$, or $2y$)
    if (!hashStr.match(/^\$2[aby]\$\d{2}\$/)) {
      console.error('❌ Invalid bcrypt hash format:', hashStr.substring(0, 10) + '...');
      return false;
    }
    
    console.log('🔐 Verifying password with bcrypt...');
    console.log('🔐 Password length:', passwordStr.length);
    console.log('🔐 Hash format:', hashStr.substring(0, 10) + '...');
    
    // Use bcrypt's built-in timing-safe comparison
    const isValid = await bcrypt.compare(passwordStr, hashStr);
    
    console.log('🔐 Bcrypt comparison result:', isValid);
    return isValid;
  } catch (error) {
    console.error('❌ Password verification exception:', error);
    console.error('❌ Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      passwordProvided: !!password,
      hashProvided: !!hashedPassword,
      hashLength: hashedPassword?.length
    });
    return false;
  }
};

/**
 * Generate a secure temporary password
 * @param length Password length (default: 12)
 * @returns string Secure temporary password
 */
export const generateSecurePassword = (length: number = 12): string => {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  
  const allChars = uppercase + lowercase + numbers + symbols;
  
  let password = '';
  
  // Ensure at least one character from each category
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];
  
  // Fill the rest randomly
  for (let i = 4; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
};

/**
 * Validate password strength
 * @param password Password to validate
 * @returns Object with validation results
 */
export const validatePasswordStrength = (password: string): {
  isValid: boolean;
  errors: string[];
  score: number;
} => {
  if (!password || typeof password !== 'string') {
    return {
      isValid: false,
      errors: ['Password is required'],
      score: 0
    };
  }
  
  const errors: string[] = [];
  let score = 0;

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  } else {
    score += 1;
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  } else {
    score += 1;
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  } else {
    score += 1;
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  } else {
    score += 1;
  }

  if (!/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  } else {
    score += 1;
  }

  return {
    isValid: errors.length === 0,
    errors,
    score
  };
};