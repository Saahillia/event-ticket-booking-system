const PAST_EVENTS = [
  {
    name: "Jaipur Literature Festival 2026",
    date: "15–19 January 2026",
    city: "Jaipur",
    summary:
      "A conversation captured during the festival’s 19th edition at Hotel Clarks Amer.",
    image: "/images/past-events/jaipur-literature-festival-2026.jpg",
    alt: "A festival speaker at Jaipur Literature Festival 2026",
    photographer: "Vikas Tanwar",
    photoSource:
      "https://commons.wikimedia.org/wiki/File:Priyambada_Jayakumar_Jaipur_Literature_Festival_2026.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    eventSource: "https://www.youtube.com/watch?v=TfcyDsHRmQY",
  },
  {
    name: "Tata Mumbai Marathon 2024",
    date: "21 January 2024",
    city: "Mumbai",
    summary:
      "Runners share the road through Mumbai in this official race-day edition.",
    image: "/images/past-events/tata-mumbai-marathon-2024.jpg",
    alt: "Runners at the Tata Mumbai Marathon 2024",
    photographer: "Rudolph A. Furtado",
    photoSource:
      "https://commons.wikimedia.org/wiki/File:Amateur_Runners_in_Tata_Mumbai_Marathon_2024.jpg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    eventSource:
      "https://tatamumbaimarathon.procam.in/news-media/latest-news/lemi-retains-the-crown-while-aberash-clinches-the-women-s-title-at-the-tata-mumbai-marathon-2024",
  },
];

export default function PastEventsShowcase() {
  return (
    <section
      aria-labelledby="past-events-title"
      className="mt-16 border-t border-emerald-950/10 pt-12"
    >
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">
            The good times archive
          </p>
          <h2
            className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl"
            id="past-events-title"
          >
            Moments worth keeping
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600 sm:text-base">
            Real photographs from past public events, credited to their
            photographers. These stories are for looking back; they cannot be
            booked here.
          </p>
        </div>
        <span className="rounded-full border border-emerald-950/10 bg-white/70 px-4 py-2 text-xs font-semibold text-stone-600">
          Past events · photo credits included
        </span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {PAST_EVENTS.map((event) => (
          <article
            aria-label={event.name}
            className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm"
            key={event.name}
          >
            <div className="relative h-72 overflow-hidden bg-stone-100 sm:h-80">
              <img
                alt={event.alt}
                className="h-full w-full object-cover object-center"
                height="800"
                loading="lazy"
                src={event.image}
                width="1200"
              />
              <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-emerald-950 shadow-sm">
                Past event · not bookable
              </span>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-emerald-800">
                {event.city} · {event.date}
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-stone-950">
                {event.name}
              </h3>
              <p className="mt-2 text-sm leading-6 text-stone-600">
                {event.summary}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 text-xs text-stone-600">
                <p>
                  Photo by{" "}
                  <span className="font-semibold text-stone-800">
                    {event.photographer}
                  </span>
                </p>
                <a
                  className="font-semibold text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                  href={event.photoSource}
                  rel="noreferrer"
                  target="_blank"
                >
                  Photo source ↗
                </a>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs">
                <a
                  className="font-semibold text-stone-700 underline underline-offset-4 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                  href={event.licenseUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  {event.license}
                </a>
                <a
                  className="font-semibold text-stone-700 underline underline-offset-4 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                  href={event.eventSource}
                  rel="noreferrer"
                  target="_blank"
                >
                  Event story ↗
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
