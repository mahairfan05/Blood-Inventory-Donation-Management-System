import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const benefits = [
  { icon: "drop", title: "Save Lives", detail: "One donation at a time" },
  { icon: "people", title: "Support Your Community", detail: "Help those in need" },
  { icon: "shield", title: "Safe & Reliable", detail: "With proper screening" },
  { icon: "heart", title: "A Healthier Community", detail: "Together for a better tomorrow" },
];

function Icon({ name, className = "h-7 w-7" }) {
  const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (name === "drop") return <svg {...common}><path d="M12 2.5S5.5 10 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z" /><path d="M9 16a3 3 0 0 0 3 3" /></svg>;
  if (name === "people") return <svg {...common}><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6V20" /></svg>;
  if (name === "shield") return <svg {...common}><path d="m12 3 8 3v5c0 5-3.4 8-8 10-4.6-2-8-5-8-10V6l8-3Z" /><path d="m8.5 11.5 2.2 2.2 4.8-5" /></svg>;
  if (name === "heart") return <svg {...common}><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.8 4.8 0 0 1 8.8-2.5 4.8 4.8 0 0 1 8.8 2.5Z" /></svg>;
  return <svg {...common}><path d="M4 21V7l8-4 8 4v14M8 21v-5h8v5M8 9h.01M12 9h.01M16 9h.01M8 12h.01M12 12h.01M16 12h.01" /></svg>;
}

function Brand({ footer = false }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2.5 ${footer ? "text-white" : "text-[#102b4c]"}`} aria-label="BloodLink home">
      <span className="flex h-11 w-11 items-center justify-center rounded-[55%_55%_55%_12%] rotate-[-45deg] bg-[#d71920] text-2xl font-bold text-white shadow-sm"><span className="rotate-[45deg]">+</span></span>
      <span className="leading-tight"><span className="block text-[1.45rem] font-extrabold tracking-tight">Blood<span className="text-[#d71920]">Link</span></span><span className="block text-[0.68rem] font-medium">Blood Management System</span></span>
    </Link>
  );
}

export default function Homepage() {
  const [showAboutDetails, setShowAboutDetails] = useState(false);

  useEffect(() => {
    const scrollToHash = () => {
      const sectionId = decodeURIComponent(window.location.hash.slice(1));
      if (!sectionId) return;
      window.requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };
    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, []);

  function goToSection(event, sectionId) {
    event.preventDefault();
    window.history.replaceState(null, "", `#${sectionId}`);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen overflow-hidden bg-white text-[#102b4c]">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-3 sm:px-8 lg:flex-nowrap lg:px-12">
          <Brand />
          <nav aria-label="Main navigation" className="order-3 flex w-full items-center justify-center gap-5 overflow-x-auto pb-1 text-sm font-semibold sm:gap-8 lg:order-2 lg:w-auto lg:pb-0">
            <a className="text-[#d71920]" href="#home" onClick={(event) => goToSection(event, "home")}>Home</a>
            <a className="hover:text-[#d71920]" href="#about" onClick={(event) => goToSection(event, "about")}>About</a>
            <a className="hover:text-[#d71920]" href="#benefits" onClick={(event) => goToSection(event, "benefits")}>Why Donate?</a>
            <a className="hover:text-[#d71920]" href="#contact" onClick={(event) => goToSection(event, "contact")}>Contact</a>
          </nav>
          <Link to="/login/staff" className="order-2 inline-flex items-center gap-2 rounded-full bg-[#102b4c] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#193d66] sm:text-sm lg:order-3">
            <span aria-hidden="true">♙</span> Staff / Admin Login
          </Link>
        </div>
      </header>

      <main>
        <section id="home" className="relative isolate scroll-mt-24 overflow-hidden bg-[radial-gradient(ellipse_at_75%_45%,#d9eafa_0%,#f0f6fc_32%,#fff_72%)]">
          <div className="absolute -right-16 top-8 h-[32rem] w-[32rem] rounded-full border-[3rem] border-white/60" aria-hidden="true" />
          <div className="absolute right-[13%] top-[14%] hidden text-[#d71920]/15 lg:block" aria-hidden="true"><Icon name="heart" className="h-52 w-52" /></div>
          <div className="relative mx-auto grid min-h-[500px] max-w-[1440px] items-center gap-6 px-5 pb-20 pt-14 sm:px-8 lg:min-h-[570px] lg:grid-cols-[1fr_0.8fr] lg:px-16 lg:pb-24 lg:pt-16">
            <div className="relative z-10 max-w-2xl">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-red-100 bg-white/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#d71920]">Give blood. Give hope.</p>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Welcome to<br /><span className="text-[#d71920]">Blood</span> Management<br className="hidden sm:block" /> System</h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#294361] sm:text-xl">Your one donation can help save lives.<br className="hidden sm:block" /> Be a donor, make a difference.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link to="/register" className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[#d71920] px-7 py-3 text-left font-bold text-white shadow-lg shadow-red-900/15 transition hover:-translate-y-0.5 hover:bg-[#b9151b]">
                  <Icon name="drop" className="h-7 w-7" /><span>Donate Blood<span className="mt-0.5 block text-xs font-medium text-red-100">Become a donor <span aria-hidden="true">→</span></span></span>
                </Link>
                <Link to="/login/donor" className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full border border-[#102b4c] bg-white/85 px-6 py-3 font-bold transition hover:-translate-y-0.5 hover:bg-white">
                  <span className="text-2xl" aria-hidden="true">♙</span><span>Already a Donor?<span className="mt-0.5 block text-xs font-medium">Login Here <span aria-hidden="true">→</span></span></span>
                </Link>
                <Link to="/login/staff" className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[#102b4c] px-6 py-3 font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#193d66]">
                  <Icon name="shield" className="h-7 w-7" /><span>Staff / Admin Login<span className="mt-0.5 block text-xs font-medium text-blue-100">Authorized access <span aria-hidden="true">→</span></span></span>
                </Link>
              </div>
            </div>
            <div className="relative mx-auto flex h-64 w-full max-w-md items-center justify-center sm:h-80 lg:h-[410px]" aria-label="Illustration of a blood donation bag" role="img">
              <div className="absolute inset-x-4 bottom-4 top-0 rounded-[48%] bg-gradient-to-br from-white/80 via-blue-100/60 to-[#b7d2ec]/60 shadow-inner" />
              <div className="absolute bottom-7 left-1/2 h-12 w-56 -translate-x-1/2 rounded-[50%] bg-[#102b4c]/10 blur-xl" />
              <svg viewBox="0 0 300 360" className="relative z-10 h-[95%] drop-shadow-2xl" fill="none" aria-hidden="true">
                <path d="M121 20h58v28h-58z" fill="#d8e3ef" stroke="#8da7c2" strokeWidth="5"/><path d="M133 47v27m34-27v27" stroke="#8da7c2" strokeWidth="8" strokeLinecap="round"/>
                <path d="M83 73c0-12 10-22 22-22h90c12 0 22 10 22 22l21 197c2 18-12 33-30 33H91c-18 0-32-15-30-33L83 73Z" fill="#f8fbff" stroke="#8faac5" strokeWidth="7"/>
                <path d="m81 170 215 0 10 100c2 18-12 33-30 33H91c-18 0-32-15-30-33l20-100Z" transform="translate(-1)" fill="#c91420" opacity=".94"/>
                <path d="M85 169h210l9 101c2 18-12 33-30 33H91c-18 0-32-15-30-33l24-101Z" fill="url(#blood)"/>
                <path d="M103 106h94v3h-94z" fill="#dce7f2"/><rect x="78" y="124" width="144" height="91" rx="13" fill="white" stroke="#dbe5ef" strokeWidth="3"/>
                <path d="M105 161c0-8 12-21 12-21s12 13 12 21a12 12 0 0 1-24 0Z" fill="#d71920"/><text x="139" y="155" fill="#102b4c" fontSize="16" fontWeight="700">GIVE BLOOD</text><text x="139" y="177" fill="#102b4c" fontSize="14" fontWeight="700">SAVE LIVES</text>
                <path d="M98 194h20l9-11 11 18 10-13 8 6h46" stroke="#d71920" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M149 298v35m0 0h-25m25 0h25" stroke="#bf1820" strokeWidth="8" strokeLinecap="round"/><defs><linearGradient id="blood" x1="150" y1="165" x2="150" y2="303" gradientUnits="userSpaceOnUse"><stop stopColor="#ee3036"/><stop offset=".3" stopColor="#c91420"/><stop offset="1" stopColor="#8f1019"/></linearGradient></defs>
              </svg>
              <div className="absolute bottom-2 left-2 rounded-2xl border border-white/80 bg-white/90 px-4 py-3 shadow-lg sm:bottom-8 sm:left-0"><span className="block text-xs font-semibold text-slate-500">A little of your time</span><span className="text-sm font-extrabold text-[#102b4c]">can mean a lifetime for someone.</span></div>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-8 bg-[linear-gradient(12deg,#102b4c_0_8%,#d71920_8%_12%,transparent_12%),linear-gradient(168deg,transparent_0_85%,#d71920_85%_91%,#102b4c_91%)]" aria-hidden="true" />
        </section>

        <section id="benefits" className="scroll-mt-24 px-5 pt-7 sm:px-8 lg:px-12">
          <div className="mx-auto grid max-w-[1320px] overflow-hidden rounded-3xl bg-[#f0f4fa] sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit, index) => <div key={benefit.title} className={`flex items-center gap-4 px-5 py-5 sm:px-7 ${index < benefits.length - 1 ? "lg:border-r lg:border-[#a9bad0]" : ""}`}>
              <span className={index === 0 || index === 3 ? "text-[#d71920]" : "text-[#102b4c]"}><Icon name={benefit.icon} className="h-9 w-9" /></span>
              <span><strong className="block text-sm font-extrabold">{benefit.title}</strong><span className="mt-1 block text-sm text-[#294361]">{benefit.detail}</span></span>
            </div>)}
          </div>
        </section>

        <section id="about" className="scroll-mt-24 mx-auto grid max-w-[1440px] items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-16 lg:py-20">
          <div className="relative mx-auto flex h-56 w-full max-w-sm items-center justify-center rounded-[48%] bg-gradient-to-br from-red-50 to-rose-100/60">
            <span className="absolute left-8 top-7 text-5xl text-red-200" aria-hidden="true">+</span><span className="absolute right-8 top-12 text-4xl text-red-200" aria-hidden="true">+</span>
            <svg viewBox="0 0 240 180" className="h-40 w-56 text-[#d71920]" fill="none" aria-hidden="true"><path d="M120 152S33 101 33 58c0-37 47-47 87-4 40-43 87-33 87 4 0 43-87 94-87 94Z" fill="currentColor"/><path d="M52 91h32l10-17 15 38 13-27 9 8h56" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="M120 6v19m-10-9h20" stroke="#a7141b" strokeWidth="5" strokeLinecap="round"/></svg>
          </div>
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#d71920]">About us</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">About <span className="text-[#d71920]">BloodLink</span></h2>
            <p className="mt-4 leading-7 text-[#294361]">A blood inventory and donation management system designed to connect donors with people in need and help healthcare teams manage blood supplies efficiently.</p>
            <button
              type="button"
              aria-expanded={showAboutDetails}
              aria-controls="about-details"
              onClick={() => setShowAboutDetails((visible) => !visible)}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#d71920] px-5 py-2.5 text-sm font-bold text-[#d71920] transition hover:bg-red-50"
            >
              {showAboutDetails ? "Show Less" : "Learn More"}
            </button>
            {showAboutDetails && (
              <div id="about-details" className="mt-5 rounded-2xl border border-rose-100 bg-rose-50/60 p-5 text-sm leading-6 text-[#294361]">
                <h3 className="font-bold text-[#102b4c]">How BloodLink helps</h3>
                <ul className="mt-3 list-disc space-y-2 pl-5">
                  <li>Potential donors can submit an application for staff screening and review.</li>
                  <li>Eligible donors can see approved requests matching their registered blood group and respond with an available time.</li>
                  <li>Staff can coordinate donor transportation and keep track of blood inventory and expiry dates.</li>
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer id="contact" className="scroll-mt-24 bg-[#082345] text-white">
        <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-12">
          <div className="flex flex-col items-center justify-between gap-6 border-b border-white/15 pb-6 text-center md:flex-row md:text-left"><Brand footer /><p className="max-w-lg text-sm italic text-blue-100 sm:text-base">“Together, we can build a healthier, kinder community.”</p><div className="text-sm text-blue-100"><span className="font-bold text-white">Contact</span><br /><a className="hover:text-white" href="mailto:info@bloodlink.org">info@bloodlink.org</a></div></div>
          <div className="flex flex-col items-center justify-between gap-3 pt-5 text-xs text-blue-200 sm:flex-row"><span>© {new Date().getFullYear()} BloodLink · Blood Management System</span><div className="flex gap-5"><a href="#about" className="hover:text-white">About</a><a href="#contact" className="hover:text-white">Contact</a><Link to="/login/staff" className="hover:text-white">Staff Login</Link></div></div>
        </div>
      </footer>
    </div>
  );
}
