export const PASSWORD_POLICY_HINT = '12–128 characters, including a letter, a number, and a symbol.'

export const VERIFICATION_CODE_LENGTH = 6

export const CODE_LIFETIME_SECONDS = 5 * 60

export const POLYTECH_EMAIL_DOMAIN = '@polytechnic.am'

export const VALIDATION_MESSAGES = {
  EMAIL_REQUIRED: 'Email is required',
  EMAIL_INVALID: `Email must end with ${POLYTECH_EMAIL_DOMAIN}`,
  PASSWORD_REQUIRED: 'Password is required',
  CONFIRM_PASSWORD_REQUIRED: 'Please confirm your password',
  PASSWORDS_MISMATCH: 'Passwords do not match',
  GROUP_NUMBER_REQUIRED: 'Group number is required',
  DEPARTMENT_REQUIRED: 'Please select at least one department',
  SUBJECTS_REQUIRED: 'Please select at least one subject',
  CODE_INCOMPLETE: 'Please enter the complete 6-digit code',
  CODE_INVALID: 'Invalid verification code',
}

export const validateEmail = (email) => {
  if (!email) return VALIDATION_MESSAGES.EMAIL_REQUIRED
  if (!/^[^\s@]+@polytechnic\.am$/i.test(email.trim())) return VALIDATION_MESSAGES.EMAIL_INVALID
  return ''
}

export const validatePassword = (password) => {
  if (!password) return VALIDATION_MESSAGES.PASSWORD_REQUIRED
  return ''
}

export const validateNewPassword = (password) => {
  if (!password) return VALIDATION_MESSAGES.PASSWORD_REQUIRED
  if (
    password.length < 12 ||
    password.length > 128 ||
    !/\p{L}/u.test(password) ||
    !/\p{N}/u.test(password) ||
    !/[^\p{L}\p{N}\s]/u.test(password)
  ) {
    return `Password must be ${PASSWORD_POLICY_HINT.toLowerCase()}`
  }
  return ''
}
