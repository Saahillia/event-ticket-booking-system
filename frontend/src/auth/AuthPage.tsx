import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import AppNavigation from '../AppNavigation'
import LoginForm from './LoginForm'
import RegisterForm from './RegisterForm'
import { login, register } from './auth.api'
import type { AuthCredentials } from './auth.types'
import { useSession } from './session-context'
import AppFooter from '../AppFooter'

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
      navigate(session.user.role === 'ADMIN' ? '/admin/events' : '/', {
        replace: true,
      })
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
    <main className="min-h-screen bg-[#f7f4ec] px-5 pb-8 text-stone-950 sm:px-8">
      <div className="mx-auto max-w-7xl py-5 lg:py-8">
        <AppNavigation />
        <div className="mx-auto mt-8 grid max-w-5xl overflow-hidden rounded-[2rem] border border-emerald-950/10 bg-white shadow-2xl shadow-emerald-950/10 md:grid-cols-[0.9fr_1.1fr]">
          <section className="auth-story-panel relative isolate flex min-h-72 flex-col justify-between overflow-hidden p-7 text-white sm:p-10 md:min-h-[36rem]">
            <div aria-hidden="true" className="absolute inset-0 -z-10" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">
                {isLogin ? 'Welcome back' : 'Your next story starts here'}
              </p>
              <p className="mt-5 max-w-md font-serif text-4xl font-semibold leading-tight sm:text-5xl">
                {isLogin ? 'The good nights remember you.' : 'Make a little room for wonder.'}
              </p>
              <p className="mt-5 max-w-sm leading-7 text-emerald-50/80">
                Find live music, sport, theatre, and ideas worth leaving home for.
              </p>
            </div>
            <p className="mt-12 border-t border-white/20 pt-5 text-sm text-emerald-50/75">
              Clear INR prices · Reservations in India Standard Time
            </p>
          </section>
          <section className="p-6 sm:p-10 lg:p-12">
            <div className="mx-auto max-w-md">
              {isLogin ? (
                <LoginForm error={error} isSubmitting={isSubmitting} onSubmit={submit} />
              ) : (
                <RegisterForm error={error} isSubmitting={isSubmitting} onSubmit={submit} />
              )}
              <p className="mt-7 text-center text-sm text-stone-600">
                {isLogin ? "Don't have an account? " : 'Already have an account? '}
                <Link
                  className="font-bold text-emerald-900 underline decoration-amber-500 decoration-2 underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-800"
                  to={isLogin ? '/register' : '/login'}
                >
                  {isLogin ? 'Create an account' : 'Sign in'}
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
      <div className="mx-auto max-w-7xl">
        <AppFooter />
      </div>
    </main>
  )
}
