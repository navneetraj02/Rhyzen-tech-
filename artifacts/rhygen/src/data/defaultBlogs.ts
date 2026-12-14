import type { BlogPost } from "../lib/blogApi";

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: "1",
    slug: "why-hybridization-beats-full-evs-for-indias-mid-mile-freight",
    title: "Why Hybridization Beats Full EVs for India's Mid-Mile Freight Today",
    excerpt:
      "Battery weight, grid downtime, and thin 5% fleet margins change the math. Here is what our chassis dyno and highway telemetry proved on real Indian duty cycles.",
    content: `Electrifying heavy and light commercial trucking in India runs into a stubborn physics and economics wall when approached with pure battery-electric drivetrains alone. For operators running 250–400 km daily loops across state highways, every extra ton of lithium-ion pack directly cannibalizes payload and stretches payback horizons beyond what thin ~5% operating margins can absorb.

At RHYGEN, we built our Architecture 2.0 around a different premise: keep the diesel prime mover fleets already trust, downsize its transient workload, and pair it with a compact, thermally safe LFP buffer plus a high-torque permanent-magnet motor bolted directly onto the driveline.

During our Tata Ace baseline and Pune integration runs, regenerative braking alone recaptured up to 70% of urban stop-and-go kinetic energy, while steady-state highway cruising allowed the engine to remain locked inside its peak brake-specific fuel consumption island.

The result is not a laboratory compromise — it is up to ~50% emissions reduction, zero charging downtime, and a roughly 3x improvement in net operator profitability without asking fleets to rebuild their depots.`,
    category: "Operations & Strategy",
    authorName: "Aditya Anand",
    authorRole: "Co-Founder · Electrical Systems & Business",
    authorImage: "/aditya.png",
    authorBadge: "IIT BOMBAY",
    tag: "Unit Economics",
    attachments: [],
    publishedAt: "Dec 10, 2026",
    readTime: "4 min read",
    likes: 34,
  },
  {
    id: "2",
    slug: "inside-the-hcu-real-time-torque-split-on-steep-ghat-gradients",
    title: "Inside the HCU: Real-Time Torque Split on Steep Ghat Gradients",
    excerpt:
      "How our embedded Hybrid Control Unit blends driver pedal maps, gradient estimation, and battery state-of-charge at 1,000 Hz without driver intervention.",
    content: `A commercial truck driver climbing the Mumbai–Pune Expressway ghats should never have to think about whether electric torque assist or diesel combustion is carrying the load. The Hybrid Control Unit (HCU) has to anticipate demand milliseconds before turbo lag appears.

Our embedded control stack ingests CAN-bus throttle gradients, wheel-speed differentials, inverter temperature, and cell-level BMS telemetry every millisecond. When a steep grade causes diesel engine RPM to dip below its efficient torque band, the HCU commands instantaneous 220 Nm electric fill-in torque from the PM motor.

As the vehicle crests the grade and transitions into downhill braking, the same power electronics invert seamlessly into controlled regeneration—protecting mechanical brake pads from thermal fade while topping up the 32 kWh buffer for the next climb.

Every kilometer logged feeds back into our drive-cycle classifier, continuously tightening fuel-burn variance across diverse Indian routes.`,
    category: "Embedded & AI",
    authorName: "Sajal Deolikar",
    authorRole: "Co-Founder · Embedded Systems & Algorithms",
    authorImage: "/sajal.png",
    authorBadge: "IIT BOMBAY",
    tag: "HCU Firmware",
    attachments: [],
    publishedAt: "Dec 04, 2026",
    readTime: "5 min read",
    likes: 29,
  },
  {
    id: "3",
    slug: "packaging-a-60-kw-coupling-without-re-engineering-the-ladder-frame",
    title: "Packaging a 60 kW Coupling Without Re-Engineering the Ladder Frame",
    excerpt:
      "Designing a ruggedized IP67 mechanical coupler and vibration-isolated subframe that bolts onto existing commercial chassis in Pune.",
    content: `Retrofitting existing commercial trucks only scales if installation stays fast, repeatable, and structurally conservative. Early in Prototype 1.0, our mechanical mandate was clear: zero permanent frame cuts and full preservation of ground clearance across rough rural approach angles.

Using modal and fatigue FEA under overloaded Indian axle assumptions, we converged on a compact inline transmission-coupled housing paired with custom elastomer mounts. Moving into Architecture 2.0 in Pune, we upgraded every high-voltage enclosure to IP67 dust-and-monsoon protection and routed liquid cooling loops neatly inside the existing frame rails.

The outcome is a bolt-on hybrid module that mechanics can service with standard workshop tooling while withstanding 24/7 commercial vibration profiles.`,
    category: "Powertrain & Mechanical",
    authorName: "Sannidhya Kaushal",
    authorRole: "Co-Founder · Mechanical Design & Vehicle Integration",
    authorImage: "/sannidhya.jpg",
    authorBadge: "IIT BOMBAY",
    tag: "Chassis Integration",
    attachments: [],
    publishedAt: "Nov 26, 2026",
    readTime: "4 min read",
    likes: 22,
  },
  {
    id: "4",
    slug: "field-notes-from-maharashtra-route-trials-and-dyno-correlation",
    title: "Field Notes from Maharashtra Route Trials & Dyno Correlation",
    excerpt:
      "Comparing ARAI chassis dynamometer efficiency curves against real-world traffic, heat, and stop-start freight corridors.",
    content: `Lab numbers only matter if they survive afternoon highway heat, unpredictable traffic waves, and variable cargo loads. Over the past quarter, our testing team cross-validated our dyno baseline models against live road logs around Pune and Mumbai freight corridors.

By instrumenting exhaust temperatures, inverter losses, and DC-bus ripple under real cargo weights, we eliminated edge-case thermal throttling and refined regenerative cut-in thresholds during low-speed bumper-to-bumper congestion.

Seeing the live fuel-consumption curve flatten in real time on the road is the clearest proof yet that pragmatic hybrid retrofits belong on every freight highway in India.`,
    category: "Field Testing",
    authorName: "Harshvardhan Korgaonkar",
    authorRole: "Mechanical Design Engineer",
    authorImage: "/harshvardhan.jpg",
    authorBadge: "COEP",
    tag: "Road Validation",
    attachments: [],
    publishedAt: "Nov 18, 2026",
    readTime: "3 min read",
    likes: 18,
  },
];
