"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Cpu, ShieldCheck, Scale } from "lucide-react";
import { World } from "@/components/world/World";
import type { ThemeId } from "@/components/world/themes/types";
import DockNavbar from "@/components/DockNavbar";
import { disclaimer, optimal } from "@/components/CityProvider";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
import { PRESET_POLICIES } from "@/lib/engine/simulate";

type MapShowcaseId = ThemeId | "indore";

const MAP_OPTIONS: Array<{
  id: MapShowcaseId;
  index: string;
  en: string;
  hi: string;
  waterEn: string;
  waterHi: string;
  subEn: string;
  subHi: string;
  descEn: string;
  descHi: string;
  ctaHref: string;
  ctaEn: string;
  ctaHi: string;
}> = [
    {
      id: "city",
      index: "01",
      en: "City",
      hi: "शहर (City)",
      waterEn: "River",
      waterHi: "नदी",
      subEn: "Malwa-Nagar · Dense River Metropolis",
      subHi: "मालवा-नगर · घना नदी महानगर",
      descEn:
        "The core six-ward synthetic Indian city with industrial mills, graduate housing, riverside settlements, and the Site A versus Site B river crossing.",
      descHi:
        "छह वार्डों का मुख्य सिंथेटिक भारतीय शहर—औद्योगिक मिलें, स्नातक क्षेत्र, नदी किनारे की बस्तियाँ और Site A बनाम Site B पुल विकल्प।",
      ctaHref: "/world",
      ctaEn: "Open City World",
      ctaHi: "सिटी वर्ल्ड खोलें",
    },
    {
      id: "coastal",
      index: "02",
      en: "Coastal",
      hi: "तटीय (Coastal)",
      waterEn: "Open Sea & Estuary",
      waterHi: "खुला समुद्र व मुहाना",
      subEn: "Open Sea (~30%) · Dense Shipping Port",
      subHi: "खुला समुद्र (~30%) · घना बंदरगाह शहर",
      descEn:
        "A dense estuary and shipping port environment testing freight corridors, sea-edge flood exposure, and coastal arterial congestion under stress.",
      descHi:
        "बंदरगाह और खुले समुद्र के किनारे बसा शहर—जहाँ माल ढुलाई मार्ग, समुद्री बाढ़ जोखिम और मुख्य सड़कों के दबाव की परीक्षा होती है।",
      ctaHref: "/world",
      ctaEn: "Open Coastal in World",
      ctaHi: "वर्ल्ड में तटीय खोलें",
    },
    {
      id: "beach",
      index: "03",
      en: "Beach",
      hi: "समुद्र तट (Beach)",
      waterEn: "Lagoon & Ocean",
      waterHi: "लैगून व महासागर",
      subEn: "Corner Ocean · Dense Coastal Resort Town",
      subHi: "कोने का महासागर · तटीय पर्यटन शहर",
      descEn:
        "A corner-ocean lagoon town balancing seasonal tourism density, palm-lined waterfront roads, and drainage resilience during peak monsoons.",
      descHi:
        "लैगून और समुद्र तट के किनारे बसा शहर—जो पर्यटन भीड़, तटीय सड़कों और मानसून जल-निकासी का संतुलन दिखाता है।",
      ctaHref: "/world",
      ctaEn: "Open Beach in World",
      ctaHi: "वर्ल्ड में बीच खोलें",
    },
    {
      id: "mountain",
      index: "04",
      en: "Mountain",
      hi: "पर्वतीय (Mountain)",
      waterEn: "Alpine Lake & Stream",
      waterHi: "पर्वतीय झील व धारा",
      subEn: "Alpine Skyline · Lake & Dense Valley Town",
      subHi: "पर्वतीय क्षितिज · झील व घनी घाटी शहर",
      descEn:
        "An elevated valley town wrapped around an alpine lake and pine ridges, modelling narrow crossing corridors and storm runoff constraints.",
      descHi:
        "पर्वतीय झील और चीड़ के पेड़ों से घिरी घाटी का शहर—जहाँ संकरे मार्गों और तेज वर्षा प्रवाह की सीमाएँ मॉडल की जाती हैं।",
      ctaHref: "/world",
      ctaEn: "Open Mountain in World",
      ctaHi: "वर्ल्ड में पर्वत खोलें",
    },
    {
      id: "indore",
      index: "05",
      en: "Realistic Indore",
      hi: "वास्तविक इंदौर",
      waterEn: "OSM 6-Ward Extract",
      waterHi: "OSM 6-वार्ड डेटा",
      subEn: "Real Indore · 21,605 Footprints · 1,766 Roads",
      subHi: "वास्तविक इंदौर · 21,605 भवन · 1,766 सड़कें",
      descEn:
        "A grounded 3D digital twin built directly from real Indore OpenStreetMap footprints, street network routing, left-hand traffic signals, and six ward boundaries.",
      descHi:
        "असली इंदौर OpenStreetMap भवनों, सड़क नेटवर्क, ट्रैफ़िक सिग्नल और छह वार्ड सीमाओं पर आधारित वास्तविक 3D डिजिटल ट्विन।",
      ctaHref: "/indore",
      ctaEn: "Launch Realistic Indore",
      ctaHi: "वास्तविक इंदौर खोलें",
    },
  ];

const navEn = ["Overview", "How It Works", "Math & RAG", "Tech Stack", "Maps"];
const navHi = ["परिचय", "प्रक्रिया", "गणित और RAG", "तकनीक", "मानचित्र"];
const routes = ["/overview", "/how-it-works", "/math-rag", "/tech-stack", "/world"];

const modes = {
  en: [
    {
      index: "01",
      tag: "Status-Quo Drift",
      title: "Ten years of inaction, made visible.",
      desc: "Projects unchecked urban drift across all six wards. Shows where maintenance neglect turns minor surface cracks into compounding repair debt, and ranks every bottleneck by Social ROI per rupee spent.",
      meta: "Baseline horizon · ranked intervention ledger",
    },
    {
      index: "02",
      tag: "Policy Sandbox",
      title: "Allocate ₹100 Cr every year.",
      desc: "Distribute capital across arterial roads, river crossings (Site A versus Site B), monsoon drainage, youth career counselling, and GIS-based property tax reform—watching trade-offs propagate immediately.",
      meta: "Interactive budget · live Pre-GAD screening",
    },
    {
      index: "03",
      tag: "Crisis Stress-Test",
      title: "Break the plan before reality does.",
      desc: "Layer severe Ward 5 monsoon flooding, an 18% industrial closure, and a 15% migration surge onto Year 3 to test whether municipal cash reserves and fiscal guardrails hold firm.",
      meta: "Shock Year 3 · resilience verification",
    },
  ],
  hi: [
    {
      index: "01",
      tag: "यथास्थिति प्रवाह",
      title: "दस साल की निष्क्रियता, सामने।",
      desc: "सभी छह वार्डों में बिना नीति बदलाव के शहर की स्थिति दिखाता है। बताता है कि रखरखाव की अनदेखी कैसे बड़े कर्ज़ में बदलती है, और प्रति रुपये सामाजिक लाभ के क्रम में सुधार सुझाता है।",
      meta: "आधार परिदृश्य · प्राथमिकता सूची",
    },
    {
      index: "02",
      tag: "नीति सैंडबॉक्स",
      title: "हर वर्ष ₹100 Cr का आवंटन।",
      desc: "मुख्य सड़कों, नदी पुल (Site A बनाम Site B), मानसून जल-निकासी, युवा करियर परामर्श और GIS प्रॉपर्टी टैक्स सुधार में बजट बाँटें और हर बदलाव का असर तुरंत देखें।",
      meta: "इंटरैक्टिव बजट · प्री-GAD जाँच",
    },
    {
      index: "03",
      tag: "संकट तनाव-परीक्षा",
      title: "योजना को पहले ही परख लें।",
      desc: "वर्ष 3 में वार्ड 5 की भीषण मानसून बाढ़, 18% फैक्ट्री बंदी और 15% प्रवासन उछाल जोड़कर जाँचें कि क्या वित्तीय सुरक्षा नियम असली झटके झेल पाते हैं।",
      meta: "वर्ष 3 झटका · मज़बूती परीक्षण",
    },
  ],
};

function CountUpNumber({
  end,
  duration = 1300,
  prefix = "",
  suffix = "",
}: {
  end: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
}) {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let raf = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started) return;
        setStarted(true);

        if (reduceMotion) {
          setCount(end);
          return;
        }

        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setCount(Math.round(eased * end));
          if (p < 1) {
            raf = requestAnimationFrame(tick);
          } else {
            setCount(end);
          }
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [end, duration, started]);

  return (
    <div ref={ref} className="inst-metric-num">
      {prefix}
      {count.toLocaleString("en-IN")}
      {suffix}
    </div>
  );
}

/** Lightweight once-only reveal hook using GPU transform + opacity */
function useReveal() {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

export default function HomeRedesign() {
  const [h, setH] = useState(false);
  const [barsVisible, setBarsVisible] = useState(false);
  const [heroTheme, setHeroTheme] = useState<"city" | "coastal">("city");
  const [activeMap, setActiveMap] = useState<MapShowcaseId>("city");
  const [indoreLoaded, setIndoreLoaded] = useState(false);
  const barsRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  const problemReveal = useReveal();
  const mapsReveal = useReveal();
  const modesReveal = useReveal();
  const pillarsReveal = useReveal();
  const closingReveal = useReveal();

  const selectedMap =
    MAP_OPTIONS.find((m) => m.id === activeMap) ?? MAP_OPTIONS[0];

  const handleSelectMap = (id: MapShowcaseId) => {
    setActiveMap(id);
    if (id === "indore") {
      setIndoreLoaded(true);
    }
  };

  const snap = useMemo(
    () =>
      buildCityRenderSnapshot(optimal[5], PRESET_POLICIES.optimal, "traffic"),
    [],
  );

  // Subtle Instrument-style scroll-linked scale on the hero 3D city stage (GPU transform only)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY || 0;
      const progress = Math.min(1, Math.max(0, y / 600));
      const scale = 0.985 + progress * 0.015;
      const shift = progress * -12;
      el.style.transform = `translate3d(0, ${shift}px, 0) scale(${scale})`;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Fixed 4px top scroll progress bar (transform: scaleX only, zero jumps)
  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  useEffect(() => {
    const el = barsRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setBarsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const problemItems = h
    ? [
      {
        index: "01",
        heading: "स्थिर DPR रिपोर्टें पहले दिन ही पुरानी",
        body: "नगर निकाय सीमित राजस्व जुटाते हैं, फिर भी ₹1 Cr+ और 6–36 महीने स्थिर PDF रिपोर्टों में लगाते हैं जो बाढ़, महंगाई या प्रवासन के बाद आंकड़े दोबारा नहीं गिन सकतीं।",
      },
      {
        index: "02",
        heading: "रखरखाव की अनदेखी और वर्ष 5 की खाई",
        body: "नए निर्माण के मुकाबले रखरखाव खर्च 1% तक गिर जाता है। खराब सड़कों पर 6–15% फसल खराब होती है और पाँचवें साल में मरम्मत का कर्ज़ अचानक बढ़ जाता है।",
      },
      {
        index: "03",
        heading: "हर नागरिक कीमत चुकाता है",
        body: "शहरी युवा बेरोज़गारी 13.6% (स्नातकों में 23.2%) है, किसानों की उपज लंबे चक्कर में खराब होती है, और नदी किनारे के लगभग 7,700 परिवार हर मानसून में बाढ़ झेलते हैं।",
      },
    ]
    : [
      {
        index: "01",
        heading: "Static DPR PDFs freeze on day one",
        body: "Municipal bodies collect just 0.6% of GDP in own revenue, yet routinely commit ₹1 Cr+ and 6–36 months to static consulting reports that cannot recalculate after floods, inflation, or migration.",
      },
      {
        index: "02",
        heading: "Starved maintenance & the Year 5 debt cliff",
        body: "New construction commands headlines while upkeep falls toward 1% of outlay—driving 6–15% post-harvest spoilage on poor roads and triggering a Year 5 repair debt cliff.",
      },
      {
        index: "03",
        heading: "Every citizen absorbs the detour",
        body: "Urban youth face 13.6% unemployment (23.2% among young graduates), farmers lose produce to long freight loops, and around 7,700 riverside households endure recurring monsoon floods.",
      },
    ];

  const pillars = h
    ? [
      {
        num: "01",
        tag: "गणित इंजन",
        title: "15 जुड़े हुए शहर संकेतक",
        body: "सड़कें, माल ढुलाई, युवा रोज़गार, कर वृद्धि, कर्ज़ और नागरिक संतुष्टि हर वर्ष एक साथ गणना होते हैं—ताकि एक विभाग के फैसले का दूसरे पर असर तुरंत दिखे।",
      },
      {
        num: "02",
        tag: "सत्यापित AI",
        title: "प्रमाणित नीति RAG व सत्यापित फ़ैक्ट आईडी",
        body: "AI सीनियर पार्टनर हर संख्या सत्यापित फ़ैक्ट आईडी से लेता है और भारतीय योजनाओं का हवाला देता है। कोई भी अनुमानित या मनगढ़ंत संख्या पास नहीं होती।",
      },
      {
        num: "03",
        tag: "सुरक्षा गेट",
        title: "12% रखरखाव व प्री-GAD जाँच",
        body: "टेंडर से पहले न्यूनतम 12% O&M सीमा सुनिश्चित की जाती है और रेलवे या मेट्रो भूमि से टकराने वाले पुल संरेखण तुरंत रोक दिए जाते हैं।",
      },
    ]
    : [
      {
        num: "01",
        tag: "Math Kernel",
        title: "Coupled city math across 15 linked metrics",
        body: "Roads, freight, youth employment, tax buoyancy, debt, and citizen sentiment evolve together every year so a trade-off in one ward is never hidden from another.",
      },
      {
        num: "02",
        tag: "Grounded AI",
        title: "Policy RAG backed by verified fact IDs",
        body: "The advisory partner cites Indian statutory schemes and fiscal rules exclusively through verified fact IDs, blocking fabricated rupees, minutes, or percentages before display.",
      },
      {
        num: "03",
        tag: "Guardrails",
        title: "12% maintenance floor & Pre-GAD gate",
        body: "Locks in ongoing upkeep before flashy expansion and screens proposed bridge alignments against Railways and Metro right-of-way conflicts prior to tender.",
      },
    ];

  const comparisons = [
    {
      label: h ? "सीधा माल ढुलाई समय (W3 → W2)" : "Direct Freight Trip Time (W3 → W2)",
      detail: h
        ? "सीधे पुल से औद्योगिक माल की आवाजाही 83.8% कम समय लेती है।"
        : "Direct river crossing reduces industrial detour travel time by 83.8%.",
      optimal: h ? "8.5 मिनट" : "8.5 min (optimal)",
      baseline: h ? "52.6 मिनट" : "52.6 min (baseline)",
      optimalScale: 0.16,
      baselineScale: 1,
    },
    {
      label: h ? "W2 → W1 निकास सड़क दबाव" : "W2 → W1 Exit Arterial Load",
      detail: h
        ? "चौड़ीकरण के बिना नया पुल केवल जाम को अगले मोड़ पर खिसका देता है।"
        : "Without exit widening, a new crossing shifts congestion downstream.",
      optimal: h ? "99% क्षमता" : "99% capacity",
      baseline: h ? "142% दबाव" : "142% spillover",
      optimalScale: 0.7,
      baselineScale: 1,
    },
    {
      label: h ? "वर्ष 10 नगर निगम कर्ज़" : "Year 10 Municipal Debt",
      detail: h
        ? "₹398.9 Cr की बचत लगभग 160 प्राथमिक स्वास्थ्य केंद्रों के बराबर है।"
        : "₹398.9 Cr avoided—comparable to ~160 Primary Health Centres.",
      optimal: h ? "₹20.0 Cr" : "₹20.0 Cr (optimal)",
      baseline: h ? "₹418.9 Cr" : "₹418.9 Cr (spiral)",
      optimalScale: 0.05,
      baselineScale: 1,
    },
  ];

  const outcomes = h
    ? [
      ["+55%", "10-वर्षीय GDP विस्तार", "₹8,477 Cr → ₹13,141 Cr (+₹4,664 Cr)"],
      ["-44.7%", "माल ढुलाई लागत", "बाढ़ नुकसान -87% · यात्रा -23.1%"],
      ["₹398.9 Cr", "बचाया गया कर्ज़", "AMRUT 2.0, UCF व 16th FC योग्य"],
      ["11.97%", "युवा बेरोज़गारी", "15.80% से कम · संतुष्टि 79.2/100"],
    ]
    : [
      ["+55%", "10-year GDP", "₹8,477 Cr → ₹13,141 Cr (+₹4,664 Cr)"],
      ["-44.7%", "Freight cost", "Flood loss -87% · commutes -23.1%"],
      ["₹398.9 Cr", "Debt avoided", "AMRUT 2.0, UCF & 16th FC eligible"],
      ["11.97%", "Youth UR", "Down from 15.80% · sentiment 79.2/100"],
    ];

  return (
    <>
      <div className="inst-page" lang={h ? "hi" : "en"}>
        <div className="inst-scroll-progress" aria-hidden="true">
          <div ref={progressRef} className="inst-scroll-progress-bar" />
        </div>
        <DockNavbar
          links={h ? navHi : navEn}
          routes={routes}
          langLabel={h ? "EN / हिं" : "हिं / EN"}
          onLangToggle={() => setH((v) => !v)}
          ctaHref="/world"
          ctaLabel={h ? "शहर में प्रवेश करें" : "Enter City World"}
        />

        {/* 1. HERO — Classic iconic 2-column layout (matches Screenshot 3) with Instrument typography & floating 3D city */}
        <section className="inst-hero-classic">
          <div className="inst-hero-classic-inner">
            <div className="inst-hero-classic-copy">
              <h1 className="inst-hero-classic-title">
                {h ? (
                  <>
                    <span className="inst-hero-line">आज की नीति।</span>
                    <span className="inst-hero-line"><em>कल का शहर।</em></span>
                  </>
                ) : (
                  <>
                    <span className="inst-hero-line">Plan a city.</span>
                    <span className="inst-hero-line"><em>See a decade.</em></span>
                  </>
                )}
              </h1>

              <p className="inst-hero-classic-lead">
                {h
                  ? "₹100 करोड़ का वार्षिक बजट बाँटें और देखें कि आपके फैसले छह वार्डों में सड़कें, रोज़गार और जीवन कैसे बदलते हैं।"
                  : "Allocate ₹100 crore a year across six wards. See how a bridge, a drainage upgrade or a shift in spending changes everyday life."}
              </p>

              <div className="inst-hero-classic-actions">
                <a href="/world" className="inst-btn inst-btn-primary">
                  <span className="inst-btn-label">
                    {h ? "शहर में प्रवेश करें" : "Enter City World"}
                  </span>
                  <ArrowRight size={16} className="inst-btn-arrow" />
                </a>
                <Link href="/how-it-works" className="inst-hero-classic-link">
                  {h ? "प्रक्रिया" : "How It Works"} <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>

            <div className="inst-hero-classic-map">
              <div ref={stageRef} className="inst-hero-classic-canvas">
                <World snap={snap} theme={heroTheme} camera="City" expanded hero />
              </div>
              <div className="inst-hero-classic-hint">
                <span>
                  {h ? "अक्ष पर घूमता दृश्य • वर्ष 5" : "Angular orbit • Year 5"}
                </span>
                <div className="inst-hero-map-toggle" role="group" aria-label="Hero map view">
                  <button
                    type="button"
                    className={heroTheme === "city" ? "is-on" : ""}
                    onClick={() => setHeroTheme("city")}
                  >
                    {h ? "शहर" : "City"}
                  </button>
                  <button
                    type="button"
                    className={heroTheme === "coastal" ? "is-on" : ""}
                    onClick={() => setHeroTheme("coastal")}
                  >
                    {h ? "तटीय" : "Coastal"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 01. FIVE LIVING MAPS (formerly 03) */}
        <section
          ref={mapsReveal.ref}
          id="maps"
          className={`inst-band inst-band-paper inst-reveal${mapsReveal.visible ? " is-in" : ""}`}
        >
          <div className="inst-wrap">
            <div className="inst-maps-head">
              <div>
                <span className="inst-kicker">
                  {h ? "01 / पाँच जीवंत मानचित्र" : "01 / Five Living Maps"}
                </span>
                <h2 className="inst-h2">
                  {h
                    ? "चार काल्पनिक शहर। एक वास्तविक इंदौर।"
                    : "Four biomes. One real Indore."}
                </h2>
              </div>
              <p className="inst-maps-intro">
                {h
                  ? "एक ही गणितीय मॉडल को अलग-अलग भूगोल पर देखें—नदी महानगर से लेकर बंदरगाह, समुद्र तट, पर्वतीय घाटी और वास्तविक इंदौर तक।"
                  : "Switch between City, Coastal, Beach, Mountain, and the real OpenStreetMap Indore digital twin right here—every terrain brings its own spatial geometry and water body."}
              </p>
            </div>

            {/* 5-option squarish hairline tab bar */}
            <div className="inst-map-tabs" role="tablist" aria-label="Five City Maps">
              {MAP_OPTIONS.map((m) => {
                const active = m.id === activeMap;
                const isIndore = m.id === "indore";
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`inst-map-tab${active ? " is-active" : ""}${isIndore ? " is-highlighted" : ""}`}
                    onClick={() => handleSelectMap(m.id)}
                  >
                    <span className="inst-map-tab-idx">{m.index}</span>
                    <span className="inst-map-tab-label">{h ? m.hi : m.en}</span>
                    {isIndore && (
                      <span className="inst-map-tab-badge">
                        {h ? "वास्तविक डेटा" : "REAL DATA"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Unified live stage for all 5 maps */}
            <div className="inst-map-showcase">
              <div className="inst-map-stage" key={selectedMap.id}>
                {selectedMap.id === "indore" ? (
                  indoreLoaded ? (
                    <iframe
                      src="/indore"
                      title="Realistic Indore Six-Ward Digital Twin"
                      className="inst-indore-frame"
                    />
                  ) : null
                ) : (
                  <World
                    snap={snap}
                    theme={selectedMap.id}
                    camera="City"
                    expanded
                    hero
                  />
                )}
              </div>

              <div className="inst-map-meta">
                <div className="inst-map-meta-left">
                  <span className="inst-mono-tag">
                    <i className="inst-gold-square" aria-hidden="true" />
                    {selectedMap.index} / {h ? selectedMap.waterHi : selectedMap.waterEn}
                  </span>
                  <h3 className="inst-map-meta-title">
                    {h ? selectedMap.subHi : selectedMap.subEn}
                  </h3>
                  <p className="inst-map-meta-desc">
                    {h ? selectedMap.descHi : selectedMap.descEn}
                  </p>
                </div>

                <div className="inst-map-meta-right">
                  <Link href={selectedMap.ctaHref} className="inst-link-btn">
                    <span className="inst-btn inst-btn-primary">
                      <span className="inst-btn-label">
                        {h ? selectedMap.ctaHi : selectedMap.ctaEn}
                      </span>
                      <ArrowUpRight size={16} className="inst-btn-arrow" />
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 02. OPERATING MODES (formerly 04) — Dark Forest Green Contrast Band */}
        <section
          ref={modesReveal.ref}
          className={`inst-band inst-band-dark inst-reveal${modesReveal.visible ? " is-in" : ""}`}
        >
          <div className="inst-wrap">
            <div className="inst-dark-head">
              <div>
                <span className="inst-kicker gold">
                  {h ? "02 / तीन संचालन मोड" : "02 / Operating Modes"}
                </span>
                <h2 className="inst-h2 light">
                  {h ? "तीन परिदृश्य। एक शहर।" : "Three scenarios. One city."}
                </h2>
              </div>
              <span className="inst-swipe-hint">
                {h ? "ट्रैकपैड या उंगली से स्वाइप करें →" : "Swipe with trackpad or touch →"}
              </span>
            </div>
          </div>

          <div className="inst-modes-scroll">
            {(h ? modes.hi : modes.en).map((m) => (
              <article key={m.index} className="inst-mode-panel">
                <div className="inst-mode-top">
                  <span className="inst-mode-num">{m.index}</span>
                  <span className="inst-mode-name">{m.tag}</span>
                </div>
                <h3 className="inst-mode-title">{m.title}</h3>
                <p className="inst-mode-desc">{m.desc}</p>
                <div className="inst-mode-foot">{m.meta}</div>
              </article>
            ))}
          </div>
        </section>

        {/* 03. THE BOTTLENECK (formerly 01) — Why Planning Fails Today */}
        <section
          ref={problemReveal.ref}
          className={`inst-band inst-reveal${problemReveal.visible ? " is-in" : ""}`}
        >
          <div className="inst-wrap inst-asym-grid">
            <div className="inst-asym-left">
              <span className="inst-kicker">
                {h ? "03 / प्रशासन की चुनौती" : "03 / The Bottleneck"}
              </span>
              <h2 className="inst-h2">
                {h
                  ? "60% GDP। सिर्फ 0.6% राजस्व।"
                  : "60% of GDP on 0.6% of own revenue."}
              </h2>
              <p className="inst-side-note">
                {h
                  ? "जब बजट सीमित हो, तब अनुमान लगाना महँगा पड़ता है। ये तीन कमियाँ लगभग हर भारतीय शहर में दोहराई जाती हैं।"
                  : "When municipal headroom is tight, guesswork becomes expensive. Three recurring failure modes sit at the centre of the simulator."}
              </p>
            </div>

            <div className="inst-asym-right">
              {problemItems.map((item) => (
                <article key={item.index} className="inst-ledger-row">
                  <span className="inst-ledger-idx">{item.index}</span>
                  <div>
                    <h3 className="inst-row-title">{item.heading}</h3>
                    <p className="inst-row-body">{item.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 04. ALGORITHMIC URBAN CONSULTING (formerly 02) — Features & Pillars */}
        <section
          ref={pillarsReveal.ref}
          className={`inst-band inst-band-rich-pillars inst-reveal${pillarsReveal.visible ? " is-in" : ""}`}
        >
          <div className="inst-wrap">
            <div className="inst-section-title-block">
              <span className="inst-kicker">
                {h ? "04 / निर्णय प्रणाली" : "04 / Algorithmic Urban Consulting"}
              </span>
              <h2 className="inst-h2">
                {h
                  ? "निर्माण से पहले हर रुपये को दस साल पर परखें।"
                  : "Test every rupee across ten years before breaking ground."}
              </h2>
            </div>

            <div className="inst-pillars-rich-grid">
              {pillars.map((p, i) => {
                const Icon = [Cpu, ShieldCheck, Scale][i];
                return (
                  <article key={p.num} className="inst-pillar-rich-card">
                    <span className="inst-pillar-rule" aria-hidden="true" />
                    <div className="inst-pillar-rich-top">
                      <span className="inst-pillar-num">{p.num}</span>
                      <span className="inst-pillar-rich-meta">
                        <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
                        <span className="inst-pillar-tag">{p.tag}</span>
                      </span>
                    </div>
                    <h3 className="inst-pillar-rich-title">{p.title}</h3>
                    <p className="inst-row-body">{p.body}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 05. MEASURED PROOF — Hairline data ledger with GPU scaleX bars & 4 outcomes */}
        <section ref={barsRef} className="inst-band">
          <div className="inst-wrap">
            <div className="inst-compare-head">
              <div>
                <span className="inst-kicker">
                  {h ? "05 / तुलनात्मक प्रमाण" : "05 / Measured Proof"}
                </span>
                <h2 className="inst-h2">
                  {h
                    ? "संतुलित योजना बनाम यथास्थिति"
                    : "Optimal policy vs. baseline"}
                </h2>
              </div>
              <div className="inst-legend">
                <span>
                  <i className="inst-swatch opt" />
                  {h ? "संतुलित योजना" : "Optimal"}
                </span>
                <span>
                  <i className="inst-swatch base" />
                  {h ? "यथास्थिति" : "Baseline"}
                </span>
              </div>
            </div>

            <div className="inst-compare-rows">
              {comparisons.map((c, i) => (
                <div key={i} className="inst-compare-row">
                  <div>
                    <div className="inst-compare-label">{c.label}</div>
                    <p className="inst-compare-detail">{c.detail}</p>
                  </div>
                  <div className="inst-bars">
                    <div className="inst-bar-pair">
                      <div className="inst-bar-track">
                        <div
                          className="inst-bar-fill opt"
                          style={{
                            transform: `scaleX(${barsVisible ? c.optimalScale : 0})`,
                          }}
                        />
                      </div>
                      <span className="inst-bar-val opt">{c.optimal}</span>
                    </div>
                    <div className="inst-bar-pair">
                      <div className="inst-bar-track">
                        <div
                          className="inst-bar-fill base"
                          style={{
                            transform: `scaleX(${barsVisible ? c.baselineScale : 0})`,
                          }}
                        />
                      </div>
                      <span className="inst-bar-val">{c.baseline}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="inst-outcomes">
              {outcomes.map(([num, label, sub]) => (
                <div key={label} className="inst-outcome">
                  <div className="inst-outcome-num">{num}</div>
                  <div className="inst-outcome-label">{label}</div>
                  <div className="inst-outcome-sub">{sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. CLOSING — Iconic oversized Instrument wordmark + calm CTA */}
        <footer
          ref={closingReveal.ref}
          className={`inst-footer inst-reveal${closingReveal.visible ? " is-in" : ""}`}
        >
          <div className="inst-wrap">
            <div className="inst-closing-top">
              <div className="inst-closing-copy">
                <span className="inst-kicker">
                  {h ? "सिमुलेट · प्राथमिकता · मापन" : "Simulate · Prioritise · Measure"}
                </span>
                <h2 className="inst-closing-title">
                  {h
                    ? "खर्च से पहले सिमुलेट करें। निवेश से पहले प्राथमिकता तय करें।"
                    : "Simulate before spending. Prioritise before investing."}
                </h2>
              </div>
              <div className="inst-closing-actions">
                <a href="/world" className="inst-btn inst-btn-primary">
                  <span className="inst-btn-label">
                    {h ? "शहर में प्रवेश करें" : "Enter City World"}
                  </span>
                  <ArrowRight size={16} className="inst-btn-arrow" />
                </a>
                <Link href="/overview" className="inst-link-btn">
                  <span className="inst-btn inst-btn-secondary">
                    <span className="inst-btn-label">
                      {h ? "7-अध्याय परिचय" : "Read Overview"}
                    </span>
                    <ArrowUpRight size={15} className="inst-btn-arrow" />
                  </span>
                </Link>
              </div>
            </div>

            <div className="inst-wordmark" aria-hidden="true">
              CitiNeeti
            </div>

            <div className="inst-footer-meta">
              <p className="inst-disclaimer">{disclaimer}</p>
              <div className="inst-footer-links">
                {routes.map((r, i) => (
                  <Link key={r} href={r}>
                    {h ? navHi[i] : navEn[i]}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </footer>
      </div>

      <style jsx>{`
        .inst-page {
          --bg: #faf8f5;
          --paper: #f4f1ea;
          --ink: #0e1310;
          --muted: rgba(14, 19, 16, 0.66);
          --soft: rgba(14, 19, 16, 0.48);
          --green: #194b38;
          --green-deep: #13392a;
          --gold: #a9863c;
          --line: rgba(25, 75, 56, 0.14);
          --serif: "Instrument Serif", Georgia, "Times New Roman", serif;
          --sans: "DM Sans", -apple-system, BlinkMacSystemFont, "Inter Variable", "Inter", sans-serif;
          --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

          background: var(--bg);
          color: var(--ink);
          font-family: var(--sans);
          min-height: 100vh;
          width: 100%;
          overflow-x: clip;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        .inst-page[lang="hi"] {
          font-family: "Noto Sans Devanagari Variable", var(--sans);
        }

        .inst-wrap {
          width: 100%;
          max-width: 1620px;
          margin: 0 auto;
          padding: 0 clamp(20px, 3vw, 48px);
          box-sizing: border-box;
        }

        /* Once-only calm editorial reveal (GPU transform + opacity only) */
        .inst-reveal {
          opacity: 0;
          transform: translate3d(0, 18px, 0);
          transition:
            opacity 600ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 600ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-reveal.is-in {
          opacity: 1;
          transform: translate3d(0, 0, 0);
        }

        /* --- Shared squarish buttery buttons --- */
        .inst-btn {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 14px 24px;
          border-radius: 7px;
          font-size: 14px;
          font-weight: 600;
          letter-spacing: -0.01em;
          text-decoration: none;
          white-space: nowrap;
          transition:
            transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
            background-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
            border-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-btn::after {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          width: 55%;
          background: linear-gradient(
            105deg,
            transparent 0%,
            rgba(255, 255, 255, 0.22) 50%,
            transparent 100%
          );
          transform: translate3d(-155%, 0, 0);
          transition: transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }

        .inst-btn:hover {
          transform: translate3d(0, -1.5px, 0);
        }

        .inst-btn:hover::after {
          transform: translate3d(275%, 0, 0);
        }

        .inst-btn:active {
          transform: scale(0.97) translate3d(0, 0, 0);
          transition-duration: 120ms;
        }

        .inst-btn:focus-visible {
          outline: 2px solid var(--gold);
          outline-offset: 2px;
        }

        .inst-btn-label,
        .inst-btn :global(.inst-btn-arrow) {
          position: relative;
          z-index: 1;
        }

        .inst-btn :global(.inst-btn-arrow) {
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-btn:hover :global(.inst-btn-arrow) {
          transform: translate3d(4px, 0, 0);
        }

        .inst-btn-primary {
          background: var(--green);
          color: #faf8f5;
          border: 1px solid var(--green);
        }

        .inst-btn-primary:hover {
          background: #faf8f5;
          border-color: var(--green);
          color: var(--green);
          box-shadow: 0 10px 24px -12px rgba(25, 75, 56, 0.36);
        }

        .inst-btn-secondary {
          background: #faf8f5;
          color: var(--green);
          border: 1px solid rgba(25, 75, 56, 0.34);
        }

        .inst-btn-secondary:hover {
          border-color: var(--green);
          color: #faf8f5;
          background: var(--green);
        }

        /* --- Scroll progress line (fixed 8px above navbar, scaleX only) --- */
        .inst-scroll-progress {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 8px;
          z-index: 2000;
          pointer-events: none;
          background: transparent;
        }

        .inst-scroll-progress-bar {
          width: 100%;
          height: 100%;
          background: #1f4d3a;
          transform-origin: left center;
          transform: scaleX(0);
          will-change: transform;
        }

        /* --- 1. CLASSIC 2-COLUMN HERO (matches user screenshot, floating 3D city on warm paper) --- */
        .inst-hero-classic {
          position: relative;
          width: 100%;
          min-height: clamp(680px, calc(100vh - 68px), 980px);
          display: flex;
          align-items: center;
          padding: 12px clamp(20px, 2.5vw, 44px) 24px;
          border-bottom: 1px solid var(--line);
          overflow: hidden;
          box-sizing: border-box;
          background: radial-gradient(ellipse at 66% 50%, #fcfaf1 0%, transparent 64%), var(--bg);
        }

        .inst-hero-classic-inner {
          position: relative;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(300px, 33%) minmax(0, 1fr);
          align-items: center;
          gap: clamp(12px, 1.8vw, 28px);
          box-sizing: border-box;
        }

        .inst-hero-classic-copy {
          position: relative;
          z-index: 2;
          width: 100%;
          min-width: 0;
          padding: 16px 0;
          container-type: inline-size;
        }

        .inst-eyebrow-classic {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--green);
          margin-bottom: 22px;
        }

        .inst-hero-classic-title {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(28px, 16.5cqw, 108px);
          line-height: 0.98;
          letter-spacing: -0.045em;
          color: var(--green-deep);
          margin: 0 0 24px;
        }

        .inst-hero-line {
          display: block;
          white-space: nowrap;
        }

        .inst-hero-classic-title em {
          font-style: italic;
          color: #3d6d56;
        }

        .inst-page[lang="hi"] .inst-hero-classic-title {
          font-family: "Noto Sans Devanagari Variable", var(--sans);
          font-weight: 700;
          font-size: clamp(24px, 12.2cqw, 78px);
          line-height: 1.24;
          letter-spacing: -0.015em;
        }

        .inst-page[lang="hi"] .inst-hero-classic-title em {
          font-style: normal;
        }

        .inst-hero-classic-lead {
          font-size: clamp(16.5px, 1.28vw, 19.5px);
          line-height: 1.6;
          color: var(--muted);
          max-width: 44ch;
          margin: 0 0 32px;
        }

        .inst-hero-classic-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 24px;
          margin-bottom: 0;
        }

        .inst-hero-classic-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 14.5px;
          font-weight: 600;
          color: var(--green);
          text-decoration: none;
          transition: opacity 200ms ease, transform 200ms ease;
        }

        .inst-hero-classic-link:hover {
          opacity: 0.72;
          transform: translate3d(2px, -1px, 0);
        }

        .inst-hero-classic-map {
          position: relative;
          width: 100%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .inst-hero-classic-canvas {
          position: relative;
          width: 100%;
          height: clamp(640px, 85vh, 940px);
          min-height: 580px;
          border: none;
          background: radial-gradient(ellipse 62% 32% at 50% 72%, rgba(155, 137, 105, 0.2), transparent);
          will-change: transform;
        }

        .inst-hero-classic-hint {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 14px;
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--soft);
          margin-top: 8px;
        }

        .inst-hero-map-toggle {
          display: inline-flex;
          border: 1px solid rgba(25, 75, 56, 0.2);
          border-radius: 6px;
          overflow: hidden;
          background: #faf8f5;
        }

        .inst-hero-map-toggle button {
          padding: 4px 10px;
          border: 0;
          background: transparent;
          color: #194b38;
          font-family: var(--mono);
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
          transition: background-color 180ms ease, color 180ms ease;
        }

        .inst-hero-map-toggle button.is-on {
          background: #194b38;
          color: #faf8f5;
        }

        .inst-hero-map-toggle button:not(.is-on):hover {
          background: #194b38;
          color: #faf8f5;
        }

        /* --- 1. HERO (retained helper styles) --- */
        .inst-hero {
          padding: 20px 0 36px;
          border-bottom: 1px solid var(--line);
        }

        .inst-hero-meta-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding-bottom: 18px;
          border-bottom: 1px solid var(--line);
        }

        .inst-mono-tag {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--green);
        }

        .inst-mono-tag.muted {
          color: var(--soft);
        }

        .inst-gold-square {
          display: inline-block;
          width: 7px;
          height: 7px;
          background: var(--gold);
        }

        .inst-display-title {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(54px, 8.6vw, 138px);
          line-height: 0.96;
          letter-spacing: -0.04em;
          color: var(--ink);
          margin: 26px 0 28px;
        }

        .inst-display-title em {
          font-style: italic;
          color: var(--green);
        }

        .inst-page[lang="hi"] .inst-display-title {
          font-family: "Noto Sans Devanagari Variable", var(--sans);
          font-weight: 700;
          font-size: clamp(42px, 5.8vw, 90px);
          line-height: 1.18;
          letter-spacing: -0.015em;
        }

        .inst-page[lang="hi"] .inst-display-title em {
          font-style: normal;
        }

        .inst-hero-split {
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) auto;
          align-items: end;
          gap: 32px;
          padding-bottom: 28px;
        }

        .inst-hero-lead {
          font-size: clamp(17px, 1.35vw, 19.5px);
          line-height: 1.54;
          color: var(--muted);
          max-width: 62ch;
          margin: 0;
        }

        .inst-hero-cta-col {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 8px;
        }

        .inst-hero-footnote {
          font-family: var(--mono);
          font-size: 11px;
          color: var(--soft);
          letter-spacing: 0.03em;
        }

        /* Full-width 3D stage frame */
        .inst-stage-outer {
          width: 100%;
          max-width: 1820px;
          margin: 0 auto;
          padding: 0 clamp(14px, 1.8vw, 28px);
        }

        .inst-stage-frame {
          position: relative;
          width: 100%;
          height: clamp(500px, 70vh, 840px);
          border-radius: 8px;
          border: 1px solid var(--line);
          overflow: hidden;
          background: var(--paper);
          will-change: transform;
          transform-origin: center top;
        }

        .inst-stage-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 2px 0;
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--soft);
        }

        .inst-stage-bar-right {
          color: var(--green);
          font-weight: 600;
        }

        /* --- Shared Band System (The Silent Grid) --- */
        .inst-band {
          padding: clamp(64px, 7vw, 112px) 0;
          border-bottom: 1px solid var(--line);
        }

        .inst-band-paper {
          background: var(--paper);
        }

        .inst-band-dark {
          background: #163a2b;
          color: #f5f3ee;
          border-bottom-color: rgba(245, 243, 238, 0.14);
        }

        .inst-kicker {
          display: inline-block;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--gold);
          margin-bottom: 16px;
        }

        .inst-kicker.gold {
          color: #d6bc82;
        }

        .inst-h2 {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(36px, 4.4vw, 64px);
          line-height: 1.04;
          letter-spacing: -0.03em;
          color: var(--ink);
          margin: 0;
        }

        .inst-h2.light {
          color: #f5f3ee;
        }

        .inst-page[lang="hi"] .inst-h2 {
          font-family: "Noto Sans Devanagari Variable", var(--sans);
          font-weight: 700;
          line-height: 1.24;
        }

        .inst-band-head {
          display: grid;
          grid-template-columns: 260px 1fr;
          gap: 28px;
          align-items: baseline;
          margin-bottom: 52px;
        }

        .inst-band-intro {
          font-size: clamp(17px, 1.3vw, 19px);
          line-height: 1.56;
          color: var(--muted);
          max-width: 64ch;
          margin: 0;
        }

        /* --- 2. METRICS --- */
        .inst-metrics-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          border-top: 1px solid var(--line);
        }

        .inst-metric-cell {
          padding: 36px 28px 0 0;
        }

        .inst-metric-cell + .inst-metric-cell {
          border-left: 1px solid var(--line);
          padding-left: 28px;
        }

        .inst-metric-num {
          font-family: var(--serif);
          font-size: clamp(48px, 5vw, 76px);
          font-weight: 400;
          line-height: 1;
          letter-spacing: -0.035em;
          color: var(--green);
          font-variant-numeric: tabular-nums;
          margin-bottom: 14px;
        }

        .inst-metric-label {
          font-family: var(--mono);
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--ink);
          margin-bottom: 8px;
        }

        .inst-metric-note {
          font-size: 15px;
          line-height: 1.55;
          color: var(--muted);
          max-width: 40ch;
          margin: 0;
        }

        /* --- 3. ASYMMETRIC LEDGER --- */
        .inst-asym-grid {
          display: grid;
          grid-template-columns: minmax(280px, 38%) 1fr;
          gap: clamp(32px, 5vw, 88px);
          align-items: start;
        }

        .inst-side-note {
          font-size: 16.5px;
          line-height: 1.58;
          color: var(--muted);
          max-width: 42ch;
          margin: 20px 0 0;
        }

        .inst-asym-right {
          border-top: 1px solid var(--line);
        }

        .inst-ledger-row {
          display: grid;
          grid-template-columns: 56px 1fr;
          gap: 18px;
          padding: 32px 0;
          border-bottom: 1px solid var(--line);
          transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-ledger-row:hover {
          transform: translate3d(6px, 0, 0);
        }

        .inst-ledger-idx {
          font-family: var(--mono);
          font-size: 12px;
          font-weight: 700;
          color: var(--gold);
          padding-top: 4px;
        }

        .inst-row-title {
          font-size: clamp(20px, 1.8vw, 25px);
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.24;
          color: var(--ink);
          margin: 0 0 10px;
        }

        .inst-row-body {
          font-size: 16px;
          line-height: 1.62;
          color: var(--muted);
          max-width: 60ch;
          margin: 0;
        }

        /* --- 3.5 FIVE MAPS SHOWCASE --- */
        .inst-maps-head {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
          gap: clamp(20px, 4vw, 56px);
          align-items: end;
          margin-bottom: 34px;
        }

        .inst-maps-intro {
          font-size: 16px;
          line-height: 1.58;
          color: var(--muted);
          max-width: 52ch;
          margin: 0;
        }

        .inst-map-tabs {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          border: 1px solid var(--line);
          border-radius: 7px;
          overflow: hidden;
          background: var(--paper);
          margin-bottom: 18px;
        }

        .inst-map-tab {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 15px 12px;
          border: 0;
          background: transparent;
          color: var(--muted);
          font-family: var(--sans);
          font-size: 13.5px;
          font-weight: 600;
          letter-spacing: -0.01em;
          cursor: pointer;
          transition:
            background-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
            color 220ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-map-tab + .inst-map-tab {
          border-left: 1px solid var(--line);
        }

        .inst-map-tab:hover {
          background: var(--green);
          color: #faf8f5;
          transform: none;
        }

        .inst-map-tab:hover .inst-map-tab-idx {
          color: #dce7df;
        }

        .inst-map-tab:active {
          transform: scale(0.985);
        }

        .inst-map-tab.is-active {
          background: var(--green);
          color: #faf8f5;
        }

        .inst-map-tab.is-active:hover {
          background: #123628;
          color: #faf8f5;
        }

        .inst-map-tab.is-active:hover .inst-map-tab-idx {
          color: #dce7df;
        }

        .inst-map-tab.is-active .inst-map-tab-idx {
          color: #d6bc82;
        }

        .inst-map-tab-idx {
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          color: var(--gold);
        }

        .inst-map-tab-label {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .inst-map-showcase {
          border: 1px solid var(--line);
          border-radius: 8px;
          overflow: hidden;
          background: var(--paper);
        }

        .inst-map-stage {
          position: relative;
          width: 100%;
          height: clamp(540px, 74vh, 840px);
          background: var(--paper);
          animation: inst-map-enter 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes inst-map-enter {
          from {
            opacity: 0.25;
            transform: scale(0.992);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .inst-indore-frame {
          width: 100%;
          height: 100%;
          border: 0;
          display: block;
          background: var(--paper);
        }

        .inst-map-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 24px;
          padding: 24px 28px;
          border-top: 1px solid var(--line);
          background: #fdfcfa;
        }

        .inst-map-meta-left {
          max-width: 720px;
        }

        .inst-map-meta-title {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(24px, 2.3vw, 32px);
          letter-spacing: -0.025em;
          color: var(--ink);
          margin: 8px 0 6px;
        }

        .inst-map-meta-desc {
          font-size: 15px;
          line-height: 1.56;
          color: var(--muted);
          margin: 0;
        }

        .inst-map-meta-right {
          flex-shrink: 0;
        }

        .inst-map-meta-right :global(.inst-link-btn) {
          text-decoration: none;
          display: inline-flex;
        }

        /* --- 4. DARK FOREST GREEN MODES (swipeable scroll-snap) --- */
        .inst-dark-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 20px;
          margin-bottom: 44px;
        }

        .inst-swipe-hint {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: rgba(245, 243, 238, 0.65);
          padding-bottom: 6px;
        }

        .inst-modes-scroll {
          display: flex;
          gap: 22px;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          padding: 4px clamp(20px, 3vw, 44px) 16px;
          scrollbar-width: thin;
          -webkit-overflow-scrolling: touch;
        }

        .inst-mode-panel {
          flex: 0 0 min(480px, 84vw);
          scroll-snap-align: start;
          display: flex;
          flex-direction: column;
          padding: 36px 32px;
          border-radius: 6px;
          border: 1px solid rgba(245, 243, 238, 0.16);
          background: rgba(255, 255, 255, 0.03);
          transition:
            transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
            border-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
            background-color 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-mode-panel:hover {
          transform: translate3d(0, -4px, 0);
          border-color: rgba(214, 188, 130, 0.55);
          background: rgba(255, 255, 255, 0.06);
        }

        .inst-mode-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          padding-bottom: 20px;
          margin-bottom: 28px;
          border-bottom: 1px solid rgba(245, 243, 238, 0.14);
        }

        .inst-mode-num {
          font-family: var(--serif);
          font-size: 42px;
          line-height: 1;
          color: #d6bc82;
        }

        .inst-mode-name {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: rgba(245, 243, 238, 0.72);
        }

        .inst-mode-title {
          font-size: 26px;
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.2;
          color: #faf8f5;
          margin: 0 0 14px;
        }

        .inst-mode-desc {
          font-size: 15.5px;
          line-height: 1.62;
          color: rgba(245, 243, 238, 0.76);
          margin: 0 0 32px;
          flex: 1;
        }

        .inst-mode-foot {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #d6bc82;
        }

        /* --- Editorial Silent-Grid Pillars Section (matches front-page aesthetic) --- */
        .inst-band-rich-pillars {
          background: var(--paper);
          border-bottom: 1px solid var(--line);
        }

        .inst-pillars-rich-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          border-top: 1px solid var(--line);
        }

        .inst-pillar-rich-card {
          position: relative;
          display: flex;
          flex-direction: column;
          padding: 36px 32px 12px 0;
          background: transparent;
          border: none;
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-pillar-rich-card + .inst-pillar-rich-card {
          border-left: 1px solid var(--line);
          padding-left: 32px;
        }

        .inst-pillar-rich-card:last-child {
          padding-right: 0;
        }

        /* Crisp gliding top hairline accent on hover */
        .inst-pillar-rule {
          position: absolute;
          top: -1px;
          left: 0;
          right: 0;
          height: 2px;
          background: #194b38;
          transform-origin: left center;
          transform: scaleX(0);
          transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .inst-pillar-rich-card:hover .inst-pillar-rule {
          transform: scaleX(1);
        }

        .inst-pillar-rich-card:hover {
          transform: translate3d(0, -2px, 0);
        }

        .inst-pillar-rich-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 26px;
        }

        .inst-pillar-num {
          font-family: var(--serif);
          font-size: clamp(38px, 3.6vw, 52px);
          font-weight: 400;
          line-height: 0.9;
          letter-spacing: -0.04em;
          color: #194b38;
          opacity: 0.85;
          transition: opacity 220ms ease;
        }

        .inst-pillar-rich-card:hover .inst-pillar-num {
          opacity: 1;
        }

        .inst-pillar-rich-meta {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--gold);
        }

        .inst-pillar-rich-meta :global(svg) {
          color: #194b38;
        }

        .inst-pillar-rich-title {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(23px, 2vw, 28px);
          letter-spacing: -0.03em;
          line-height: 1.16;
          color: #0e1310;
          margin: 0 0 12px;
          max-width: 24ch;
        }

        /* --- 5. PILLARS --- */
        .inst-section-title-block {
          max-width: 820px;
          margin-bottom: 48px;
        }

        .inst-pillars-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          border-top: 1px solid var(--line);
        }

        .inst-pillar-item {
          position: relative;
          padding: 32px 28px 8px 0;
        }

        .inst-pillar-item + .inst-pillar-item {
          border-left: 1px solid var(--line);
          padding-left: 28px;
        }

        .inst-pillar-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--gold);
          margin-bottom: 18px;
        }

        .inst-pillar-tag {
          color: var(--green);
        }

        /* --- 6. COMPARISON --- */
        .inst-compare-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 20px;
          margin-bottom: 40px;
        }

        .inst-legend {
          display: flex;
          align-items: center;
          gap: 20px;
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--muted);
        }

        .inst-legend span {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .inst-swatch {
          display: inline-block;
          width: 11px;
          height: 11px;
          border-radius: 2px;
        }

        .inst-swatch.opt {
          background: var(--green);
        }

        .inst-swatch.base {
          background: rgba(14, 19, 16, 0.22);
        }

        .inst-compare-rows {
          border-top: 1px solid var(--line);
        }

        .inst-compare-row {
          display: grid;
          grid-template-columns: minmax(260px, 34%) 1fr;
          gap: 36px;
          align-items: center;
          padding: 30px 0;
          border-bottom: 1px solid var(--line);
        }

        .inst-compare-label {
          font-size: 17px;
          font-weight: 650;
          letter-spacing: -0.015em;
          color: var(--ink);
          margin-bottom: 6px;
        }

        .inst-compare-detail {
          font-size: 14.5px;
          line-height: 1.5;
          color: var(--soft);
          max-width: 44ch;
          margin: 0;
        }

        .inst-bars {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .inst-bar-pair {
          display: grid;
          grid-template-columns: 1fr 190px;
          gap: 18px;
          align-items: center;
        }

        .inst-bar-track {
          height: 20px;
          border-radius: 2px;
          background: var(--paper);
          overflow: hidden;
        }

        .inst-bar-fill {
          width: 100%;
          height: 100%;
          border-radius: 2px;
          transform-origin: left center;
          transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
        }

        .inst-bar-fill.opt {
          background: var(--green);
        }

        .inst-bar-fill.base {
          background: rgba(14, 19, 16, 0.22);
        }

        .inst-bar-val {
          font-family: var(--mono);
          font-size: 12.5px;
          font-weight: 600;
          color: var(--soft);
          white-space: nowrap;
        }

        .inst-bar-val.opt {
          color: var(--green);
        }

        .inst-outcomes {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          margin-top: 48px;
          border: 1px solid var(--line);
          border-radius: 6px;
          background: var(--paper);
        }

        .inst-outcome {
          padding: 26px 24px;
        }

        .inst-outcome + .inst-outcome {
          border-left: 1px solid var(--line);
        }

        .inst-outcome-num {
          font-family: var(--serif);
          font-size: clamp(32px, 2.8vw, 44px);
          line-height: 1;
          color: var(--green);
          margin-bottom: 8px;
          font-variant-numeric: tabular-nums;
        }

        .inst-outcome-label {
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--ink);
          margin-bottom: 6px;
        }

        .inst-outcome-sub {
          font-size: 13.5px;
          line-height: 1.48;
          color: var(--muted);
        }

        /* --- 7. OVERSIZED WORDMARK FOOTER --- */
        .inst-footer {
          padding: clamp(64px, 7vw, 104px) 0 40px;
          background: var(--paper);
        }

        .inst-closing-top {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 32px;
          padding-bottom: 48px;
          border-bottom: 1px solid var(--line);
        }

        .inst-closing-copy {
          max-width: 720px;
        }

        .inst-closing-title {
          font-family: var(--serif);
          font-weight: 400;
          font-size: clamp(34px, 4vw, 56px);
          line-height: 1.06;
          letter-spacing: -0.03em;
          color: var(--ink);
          margin: 0;
        }

        .inst-page[lang="hi"] .inst-closing-title {
          font-family: "Noto Sans Devanagari Variable", var(--sans);
          font-weight: 700;
          line-height: 1.24;
        }

        .inst-closing-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          flex-shrink: 0;
        }

        .inst-closing-actions :global(.inst-link-btn) {
          text-decoration: none;
          display: inline-flex;
        }

        .inst-wordmark {
          font-family: var(--serif);
          font-size: clamp(68px, 16vw, 220px);
          line-height: 0.9;
          letter-spacing: -0.055em;
          color: var(--green);
          padding: 28px 0 18px;
          user-select: none;
          text-align: center;
          max-width: 100%;
          overflow: hidden;
        }

        .inst-footer-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 18px;
          padding-top: 24px;
          border-top: 1px solid var(--line);
          width: 100%;
          box-sizing: border-box;
        }

        .inst-disclaimer {
          font-size: 12.5px;
          line-height: 1.5;
          color: var(--soft);
          max-width: 68ch;
          margin: 0;
        }

        .inst-footer-links {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 18px;
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .inst-footer-links :global(a) {
          color: var(--green);
          text-decoration: none;
          transition: opacity 200ms ease;
        }

        .inst-footer-links :global(a:hover) {
          opacity: 0.65;
        }

        /* --- Responsive --- */
        @media (max-width: 1080px) {
          .inst-hero-classic {
            min-height: auto;
            padding: 24px 20px 32px;
          }
          .inst-hero-classic-inner {
            grid-template-columns: 1fr;
          }
          .inst-hero-classic-canvas {
            height: 60vh;
            min-height: 360px;
          }
          .inst-hero-split,
          .inst-band-head,
          .inst-asym-grid,
          .inst-maps-head,
          .inst-compare-row {
            grid-template-columns: 1fr;
            gap: 20px;
          }
          .inst-map-tabs {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .inst-map-tab:nth-child(odd) {
            border-left: none;
          }
          .inst-map-tab:nth-child(n + 3) {
            border-top: 1px solid var(--line);
          }
          .inst-hero-cta-col {
            align-items: flex-start;
          }
          .inst-outcomes {
            grid-template-columns: repeat(2, 1fr);
          }
          .inst-outcome:nth-child(3) {
            border-left: none;
          }
          .inst-outcome:nth-child(n + 3) {
            border-top: 1px solid var(--line);
          }
        }

        @media (max-width: 820px) {
          .inst-metrics-grid,
          .inst-pillars-grid,
          .inst-pillars-rich-grid {
            grid-template-columns: 1fr;
          }
          .inst-pillar-rich-card {
            padding: 26px 0;
          }
          .inst-pillar-rich-card + .inst-pillar-rich-card {
            border-left: none;
            border-top: 1px solid var(--line);
            padding-left: 0;
          }
          .inst-metric-cell,
          .inst-pillar-item {
            padding: 26px 0;
          }
          .inst-metric-cell + .inst-metric-cell,
          .inst-pillar-item + .inst-pillar-item {
            border-left: none;
            border-top: 1px solid var(--line);
            padding-left: 0;
          }
          .inst-bar-pair {
            grid-template-columns: 1fr;
            gap: 6px;
          }
          .inst-stage-frame {
            height: 62vh;
            min-height: 380px;
          }
          .inst-outcomes {
            grid-template-columns: 1fr;
          }
          .inst-outcome + .inst-outcome {
            border-left: none;
            border-top: 1px solid var(--line);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .inst-reveal,
          .inst-btn,
          .inst-btn::after,
          .inst-btn :global(.inst-btn-arrow),
          .inst-ledger-row,
          .inst-mode-panel,
          .inst-bar-fill,
          .inst-map-stage {
            transition-duration: 0.01ms !important;
            animation-duration: 0.01ms !important;
          }
          .inst-reveal {
            opacity: 1;
            transform: none;
          }
        }
      `}</style>
    </>
  );
}
