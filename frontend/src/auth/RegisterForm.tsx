import type { FormEvent } from 'react'
import type { AuthFormProps } from './auth.types'
import PasswordField from './PasswordField'

function RegisterForm({
  onSubmit,
  isSubmitting = false,
  error,
}: AuthFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = formData.get('email')
    const password = formData.get('password')

    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new Error('The registration form is missing a credential field.')
    }

    onSubmit({ email, password })
  }

  return (
    <section aria-labelledby="register-title" className="mx-auto w-full max-w-md">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight" id="register-title">
        Create your account
      </h1>
      <form aria-busy={isSubmitting} className="space-y-5" onSubmit={handleSubmit}>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="register-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            disabled={isSubmitting}
            id="register-email"
            maxLength={254}
            name="email"
            required
            type="email"
          />
        </div>
        <PasswordField
          autoComplete="new-password"
          disabled={isSubmitting}
          hint="Use at least 8 characters, including a letter and a number."
          id="register-password"
          minimumLength={8}
          pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,128}"
        />
        {error ? (
          <p aria-live="assertive" className="text-sm text-red-800" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="w-full rounded-md bg-emerald-900 px-4 py-2 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </section>
  )
}

export default RegisterForm
