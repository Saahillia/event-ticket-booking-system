export interface CuratedEventDetails {
  dateLabel: string;
  city: string;
  categoryLabel: string;
  summary: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const CURATED_EVENT_DETAILS: Readonly<
  Record<string, CuratedEventDetails>
> = {
  "DEMO-TMM-27": {
    dateLabel: "17 Jan 2027",
    city: "Mumbai",
    categoryLabel: "Running · sport",
    summary:
      "A city-wide road race with multiple distances. The organizer has not yet published the 2027 start point or race time.",
    sourceLabel: "Tata Mumbai Marathon",
    sourceUrl:
      "https://tatamumbaimarathon.procam.in/race-categories/marathon/faqs",
  },
  "DEMO-JLF-27": {
    dateLabel: "14–18 Jan 2027",
    city: "Jaipur",
    categoryLabel: "Books · culture",
    summary:
      "Five days of conversations, books, ideas, performances, and cultural programming at the festival’s 20th edition.",
    sourceLabel: "Jaipur Literature Festival",
    sourceUrl: "https://twagateway.com/jlf2027/",
  },
  "DEMO-LOLLA-27": {
    dateLabel: "23–24 Jan 2027",
    city: "Mumbai",
    categoryLabel: "Live music",
    summary:
      "Two days of international and homegrown music across four stages at Mahalaxmi Race Course.",
    sourceLabel: "Lollapalooza India",
    sourceUrl: "https://www.lollaindia.com/",
  },
  "DEMO-FOO-INDIA-27": {
    dateLabel: "29 & 31 Jan 2027",
    city: "Bengaluru · Mumbai",
    categoryLabel: "Rock · stadium tour",
    summary:
      "Foo Fighters make their announced India debut with shows in Bengaluru and Mumbai. Check the linked event page for each city's schedule.",
    sourceLabel: "BookMyShow · Foo Fighters India Tour",
    sourceUrl:
      "https://in.bookmyshow.com/events/foo-fighters-india-tour-2027/ET00502946",
  },
  "DEMO-NDWF-27": {
    dateLabel: "16–24 Jan 2027",
    city: "New Delhi",
    categoryLabel: "Books · publishing",
    summary:
      "The National Book Trust’s annual public book fair, with the Festival of Festivals and publishing sessions.",
    sourceLabel: "National Book Trust",
    sourceUrl: "https://www.nbtindia.gov.in/ndwbf2027/index.html",
  },
  "DEMO-IAF-27": {
    dateLabel: "4–7 Feb 2027",
    city: "New Delhi",
    categoryLabel: "Art · design",
    summary:
      "South Asian modern and contemporary art, galleries, installations, talks, performances, and design.",
    sourceLabel: "India Art Fair",
    sourceUrl: "https://indiaartfair.in/events-2026",
  },
  "DEMO-WEVERSE-27": {
    dateLabel: "27–28 Mar 2027",
    city: "New Delhi",
    categoryLabel: "K-pop · live music",
    summary:
      "A two-day K-pop festival at the Outdoor Expo Site, Yashobhoomi. Line-up details may change.",
    sourceLabel: "BookMyShow event information",
    sourceUrl:
      "https://support.bookmyshow.com/support/solutions/folders/4000042209/page/1",
  },
  "DEMO-HIO-27": {
    dateLabel: "18–21 Mar 2027",
    city: "Gurugram",
    categoryLabel: "Golf · sport",
    summary:
      "The Hero Indian Open returns to DLF Golf & Country Club on the DP World Tour schedule.",
    sourceLabel: "DP World Tour",
    sourceUrl:
      "https://www.europeantour.com/dpworld-tour/news/articles/detail/hero-indian-open-dates-announced-on-2027-dp-world-tour-schedule/",
  },
  "DEMO-NDM-27": {
    dateLabel: "28 Feb 2027",
    city: "New Delhi",
    categoryLabel: "Road running · marathon",
    summary:
      "The Cognizant New Delhi Marathon returns for a city road race. Distance categories and event updates are listed by the organizer.",
    sourceLabel: "New Delhi Marathon",
    sourceUrl: "https://www.newdelhimarathon.com/",
  },
  "DEMO-GITEX-AI-27": {
    dateLabel: "2–4 Jun 2027",
    city: "Bengaluru",
    categoryLabel: "AI · technology",
    summary:
      "An international technology and startup gathering covering AI, cybersecurity, cloud, semiconductors, and deep tech.",
    sourceLabel: "GITEX AI INDIA",
    sourceUrl: "https://www.gitex-india.com/",
  },
  "DEMO-BIOASIA-27": {
    dateLabel: "15–17 Feb 2027",
    city: "Hyderabad",
    categoryLabel: "Health tech · life sciences",
    summary:
      "The Government of Telangana's life-sciences convention includes biotech, digital health, AI, research, and industry sessions. Venue is not yet announced.",
    sourceLabel: "BioAsia",
    sourceUrl: "https://bioasia.co.in/",
  },
  "DEMO-INDIASOFT-27": {
    dateLabel: "23–25 Mar 2027",
    city: "New Delhi",
    categoryLabel: "Software · AI · digital",
    summary:
      "An international IT exhibition and conference spanning software, AI, cybersecurity, cloud, fintech, and emerging technology.",
    sourceLabel: "IndiaSoft · Government of India invitation",
    sourceUrl:
      "https://www.indembassyuae.gov.in/content/INVITATION-FOR-INDIA-SOFT-2027.pdf",
  },
  "DEMO-ILLUSIONS-27": {
    dateLabel: "8–23 Jan 2027",
    city: "Mumbai",
    categoryLabel: "Stand-up · live comedy",
    summary:
      "Rohan Dias brings a new English-language stand-up hour to the Khar Comedy Club.",
    sourceLabel: "BookMyShow · Rohan Dias",
    sourceUrl:
      "https://in.bookmyshow.com/events/illusions-of-grandeur-by-rohan-dias/ET00523242",
  },
  "DEMO-NATION-KNOW-27": {
    dateLabel: "15 Jan 2027 · 7:30 pm",
    city: "Mumbai",
    categoryLabel: "Satire · theatre",
    summary:
      "Anuvab Pal's satirical solo show returns to NCPA as an off-stage presentation with The Entertainment Factory.",
    sourceLabel: "BookMyShow · NCPA",
    sourceUrl:
      "https://in.bookmyshow.com/events/the-nation-wants-to-know/eta2hulm6e",
  },
  "DEMO-TGC-INDIA-27": {
    dateLabel: "24–27 Jan 2027",
    city: "Mumbai · Bengaluru",
    categoryLabel: "Live comedy · cricket",
    summary:
      "Sam Perry and Ian Higgins bring The Grade Cricketer's live comedy and cricket commentary to India.",
    sourceLabel: "BookMyShow · The Grade Cricketer",
    sourceUrl:
      "https://in.bookmyshow.com/events/the-grade-cricketer-india-tour-2027/et3jbsa0wu",
  },
};

export function isDemoEvent(eventCode: string): boolean {
  return Object.hasOwn(CURATED_EVENT_DETAILS, eventCode);
}
