// Stable codes only; never render server text, provider details or credentials.
const issues = {
  CUSTOMER_GOOGLE_TOKEN_INVALID: 'AUTH-GOOGLE-TOKEN-INVALID',
  CUSTOMER_AUTH_FAILED: 'AUTH-GOOGLE-AUTH-REJECTED',
  CUSTOMER_SERVICE_UNAVAILABLE: 'AUTH-GOOGLE-SERVICE',
  CUSTOMER_GOOGLE_UNAVAILABLE: 'AUTH-GOOGLE-SERVICE',
  CUSTOMER_AUTH_NOT_CONFIGURED: 'AUTH-GOOGLE-SERVICE',
  CUSTOMER_RATE_LIMITED: 'AUTH-GOOGLE-RATE-LIMIT',
  CUSTOMER_ORIGIN_DENIED: 'AUTH-GOOGLE-ORIGIN',
  CUSTOMER_INPUT_INVALID: 'AUTH-GOOGLE-INPUT',
  CUSTOMER_LOGIN_REQUIRED: 'AUTH-EXCHANGE-SESSION',
  CUSTOMER_IDENTITY_UNAVAILABLE: 'AUTH-GOOGLE-IDENTITY',
  CUSTOMER_SESSION_UNAVAILABLE: 'AUTH-GOOGLE-SESSION',
} as const
export type GoogleExchangeIssue = typeof issues[keyof typeof issues] | 'AUTH-EXCHANGE-SESSION'
export function googleExchangeIssue(code:unknown):GoogleExchangeIssue|undefined{
  if(typeof code!=='string' || !Object.hasOwn(issues,code))return undefined
  return issues[code as keyof typeof issues]
}
