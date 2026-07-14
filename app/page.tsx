import Link from "next/link";

// Landing page for the fictional contractor brand "Maplewood Renovations".
// Layout follows the agreed template structure: nav → hero → services →
// featured projects → strengths → testimonials → estimate CTA → footer.
// The estimate CTA is the entry point to the QuoteMason intake agent.

const NAV_LINKS = [
  { href: "#services", label: "Services" },
  { href: "#projects", label: "Projects" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

const SERVICES = [
  {
    title: "Basement Finishing",
    body: "Rec rooms, home offices, and media spaces. We handle framing, electrical, plumbing rough-ins, and finishes across three package tiers — ESSENTIAL, SUPERIOR, and SUPREME.",
  },
  {
    title: "Accessory & In-law Suites",
    body: "Legal second units with their own kitchen, bath, and entrance. We manage egress, fire-separation, and zoning requirements from the first quote onward.",
  },
  {
    title: "Small Additions & Renovations",
    body: "Bathroom and kitchen refreshes, layout changes, and modest additions — scoped tightly, priced from real past projects, and built to code.",
  },
];

const PROJECTS = [
  { name: "Birchwood", caption: "1,100 sqft basement suite — Cambridge", hue: "from-stone-300 to-stone-400" },
  { name: "Harlow", caption: "Finished basement, SUPERIOR — Guelph", hue: "from-green-900/70 to-stone-500" },
  { name: "Juniper", caption: "In-law suite conversion — Milton", hue: "from-stone-400 to-stone-300" },
  { name: "Mercer", caption: "900 sqft rec room + bath — Oakville", hue: "from-stone-500 to-green-900/60" },
  { name: "Alder", caption: "Accessory unit, SUPREME — Mississauga", hue: "from-stone-300 to-stone-500" },
  { name: "Quinn", caption: "Basement office + wet bar — Cambridge", hue: "from-green-900/60 to-stone-400" },
];

const TESTIMONIALS = [
  {
    quote:
      "The quote came back fast and every line item was explained — including a code requirement for the bedroom window we would never have thought of.",
    who: "K. M., Cambridge",
  },
  {
    quote:
      "Clear tiers, clear pricing, no surprises at permit time. The basement suite passed inspection first try.",
    who: "R. D., Guelph",
  },
  {
    quote:
      "We compared three contractors. Maplewood was the only one whose estimate referenced our actual street's zoning.",
    who: "S. P., Milton",
  },
];

export default function Home() {
  return (
    <div className="flex-1">
      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            Maplewood<span className="text-accent"> Renovations</span>
          </Link>
          <nav className="hidden gap-6 text-sm text-stone-600 md:flex">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-foreground">
                {l.label}
              </a>
            ))}
          </nav>
          <Link
            href="/estimate"
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-green-950"
          >
            Get a free estimate
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24">
        <div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Room to live,
            <br />
            built below grade.
          </h1>
          <p className="mt-5 max-w-md text-lg text-stone-600">
            Basements, accessory suites, and small additions across
            Cambridge, Guelph, and the western GTA — quoted from real past
            projects and checked against the building code before you sign.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/estimate"
              className="rounded-full bg-accent px-6 py-3 font-medium text-white hover:bg-green-950"
            >
              Get a free estimate
            </Link>
            <a
              href="#projects"
              className="rounded-full border border-stone-300 px-6 py-3 font-medium text-stone-700 hover:border-stone-400"
            >
              See our work
            </a>
          </div>
        </div>
        <div
          aria-hidden
          className="hidden h-72 rounded-2xl bg-gradient-to-br from-green-900/80 via-stone-400 to-stone-200 md:block"
        />
      </section>

      {/* Services */}
      <section id="services" className="border-y border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">Services</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {SERVICES.map((s) => (
              <div key={s.title} className="rounded-xl border border-stone-200 p-6">
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">{s.body}</p>
                <Link href="/estimate" className="mt-4 inline-block text-sm font-medium text-accent">
                  Start an estimate →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured projects */}
      <section id="projects" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight">Featured projects</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((p) => (
            <figure key={p.name} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div aria-hidden className={`h-40 bg-gradient-to-br ${p.hue}`} />
              <figcaption className="p-4">
                <div className="font-semibold">{p.name}</div>
                <div className="mt-1 text-sm text-stone-600">{p.caption}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Strengths */}
      <section id="about" className="border-y border-stone-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Priced from real projects</h2>
            <p className="mt-4 leading-relaxed text-stone-600">
              Every estimate we send is grounded in what comparable jobs
              actually cost us to build — not industry averages. When material
              prices move, the quote reflects this week&apos;s numbers, and every
              line item can tell you where it came from.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Code-checked before you sign</h2>
            <p className="mt-4 leading-relaxed text-stone-600">
              Egress windows, fire separations, ceiling heights, second-unit
              zoning — the requirements that usually surface at permit time are
              flagged inside the quote itself, with the exact code clause cited.
              No change-order surprises.
            </p>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight">What clients say</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <blockquote key={t.who} className="rounded-xl border border-stone-200 bg-white p-6">
              <p className="text-sm leading-relaxed text-stone-700">&ldquo;{t.quote}&rdquo;</p>
              <footer className="mt-4 text-sm font-medium text-stone-500">— {t.who}</footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* Estimate CTA */}
      <section id="contact" className="border-t border-stone-200 bg-accent text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Get a free estimate</h2>
          <p className="mx-auto mt-4 max-w-xl text-green-100">
            Tell our estimating assistant about your project — square footage,
            rooms, finishes — and a licensed estimator will review and send
            your quote. Usually same day.
          </p>
          <Link
            href="/estimate"
            className="mt-8 inline-block rounded-full bg-white px-8 py-3 font-medium text-accent hover:bg-green-50"
          >
            Start your estimate
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-stone-900 text-stone-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div>
            <div className="text-lg font-semibold text-white">Maplewood Renovations</div>
            <p className="mt-2 text-sm text-stone-400">
              Fictional demo brand. Serving Cambridge, Guelph, Milton,
              Oakville &amp; Mississauga.
            </p>
          </div>
          <nav className="grid grid-cols-2 gap-2 text-sm">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-white">
                {l.label}
              </a>
            ))}
            <Link href="/estimate" className="hover:text-white">
              Get an estimate
            </Link>
            <Link href="/estimator" className="hover:text-white">
              Estimator console
            </Link>
          </nav>
          <div className="text-sm text-stone-400 md:text-right">
            <p>
              Powered by <span className="font-semibold text-white">QuoteMason</span>
              <br />
              an agentic estimation assistant for
              <br />
              residential renovation contractors
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
