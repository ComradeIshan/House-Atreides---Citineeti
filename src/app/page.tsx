"use client";
import { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Layers3,
  MousePointer2,
  X,
} from "lucide-react";
import { World } from "@/components/world/World";
import Brand from "@/components/Brand";
import { disclaimer, optimal } from "@/components/CityProvider";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
import { PRESET_POLICIES } from "@/lib/engine/simulate";
const en = ["Overview", "How It Works", "Math & RAG", "Tech Stack"],
  hi = ["परिचय", "प्रक्रिया", "गणित और RAG", "तकनीक"];
export default function Home() {
  const [h, H] = useState(false),
    [info, I] = useState(-1);
  const snap = useMemo(
    () =>
      buildCityRenderSnapshot(optimal[5], PRESET_POLICIES.optimal, "traffic"),
    [],
  );
  const cta = (
    <a className="cta" href="/world">
      {h ? "शहर में प्रवेश करें" : "Enter City World"} <ArrowRight size={18} />
    </a>
  );
  return (
    <main lang={h ? "hi" : "en"} className="landing">
      <header>
        <Brand />
        <nav>
          {(h ? hi : en).map((x, i) => (
            <button key={i} onClick={() => I(i)}>
              {x}
            </button>
          ))}
        </nav>
        <button className="lang" onClick={() => H(!h)}>
          <b>{h ? "हिं" : "EN"}</b> / {h ? "EN" : "हिं"}
        </button>
        {cta}
      </header>
      <section className="hero">
        <div className="copy">
          <div className="eyebrow">
            <span className="pip" />
            {h ? "मालवा नगर · मध्य प्रदेश" : "Malwa-Nagar   /   Madhya Pradesh"}
          </div>
          <h1>
            {h ? "आज की नीति।" : "Plan a city."}
            <br />
            <em>{h ? "कल का शहर।" : "See a decade."}</em>
          </h1>
          <p>
            {h
              ? "₹100 करोड़ का वार्षिक बजट बाँटें और देखें कि आपके फैसले छह वार्डों में सड़कें, रोज़गार और जीवन कैसे बदलते हैं।"
              : "Allocate ₹100 crore a year across six wards. See how a bridge, a drainage upgrade or a shift in spending changes everyday life."}
          </p>
          <div className="row">
            {cta}
            <button className="learn" onClick={() => I(1)}>
              {h ? hi[1] : en[1]} <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="stats">
            {[
              ["2.4 L", h ? "आबादी" : "Population"],
              ["₹6,800 Cr", h ? "शहर की GDP" : "City GDP"],
              ["₹136 Cr", h ? "राजस्व" : "Revenue"],
            ].map(([a, b]) => (
              <div key={a}>
                <strong>{a}</strong>
                {b}
              </div>
            ))}
          </div>
        </div>
        <div className="model">
          <World snap={snap} camera="City" hero />
          <div className="hint">
            <MousePointer2 size={13} />
            {h ? "घुमाने के लिए खींचें" : "Drag to orbit"} • {h ? "वर्ष ५" : "Year 5"}
          </div>
        </div>
      </section>
      <div className="fine">{disclaimer}</div>
      <section className="comparison">
        <article>
          <FileText />
          <div>
            <h2>{h ? "स्थिर परियोजना रिपोर्ट" : "Static project PDF"}</h2>
            {h
              ? "केवल एक समय पर लागत का अनुमान।"
              : "A cost estimate frozen at the time of approval."}
          </div>
        </article>
        <article>
          <Layers3 />
          <div>
            <h2>{h ? "दस वर्ष का सिमुलेशन" : "Live 10-year twin"}</h2>
            {h
              ? "निर्माण से लेकर रखरखाव तक हर साल का असर देखें।"
              : "Follow freight, jobs and debt from construction to upkeep."}
          </div>
        </article>
      </section>
      {info >= 0 && (
        <div className="shade" onClick={() => I(-1)}>
          <article className="card about" onClick={(e) => e.stopPropagation()}>
            <button aria-label="Close" onClick={() => I(-1)}>
              <X />
            </button>
            <h2>{(h ? hi : en)[info]}</h2>
            <p>
              {
                (h
                  ? [
                      "छह वार्डों में विकास, वित्त और नागरिक संतुष्टि पर नीतियों के असर की तुलना करें।",
                      "शहर देखें, बजट चुनें और समयरेखा पर हर साल का परिणाम जाँचें।",
                      "यातायात और वित्त मॉडल परिणाम निकालते हैं। जनसंख्या के अनुसार योजनाएँ चुनी जाती हैं।",
                      "Next.js और Three.js से बना। सिमुलेशन आपके ब्राउज़र में चलता है।",
                    ]
                  : [
                      "Test a municipal budget in Malwa-Nagar, a synthetic city with a market, mills, a university and a flood-prone riverbank. Compare three investment strategies without an account.",
                      "Take the guided tour or skip to the sandbox. Pick a bridge site, change maintenance spending, then drag the timeline. Try a monsoon and compare your plan with the baseline.",
                      "BPR congestion curves and Dijkstra routing estimate travel times. A yearly model links infrastructure, jobs and revenue. The audit retrieves population-eligible policy notes and inserts verified figures into a memo.",
                      "Next.js, TypeScript and Tailwind power the interface. Three.js draws the city with a Canvas fallback. Recharts plots local simulations. Zod checks optional AI drafts.",
                    ])[info]
              }
            </p>
            {cta}
          </article>
        </div>
      )}
    </main>
  );
}
