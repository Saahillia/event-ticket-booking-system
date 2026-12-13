import { Link } from 'react-router'
import AppNavigation from './AppNavigation'

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#f7f4ec] px-5 py-5 text-stone-950 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <AppNavigation />
        <section className="mx-auto max-w-xl py-20 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-800">
            404
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Page not found</h1>
          <p className="mt-4 text-stone-600">
            That page does not exist. You can return to event discovery.
          </p>
          <Link
            className="mt-8 inline-flex rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            to="/"
          >
            Browse events
          </Link>
        </section>
      </div>
    </main>
  )
}
