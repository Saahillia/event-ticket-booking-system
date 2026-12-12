import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import AppNavigation from '../AppNavigation'
import LoginForm from './LoginForm'
import RegisterForm from './RegisterForm'
import { login, register } from './auth.api'
import type { AuthCredentials } from './auth.types'
import { useSession } from './session-context'

interface AuthPageProps {
  mode: 'login' | 'register'
}

export default function AuthPage({ mode }: AuthPageProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string>()
  const { startSession } = useSession()
  const navigate = useNavigate()
  const isLogin = mode === 'login'

  async function submit(credentials: AuthCredentials) {
    setIsSubmitting(true)
    setError(undefined)
    try {
      const session = await (isLogin ? login(credentials) : register(credentials))
      startSession(session)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to authenticate. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-[#f7f4ec] px-5 pb-12 text-stone-950 sm:px-8">
      <div className="mx-auto max-w-7xl py-5 lg:py-8">
        <AppNavigation />
        <div className="mx-auto mt-10 max-w-md rounded-3xl border border-emerald-950/10 bg-white/85 p-6 shadow-xl shadow-emerald-950/5 sm:p-9">
          {isLogin ? (
            <LoginForm error={error} isSubmitting={isSubmitting} onSubmit={submit} />
          ) : (
            <RegisterForm error={error} isSubmitting={isSubmitting} onSubmit={submit} />
          )}
          <p className="mt-6 text-center text-sm text-stone-600">
            {isLogin ? "Don't have an account? " : 'Already have an account? '}
            <Link
              className="font-semibold text-emerald-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-800"
              to={isLogin ? '/register' : '/login'}
            >
              {isLogin ? 'Create an account' : 'Sign in'}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
