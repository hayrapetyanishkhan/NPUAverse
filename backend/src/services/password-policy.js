const passwordPolicyMessage =
  'Password must be 12–128 characters and include a letter, a number, and a symbol.'

export function passwordPolicyError(password) {
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    password.length > 128 ||
    !/\p{L}/u.test(password) ||
    !/\p{N}/u.test(password) ||
    !/[^\p{L}\p{N}\s]/u.test(password)
  ) {
    return passwordPolicyMessage
  }

  return null
}
