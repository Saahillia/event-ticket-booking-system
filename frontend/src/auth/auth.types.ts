export interface AuthCredentials {
  email: string
  password: string
}

export interface AuthFormProps {
  onSubmit: (credentials: AuthCredentials) => void
  isSubmitting?: boolean
  error?: string
}
