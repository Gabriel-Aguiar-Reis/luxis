export const COGNITO_PORT = 'CognitoPort'

export interface CognitoTokens {
  accessToken: string
  idToken?: string
  refreshToken: string
  /** Validade do access token, em segundos. */
  expiresIn: number
}

export interface CognitoUser {
  sub: string
  email?: string
  confirmed: boolean
}

export interface VerifiedAccessToken {
  sub: string
  email?: string
}

/**
 * Porta do Cognito. Todos os métodos lançam `CognitoError` (ver cognito.errors).
 * O e-mail é o Username do pool.
 */
export interface CognitoPort {
  signUp(
    email: string,
    password: string
  ): Promise<{ userSub: string; confirmed: boolean }>
  confirmSignUp(email: string, code: string): Promise<void>
  resendCode(email: string): Promise<void>
  login(email: string, password: string): Promise<CognitoTokens>
  /**
   * `username` entra no SECRET_HASH: o Cognito exige o Username canônico do
   * usuário no refresh (o `sub`, que é o `username` do access token).
   */
  refresh(refreshToken: string, username: string): Promise<CognitoTokens>
  revokeToken(refreshToken: string): Promise<void>
  globalSignOut(accessToken: string): Promise<void>
  forgotPassword(email: string): Promise<void>
  confirmForgotPassword(
    email: string,
    code: string,
    newPassword: string
  ): Promise<void>
  adminDeleteUser(sub: string): Promise<void>
  adminGetUserBySub(sub: string): Promise<CognitoUser | null>
  adminGetUserByEmail(email: string): Promise<CognitoUser | null>
  /** Valida o access token (assinatura, issuer, token_use, client_id, exp). */
  verifyAccessToken(jwt: string): Promise<VerifiedAccessToken>
}
