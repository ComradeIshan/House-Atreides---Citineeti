"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Cpu,
  Globe,
  Layers3,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import "./pages.css";

const TEAM = [
  {
    name: "Rouneet Raj Sinha",
    en: "System Architecture, Coupled Math Kernel & AI Senior Partner",
    hi: "सिस्टम आर्किटेक्चर, गणित इंजन और AI सीनियर पार्टनर",
    linkedin: "https://www.linkedin.com/in/rxsinhaa/",
  },
  {
    name: "Reva Nimgaonkar",
    en: "Urban Policy Research, Pre-GAD Guardrails & UX Strategy",
    hi: "शहरी नीति शोध, प्री-GAD सुरक्षा नियम और UX रणनीति",
    linkedin: "https://www.linkedin.com/in/revanimgaonkar/",
  },
  {
    name: "Ishan Shahi",
    en: "3D Spatial Diorama, BPR Graph Routing & Visualization",
    hi: "3D डिजिटल शहर, BPR ट्रैफ़िक रूटिंग और विज़ुअलाइज़ेशन",
    linkedin: "https://www.linkedin.com/in/ishan-shahi-870630375/",
  },
  {
    name: "Shivam Purohit",
    en: "Municipal Economics, Calibration & Invariant Verification",
    hi: "नगर निगम अर्थशास्त्र, कैलिब्रेशन और मॉडल सत्यापन",
    linkedin: "https://www.linkedin.com/in/shivam-purohit-363824395/",
  },
];

export default function LandingSections({ hi }: { hi: boolean }) {
  return (
    <div className="cn-page" lang={hi ? "hi" : "en"} style={{ minHeight: "auto", background: "transparent" }}>
      {/* SECTION 1: THE PROBLEM */}
      <section className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" />
            {hi ? "शहरी प्रशासन की सबसे बड़ी चुनौती" : "The Urban Governance Bottleneck"}
          </div>
          <h2 className="cn-display-serif" style={{ fontSize: "clamp(32px, 3.8vw, 50px)", maxWidth: 960 }}>
            {hi
              ? "भारतीय शहर देश की 60% GDP बनाते हैं—सिर्फ 0.6% राजस्व पर। अनुमान लगाना महँगा पड़ता है।"
              : "Indian cities drive 60% of GDP on 0.6% of revenue. Guesswork is unaffordable."}
          </h2>

          <div className="cn-grid-3" style={{ marginTop: 26 }}>
            <div className="cn-card">
              <div className="cn-badge bad" style={{ marginBottom: 10 }}>
                {hi ? "01 · परामर्श की सीमा" : "01 · Consulting Bottleneck"}
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 22 }}>
                {hi ? "स्थिर DPR रिपोर्टें पहले दिन ही पुरानी" : "Static DPR PDFs freeze on day one"}
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#535f5a", lineHeight: 1.6 }}>
                {hi
                  ? "नगर निकाय सिर्फ 0.6% GDP राजस्व जुटाते हैं, फिर भी ₹1 Cr+ और 6–36 महीने स्थिर PDF रिपोर्टों में लगाते हैं जो बाढ़, महंगाई या प्रवासन का असर दोबारा नहीं गिन सकतीं।"
                  : "Municipal bodies collect just 0.6% of GDP in own revenue, yet spend ₹1 Cr+ and 6–36 months on static consulting DPR PDFs that freeze on Day 1 and cannot adapt to floods, inflation, or migration."}
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge amber" style={{ marginBottom: 10 }}>
                {hi ? "02 · रखरखाव की अनदेखी" : "02 · Starved Maintenance"}
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 22 }}>
                {hi ? "दिखावटी निर्माण और वर्ष 5 की खाई" : "Flashy CapEx & the Year 5 debt cliff"}
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#535f5a", lineHeight: 1.6 }}>
                {hi
                  ? "नए निर्माण के मुकाबले रखरखाव खर्च 1% तक गिर जाता है—जिससे खराब सड़कों पर 6–15% फसल खराब होती है और पाँचवें साल में मरम्मत का कर्ज़ विस्फोट होता है।"
                  : "New construction is prioritized while maintenance drops toward 1% of construction outlay—causing 6–15% post-harvest crop spoilage on poor roads and triggering a Year 5 Maintenance Debt Cliff."}
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge neutral" style={{ marginBottom: 10 }}>
                {hi ? "03 · नागरिक प्रभाव" : "03 · Human Cost"}
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 22 }}>
                {hi ? "हर नागरिक कीमत चुकाता है" : "Every citizen pays the price"}
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: "#535f5a", lineHeight: 1.6 }}>
                {hi
                  ? "शहरी युवा बेरोज़गारी 13.6% (स्नातकों में 23.2%) है, किसानों की उपज लंबे चक्कर में खराब होती है, और नदी किनारे बसे परिवार हर मानसून में बाढ़ झेलते हैं।"
                  : "Urban youth face 13.6% unemployment (23.2% among young urban graduates), farmers lose perishable produce to freight detours, and low-income riverside families endure recurring floods."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW CITINEETI SOLVES IT */}
      <section className="cn-band cn-band-white">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" />
            {hi ? "एल्गोरिद्मिक शहरी परामर्श" : "Algorithmic Urban Consulting"}
          </div>
          <h2 className="cn-display-serif" style={{ fontSize: "clamp(32px, 3.6vw, 48px)", maxWidth: 920 }}>
            {hi
              ? "निर्माण शुरू करने से पहले हर रुपये को दस साल पर परखें।"
              : "Test every rupee across ten years before breaking ground."}
          </h2>

          {/* 3 Core Capability Pillars */}
          <div className="cn-grid-3" style={{ marginTop: 22, marginBottom: 22 }}>
            {[
              [
                Cpu,
                hi ? "15 जुड़े हुए शहर संकेतक" : "Coupled City Math — 15 Linked Metrics",
                hi
                  ? "सड़कें, रोज़गार, व्यापार, कर, कर्ज़ और नागरिक संतुष्टि एक साथ गणना होते हैं।"
                  : "Roads, freight, youth jobs, tax buoyancy, debt, and citizen sentiment evolve together every year.",
              ],
              [
                ShieldCheck,
                hi ? "शून्य-भ्रम नीति AI साथी" : "Grounded Policy RAG — Zero Hallucination",
                hi
                  ? "हर आंकड़ा सत्यापित फ़ैक्ट आईडी से आता है और असली भारतीय योजनाओं का हवाला देता है।"
                  : "An AI Senior Partner citing real Indian statutes via verified fact IDs—never inventing numbers.",
              ],
              [
                Scale,
                hi ? "12% रखरखाव और प्री-GAD सुरक्षा" : "High-ROI Allocation & Pre-GAD Gate",
                hi
                  ? "रखरखाव की न्यूनतम सीमा और रेलवे/मेट्रो भूमि टकराव टेंडर से पहले ही पकड़ लिए जाते हैं।"
                  : "Locks in the 12% O&M floor and flags sharp bends or Railways/Metro ROW clashes pre-tender.",
              ],
            ].map(([IconComp, title, desc]) => {
              const Icon = IconComp as typeof Cpu;
              return (
                <div
                  key={String(title)}
                  style={{
                    padding: "18px 20px",
                    borderRadius: 16,
                    background: "#eef3ef",
                    border: "1px solid #d1e0d7",
                  }}
                >
                  <Icon size={20} color="#1e4d3b" />
                  <h3 style={{ margin: "10px 0 6px", fontSize: 19, color: "#183d30" }}>
                    {String(title)}
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, color: "#535f5a", lineHeight: 1.55 }}>
                    {String(desc)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 3 Operating Modes Showcase */}
          <div className="cn-grid-3">
            {[
              [
                "Mode 01",
                hi ? "यथास्थिति प्रवाह (Status-Quo)" : "Status-Quo Drift",
                hi
                  ? "निष्क्रियता के 10 साल दिखाता है और प्रति रुपये सबसे अधिक सामाजिक लाभ देने वाले सुधार क्रम से बताता है।"
                  : "Projects 10 years of inaction and ranks bottlenecks by Social ROI per rupee spent.",
              ],
              [
                "Mode 02",
                hi ? "नीति सैंडबॉक्स (₹100 Cr)" : "Policy Sandbox",
                hi
                  ? "सड़क, पुल (Site A बनाम Site B), जल-निकासी, युवा कौशल और GIS प्रॉपर्टी टैक्स में वार्षिक बजट बाँटकर देखें।"
                  : "Allocates a ₹100 Cr annual envelope across roads, bridges (Site A vs. Site B), drainage, youth counseling, and GIS property-tax reform.",
              ],
              [
                "Mode 03",
                hi ? "संकट तनाव-परीक्षा (Crisis)" : "Crisis Stress-Test",
                hi
                  ? "भीषण मानसून बाढ़, 18% फैक्ट्री बंदी और 15% प्रवासन उछाल जोड़कर योजना की मजबूती जाँचें।"
                  : "Simulates severe monsoon floods, 18% industrial factory closures, and 15% migration surges to measure economic resilience.",
              ],
            ].map(([tag, title, desc]) => (
              <div key={tag} className="cn-card">
                <span className="cn-badge sage" style={{ marginBottom: 10 }}>
                  {tag}
                </span>
                <h3 style={{ margin: "0 0 8px", fontSize: 22 }}>{title}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: "#535f5a", lineHeight: 1.58 }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: TECHNICAL ARCHITECTURE & COMPARATIVE PROOF */}
      <section className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" />
            {hi ? "सटीक गणित इंजन + प्रमाणित AI" : "Deterministic Engine + Grounded AI"}
          </div>
          <h2 className="cn-display-serif" style={{ fontSize: "clamp(32px, 3.6vw, 48px)", maxWidth: 960 }}>
            {hi
              ? "स्थानीय आंकड़ों से प्रमाणित निर्णय तक—2 मिलीसेकंड से भी कम समय में।"
              : "From local inputs to verified boardroom decisions in under 2 milliseconds."}
          </h2>

          {/* 4-Stage Architecture Strip */}
          <div className="cn-flow-ribbon" style={{ marginBottom: 26 }}>
            {[
              ["01", hi ? "मालवा-नगर और इंदौर 3D ट्विन" : "Malwa-Nagar & Indore Digital Twins"],
              ["02", hi ? "10-वर्षीय गणित व BPR ट्रैफ़िक" : "10-Year Coupled Dynamics & BPR Traffic"],
              ["03", hi ? "5 सुरक्षा नियम व प्री-GAD गेट" : "5 Guardrails & Pre-GAD Alignment Gate"],
              ["04", hi ? "RAG नीति व सत्यापित फ़ैक्ट आईडी AI साथी" : "Policy RAG & Verified Fact IDs AI Partner"],
            ].map(([num, label]) => (
              <div key={num} className="cn-card" style={{ padding: "16px 18px" }}>
                <span className="cn-step-pill" style={{ marginBottom: 8 }}>
                  {num}
                </span>
                <div style={{ fontFamily: "var(--cn-serif)", fontSize: 18, color: "#183d30", lineHeight: 1.25 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          {/* 3 Visual Benchmark Comparison Bars */}
          <div className="cn-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: 23 }}>
                {hi ? "तुलनात्मक परिणाम: CitiNeeti संतुलित योजना बनाम यथास्थिति" : "Comparative Proof: CitiNeeti Optimal vs. Baseline / CapEx-Only"}
              </h3>
              <div style={{ display: "flex", gap: 14, fontSize: 11.5, fontWeight: 600 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#1e4d3b" }}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: "#1e4d3b" }} />
                  {hi ? "संतुलित योजना" : "CitiNeeti Optimal"}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#a02722" }}>
                  <span style={{ width: 10, height: 10, borderRadius: 99, background: "#c96f52" }} />
                  {hi ? "पुरानी / केवल निर्माण" : "Baseline / CapEx-Only"}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {[
                {
                  label: hi ? "सीधा माल ढुलाई समय (W3 → W2)" : "Direct Freight Trip Time",
                  optText: "8.5 min (-83.8%)",
                  optPct: 16,
                  baseText: "52.6 min detour",
                  basePct: 100,
                },
                {
                  label: hi ? "W2 → W1 निकास सड़क दबाव" : "W2 → W1 Exit Arterial Load",
                  optText: "99% capacity (Cleared with W2 Widening)",
                  optPct: 70,
                  baseText: "142% spillover jam",
                  basePct: 100,
                },
                {
                  label: hi ? "वर्ष 10 नगर निगम कर्ज़" : "Year 10 Municipal Debt",
                  optText: "₹20.0 Cr (₹398.9 Cr avoided)",
                  optPct: 6,
                  baseText: "₹418.9 Cr debt spiral",
                  basePct: 100,
                },
              ].map((b) => (
                <div key={b.label}>
                  <div style={{ fontSize: 13, fontWeight: 650, color: "#183d30", marginBottom: 6 }}>
                    {b.label}
                  </div>
                  <div style={{ display: "grid", gap: 6 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
                      <div style={{ height: 11, borderRadius: 99, background: "#efece5", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${b.optPct}%`, borderRadius: 99, background: "#1e4d3b" }} />
                      </div>
                      <span className="cn-mono" style={{ fontSize: 11.5, fontWeight: 700, color: "#1e4d3b", minWidth: 215, textAlign: "right" }}>
                        {b.optText}
                      </span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
                      <div style={{ height: 11, borderRadius: 99, background: "#efece5", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${b.basePct}%`, borderRadius: 99, background: "#c96f52" }} />
                      </div>
                      <span className="cn-mono" style={{ fontSize: 11.5, color: "#a02722", minWidth: 215, textAlign: "right" }}>
                        {b.baseText}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: PROVEN 10-YEAR IMPACT & IMPLEMENTATION */}
      <section className="cn-band cn-band-white">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" />
            {hi ? "प्रमाणित 10-वर्षीय परिणाम" : "Measured 10-Year Outcomes"}
          </div>
          <h2 className="cn-display-serif" style={{ fontSize: "clamp(32px, 3.6vw, 48px)", maxWidth: 920 }}>
            {hi
              ? "बेहतर कल के लिए हर रुपये की वैज्ञानिक योजना।"
              : "Every rupee spent engineered to create a better tomorrow."}
          </h2>

          {/* 4 Monumental KPI Cards */}
          <div className="cn-grid-4" style={{ marginTop: 24 }}>
            <div className="cn-card">
              <div className="cn-badge good" style={{ marginBottom: 10 }}>
                <TrendingUp size={11} /> {hi ? "आर्थिक वृद्धि" : "Economic Growth"}
              </div>
              <div className="cn-kpi-num">+55%</div>
              <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#535f5a", lineHeight: 1.55 }}>
                {hi
                  ? "10-वर्षीय GDP ₹8,477 Cr से बढ़कर ₹13,141 Cr (+₹4,664 Cr) तक पहुँचती है।"
                  : "Projected 10-year GDP expands from ₹8,477 Cr to ₹13,141 Cr (+₹4,664 Cr)."}
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge amber" style={{ marginBottom: 10 }}>
                {hi ? "माल ढुलाई व बाढ़" : "Mobility & Climate"}
              </div>
              <div className="cn-kpi-num">-44.7%</div>
              <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#535f5a", lineHeight: 1.55 }}>
                {hi
                  ? "माल लागत 44.7% कम, बाढ़ हानि 87% कम और यात्रा समय 23.1% घटता है।"
                  : "Freight cost cuts 44.7%, monsoon flood loss drops 87%, and commutes fall 23.1% across ~7,700 homes."}
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge sage" style={{ marginBottom: 10 }}>
                {hi ? "कर्ज़ बचत" : "Debt Avoided"}
              </div>
              <div className="cn-kpi-num">₹398.9 Cr</div>
              <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#535f5a", lineHeight: 1.55 }}>
                {hi
                  ? "~160 प्राथमिक स्वास्थ्य केंद्र या ~100 मॉडल स्कूल के बराबर पूंजी बचती है।"
                  : "Equivalent to ~160 Primary Health Centres or ~100 model schools, unlocking AMRUT 2.0, UCF & 16th FC grants."}
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge neutral" style={{ marginBottom: 10 }}>
                {hi ? "युवा व संतुष्टि" : "Youth & Mood"}
              </div>
              <div className="cn-kpi-num">11.97%</div>
              <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#535f5a", lineHeight: 1.55 }}>
                {hi
                  ? "युवा बेरोज़गारी 15.80% से घटकर 11.97% और नागरिक संतुष्टि 58 से 79.2/100।"
                  : "Ward 4 youth unemployment falls from 15.80% → 11.97% while Citizen Sentiment lifts 58 → 79.2/100."}
              </p>
            </div>
          </div>

          {/* 4 Real-World Implementation Badges */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginTop: 22 }}>
            {[
              ["01", hi ? "यथार्थवादी कैलिब्रेटेड शहर मॉडल" : "Realistic Calibrated City Model"],
              ["02", hi ? "ठोस गणितीय आधार" : "Mathematical Foundation"],
              ["03", hi ? "मॉड्यूलर JSON संरचना" : "Modular JSON Architecture"],
              ["04", hi ? "भरोसेमंद ग्राउंडेड AI" : "Trustworthy Grounded AI"],
            ].map(([n, lbl]) => (
              <div
                key={n}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#f6f4ee",
                  border: "1px solid #e2ddd3",
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "#183d30",
                }}
              >
                <span className="cn-step-pill" style={{ minWidth: 26, height: 22, fontSize: 10 }}>
                  {n}
                </span>
                {lbl}
              </div>
            ))}
          </div>

          {/* Quick-Navigation Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginTop: 22 }}>
            {[
              ["/overview", BookOpen, hi ? "परिचय" : "Overview", hi ? "7-अध्याय कहानी" : "7-chapter story"],
              ["/how-it-works", Compass, hi ? "प्रक्रिया" : "How It Works", hi ? "6 इंटरैक्टिव मॉड्यूल" : "6 interactive modules"],
              ["/math-rag", Scale, hi ? "गणित और RAG" : "Math & RAG", hi ? "समीकरण व टोकन जांच" : "Equations & verifier"],
              ["/tech-stack", Layers3, hi ? "तकनीक" : "Tech Stack", hi ? "3-स्तरीय आर्किटेक्चर" : "3-plane blueprint"],
              ["/indore", Globe, hi ? "इंदौर ट्विन" : "Indore Real Twin", hi ? "असली 6-वार्ड शहर" : "Real OSM 3D twin"],
            ].map(([href, IconComp, title, sub]) => {
              const Icon = IconComp as typeof Compass;
              return (
                <Link
                  key={String(href)}
                  href={String(href)}
                  className="cn-ward-card"
                  style={{ display: "flex", flexDirection: "column", gap: 4, textDecoration: "none" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#1e4d3b" }}>
                    <Icon size={17} />
                    <ArrowUpRight size={14} />
                  </div>
                  <strong style={{ fontSize: 14, color: "#183d30", marginTop: 4 }}>{String(title)}</strong>
                  <span style={{ fontSize: 11.5, color: "#606c66" }}>{String(sub)}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: EXECUTIVE CLOSING BANNER & TEAM HOUSE ATREIDES FOOTER */}
      <section className="cn-band cn-band-paper" style={{ paddingBottom: 42 }}>
        <div className="cn-band-inner">
          {/* Deep Forest Emerald Closing CTA Card */}
          <div
            style={{
              background: "#1e4d3b",
              color: "#f5f3ee",
              borderRadius: 24,
              padding: "46px 40px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 24,
              boxShadow: "0 16px 40px rgba(30, 77, 59, 0.22)",
            }}
          >
            <div style={{ maxWidth: 680 }}>
              <div
                style={{
                  fontSize: 10.5,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: "#c1dec9",
                  fontWeight: 650,
                  marginBottom: 10,
                }}
              >
                {hi ? "सिमुलेट · प्राथमिकता · मापन" : "Built for Decisive Urban Leaders"}
              </div>
              <h2
                className="cn-serif"
                style={{
                  fontFamily: hi ? '"Noto Sans Devanagari Variable", Georgia, serif' : "var(--cn-serif)",
                  fontSize: "clamp(26px, 3vw, 40px)",
                  lineHeight: 1.15,
                  color: "#f5f3ee",
                  margin: 0,
                  fontWeight: 700,
                }}
              >
                {hi
                  ? "खर्च से पहले सिमुलेट करें। निवेश से पहले प्राथमिकता तय करें। विस्तार से पहले मापें।"
                  : "Simulate before spending. Prioritise before investing. Measure before expanding."}
              </h2>
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link
                href="/indore"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 9,
                  padding: "13px 24px",
                  borderRadius: 999,
                  background: "#ffffff",
                  color: "#1e4d3b",
                  fontWeight: 650,
                  fontSize: 14,
                }}
              >
                <Sparkles size={15} />
                {hi ? "शहर में प्रवेश करें" : "Enter City World"}
                <ArrowRight size={15} />
              </Link>
              <Link
                href="/indore"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "13px 22px",
                  borderRadius: 999,
                  background: "transparent",
                  border: "1px solid rgba(245, 243, 238, 0.45)",
                  color: "#f5f3ee",
                  fontWeight: 600,
                  fontSize: 14,
                }}
              >
                {hi ? "इंदौर ट्विन देखें" : "Explore Real Indore Twin"}
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          {/* Comprehensive Footer — Team House Atreides */}
          <div
            style={{
              marginTop: 44,
              paddingTop: 32,
              borderTop: "1px solid #d8d4c9",
              display: "grid",
              gridTemplateColumns: "1.05fr 1.35fr 1.1fr",
              gap: 28,
            }}
            className="cn-footer-grid"
          >
            {/* Left Column: Brand & Calibration Note */}
            <div>
              <div className="cn-brand" style={{ fontSize: 26, marginBottom: 8 }}>
                <svg
                  width="26"
                  height="28"
                  viewBox="0 0 40 40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M2 35h36M5 35V18l9-5v22m0-21V8l6-5 6 5v27m0-18 9 4v14M18 35v-9q2-6 4 0v9M9 21v3m0 3v3m11-20v3m0 3v3m11 4v3m0 2v3" />
                </svg>
                <span>CitiNeeti</span>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#183d30", marginBottom: 8 }}>
                {hi
                  ? "स्वचालित शहरी प्रबंधन परामर्श एवं 10-वर्षीय डिजिटल ट्विन"
                  : "Automated Urban Management Consulting & 10-Year Predictive Spatial Twin"}
              </div>
              <p style={{ fontSize: 11.5, color: "#606c66", lineHeight: 1.55, margin: 0 }}>
                {hi
                  ? "इंदौर और राष्ट्रीय मानकों पर कैलिब्रेटेड सिंथेटिक शहर — यह एक उदाहरणात्मक परिदृश्य है, ऑडिट किया गया नगर निगम पूर्वानुमान नहीं।"
                  : "Synthetic city calibrated to Indore & national benchmarks — illustrative scenario, not an audited municipal forecast."}
              </p>
            </div>

            {/* Center Column: Team House Atreides */}
            <div>
              <div className="cn-micro-eyebrow" style={{ marginBottom: 10 }}>
                Team House Atreides
              </div>
              <div className="cn-grid-2" style={{ gap: 9 }}>
                {TEAM.map((m) => (
                  <a
                    key={m.name}
                    href={m.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cn-ward-card"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      background: "rgba(255,255,255,0.78)",
                      border: "1px solid #e2ddd3",
                      display: "block",
                      textDecoration: "none",
                    }}
                    aria-label={`${m.name} on LinkedIn`}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 6,
                        fontWeight: 700,
                        fontSize: 12.5,
                        color: "#183d30",
                      }}
                    >
                      <span>{m.name}</span>
                      <ArrowUpRight size={13} color="#1e4d3b" />
                    </div>
                    <div style={{ fontSize: 11, color: "#535f5a", lineHeight: 1.4, marginTop: 2 }}>
                      {hi ? m.hi : m.en}
                    </div>
                  </a>
                ))}
              </div>
            </div>

            {/* Right Column: Competition & Research Attribution */}
            <div>
              <div className="cn-micro-eyebrow" style={{ marginBottom: 10 }}>
                {hi ? "प्रतियोगिता एवं शोध स्रोत" : "Competition & Research Attribution"}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "#183d30", marginBottom: 6 }}>
                CodeSolstice 2026–27 · The Debugging Society (TDS), NSUT · Theme 05: Wildcard
              </div>
              <p style={{ fontSize: 11, color: "#606c66", lineHeight: 1.6, margin: 0 }}>
                <em>
                  Forrester (1969), Kahneman &amp; Tversky (1992), Dijkstra (1959) &amp; BPR,
                  RBI Municipal Finances (2024), 16th Finance Commission (2026–31),
                  MoHUA EoLI/MPI, MOSPI PLFS (2025), NABCONS (2022), IRC:86-2018 &amp; IRC:130-2020.
                </em>
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
