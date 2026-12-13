import { useState } from 'react'

interface PasswordFieldProps {
  id: string
  autoComplete: 'current-password' | 'new-password'
  disabled: boolean
  minimumLength?: number
  pattern?: string
  hint?: string
}

function PasswordField({
  id,
  autoComplete,
  disabled,
  minimumLength,
  pattern,
  hint,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div>
      <label className="mb-1 block text-sm font-medium" htmlFor={id}>
        Password
      </label>
      <div className="flex gap-2">
        <input
          autoComplete={autoComplete}
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          disabled={disabled}
          id={id}
          maxLength={128}
          minLength={minimumLength}
          name="password"
          pattern={pattern}
          required
          type={isVisible ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          aria-controls={id}
          aria-pressed={isVisible}
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          disabled={disabled}
          onClick={() => setIsVisible((visible) => !visible)}
          type="button"
        >
          {isVisible ? 'Hide password' : 'Show password'}
        </button>
      </div>
      {hint ? (
        <p className="mt-1 text-sm text-stone-600" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export default PasswordField
