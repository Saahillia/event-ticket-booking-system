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
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">
        Start with a good plan
      </p>
      <h1 className="mb-7 font-serif text-4xl font-semibold tracking-tight" id="register-title">
        Create your account
      </h1>
      <form aria-busy={isSubmitting} className="space-y-5" onSubmit={handleSubmit}>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="register-email">
            Email address
          </label>
          <input
            autoComplete="email"
            className="w-full rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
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
          className="w-full rounded-xl bg-amber-300 px-5 py-3.5 font-bold text-emerald-950 shadow-lg shadow-emerald-950/10 transition hover:-translate-y-0.5 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60"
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
