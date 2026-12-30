"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MousePointer2 } from "lucide-react";
import { World } from "@/components/world/World";
import Brand from "@/components/Brand";
import LandingSections from "@/components/pages/LandingSections";
import { disclaimer, optimal } from "@/components/CityProvider";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
import { PRESET_POLICIES } from "@/lib/engine/simulate";
const en = ["Overview", "How It Works", "Math & RAG", "Tech Stack"],
  hi = ["परिचय", "प्रक्रिया", "गणित और RAG", "तकनीक"],
  routes = ["/overview", "/how-it-works", "/math-rag", "/tech-stack"];
export default function Home() {
  const [h, H] = useState(false);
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
            <Link key={routes[i]} href={routes[i]}>
              {x}
            </Link>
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
            <Link className="learn" href="/how-it-works">
              {h ? hi[1] : en[1]} <ArrowUpRight size={15} />
            </Link>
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
      <LandingSections hi={h} />
    </main>
  );
}
