function App() {
  return (
    <main className="min-h-screen bg-stone-50 px-6 py-16 text-stone-950 sm:px-10">
      <div className="mx-auto flex min-h-[70vh] max-w-5xl flex-col justify-between">
        <header className="flex items-center justify-between">
          <a className="font-semibold tracking-tight" href="/">
            Event Booking Platform
          </a>
          <span className="rounded-full border border-stone-300 px-3 py-1 text-sm text-stone-600">
            Project foundation
          </span>
        </header>

        <section className="max-w-3xl py-20">
          <p className="mb-5 text-sm font-medium uppercase tracking-[0.2em] text-emerald-800">
            Discover. Book. Experience.
          </p>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight sm:text-7xl">
            Great events start with a good plan.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-stone-600">
            We are building a reliable place to discover upcoming events and
            manage ticket bookings. Event discovery and booking features are
            coming in the next milestones.
          </p>
        </section>

        <footer className="border-t border-stone-200 pt-5 text-sm text-stone-500">
          Built with React, TypeScript, and Tailwind CSS.
        </footer>
      </div>
    </main>
  )
}

export default App
