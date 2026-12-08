// Generated from research/countermeasures.json (FHWA Proven Safety Countermeasures, verified
// against FHWA pages and fact sheets). Figures are FHWA's study results, not predictions for a
// specific street. Regenerate rather than editing figures by hand.
export type Countermeasure = {
  id: string;
  name: string;
  url: string;
  plain: string;
  bestFor: string[];
  setting: "urban" | "rural" | "any";
  lead: number;
  reductions: { percent: string; appliesTo: string }[];
  quote: string;
  /** FHWA's lead figure in plain words, faithful to the source wording */
  figure: string;
};

export const COUNTERMEASURES: Countermeasure[] = [
  {
    "id": "medians-and-pedestrian-refuge-islands",
    "name": "Medians and Pedestrian Refuge Islands in Urban and Suburban Areas",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Medians%20and%20Pedestrian%20Refuge%20Islands_508.pdf",
    "plain": "A raised island in the middle of the road so people can cross one direction of traffic at a time.",
    "bestFor": [
      "pedestrian",
      "midblock"
    ],
    "setting": "urban",
    "lead": 1,
    "reductions": [
      {
        "percent": "46%",
        "appliesTo": "Median with Marked Crosswalk. reduction in pedestrian crashes."
      },
      {
        "percent": "56%",
        "appliesTo": "Pedestrian Refuge Island. reduction in pedestrian crashes."
      }
    ],
    "quote": "Median with Marked Crosswalk\n46% reduction in pedestrian crashes.\n\nPedestrian Refuge Island\n56% reduction in pedestrian crashes.",
    "figure": "56% fewer pedestrian crashes where a refuge island was added"
  },
  {
    "id": "pedestrian-hybrid-beacons",
    "name": "Pedestrian Hybrid Beacons",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Pedestrian%20Hybrid%20Beacons_508_0.pdf",
    "plain": "A signal that stays dark until someone presses the button to cross, then stops traffic with a red light.",
    "bestFor": [
      "pedestrian",
      "midblock"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "55%",
        "appliesTo": "reduction in pedestrian crashes."
      },
      {
        "percent": "29%",
        "appliesTo": "reduction in total crashes."
      },
      {
        "percent": "15%",
        "appliesTo": "reduction in fatal and serious injury crashes."
      }
    ],
    "quote": "55% reduction in pedestrian crashes.\n\n29% reduction in total crashes.\n\n15% reduction in fatal and serious injury crashes.",
    "figure": "55% fewer pedestrian crashes"
  },
  {
    "id": "rectangular-rapid-flashing-beacons",
    "name": "Rectangular Rapid Flashing Beacons (RRFB)",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/RRFB_508_0.pdf",
    "plain": "Bright flashing lights at a crosswalk, triggered by the person crossing, that get drivers to yield.",
    "bestFor": [
      "pedestrian",
      "midblock"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "47%",
        "appliesTo": "for pedestrian crashes."
      }
    ],
    "quote": "RRFBs can reduce crashes up to:\n47% for pedestrian crashes.",
    "figure": "Up to 47% fewer pedestrian crashes"
  },
  {
    "id": "leading-pedestrian-interval",
    "name": "Leading Pedestrian Interval",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Leading_Pedestrian_Interval_1.pdf",
    "plain": "Gives people walking a few seconds of green before cars get theirs, so they are already in the crosswalk when cars turn.",
    "bestFor": [
      "pedestrian",
      "intersection",
      "intersection-only"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "13%",
        "appliesTo": "reduction in pedestrian-vehicle crashes at intersections."
      }
    ],
    "quote": "13% reduction in pedestrian-vehicle crashes at intersections.",
    "figure": "13% fewer pedestrian-vehicle crashes at intersections"
  },
  {
    "id": "crosswalk-visibility-enhancements",
    "name": "Crosswalk Visibility Enhancements",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Crosswalk%20Visibility%20Enhancements_508_1.pdf",
    "plain": "High-visibility crosswalk markings, better lighting and advance stop lines so drivers see people crossing.",
    "bestFor": [
      "pedestrian",
      "intersection"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "40%",
        "appliesTo": "High-visibility crosswalks can reduce pedestrian injury crashes up to:"
      },
      {
        "percent": "42%",
        "appliesTo": "Intersection lighting can reduce pedestrian crashes up to:"
      },
      {
        "percent": "25%",
        "appliesTo": "Advance yield or stop markings and signs can reduce pedestrian crashes up to:"
      }
    ],
    "quote": "High-visibility crosswalks can reduce pedestrian injury crashes up to:\n40%\n\nIntersection lighting can reduce pedestrian crashes up to:\n42%\n\nAdvance yield or stop markings and signs can reduce pedestrian crashes up to:\n25%",
    "figure": "Up to 40% fewer pedestrian injury crashes with high-visibility crosswalks"
  },
  {
    "id": "road-diets",
    "name": "Road Diets (Roadway Reconfiguration)",
    "url": "https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/Road%20Diets_508.pdf",
    "plain": "Turns a four-lane road into two travel lanes plus a center turn lane, which slows speeds and shortens crossings.",
    "bestFor": [
      "speeding",
      "pedestrian",
      "bicyclist"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "19-47%",
        "appliesTo": "reduction in total crashes."
      }
    ],
    "quote": "19-47% reduction in total crashes.",
    "figure": "19 to 47% fewer total crashes"
  },
  {
    "id": "bicycle-lanes",
    "name": "Bicycle Lanes",
    "url": "https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/Bicycle%20Lanes_508.pdf",
    "plain": "Dedicated space for bikes, ideally separated from traffic with posts or curbs.",
    "bestFor": [
      "bicyclist"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "49%",
        "appliesTo": "Bicycle Lane Additions, for total crashes on urban 4-lane undivided collectors and local roads."
      },
      {
        "percent": "30%",
        "appliesTo": "Bicycle Lane Additions, for total crashes on urban 2-lane undivided collectors and local roads."
      },
      {
        "percent": "53%",
        "appliesTo": "Converting traditional or flush buffered bicycle lanes to a separated bicycle lane with flexible delineator posts, for bicycle/vehicle crashes."
      }
    ],
    "quote": "Bicycle Lane Additions can reduce crashes up to:\n49% for total crashes on urban 4-lane undivided collectors and local roads.\n\nBicycle Lane Additions can reduce crashes up to:\n30% for total crashes on urban 2-lane undivided collectors and local roads.\n\nConverting traditional or flush buffered bicycle lanes to a separated bicycle lane with flexible delineator posts can reduce crashes up to:\n53% for bicycle/vehicle crashes.",
    "figure": "Up to 49% fewer total crashes on urban four-lane undivided collectors and local roads"
  },
  {
    "id": "lighting",
    "name": "Lighting",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Lighting_508_0.pdf",
    "plain": "Street lights at intersections and along the road so drivers can see people and hazards at night.",
    "bestFor": [
      "dark"
    ],
    "setting": "any",
    "lead": 1,
    "reductions": [
      {
        "percent": "28%",
        "appliesTo": "for nighttime injury crashes on rural and urban highways."
      },
      {
        "percent": "42%",
        "appliesTo": "for nighttime injury pedestrian crashes at intersections."
      },
      {
        "percent": "33-38%",
        "appliesTo": "for nighttime crashes at rural and urban intersections."
      }
    ],
    "quote": "Lighting can reduce crashes up to:\n28% for nighttime injury crashes on rural and urban highways.\n\nLighting can reduce crashes up to:\n42% for nighttime injury pedestrian crashes at intersections.\n\nLighting can reduce crashes up to:\n33-38% for nighttime crashes at rural and urban intersections.",
    "figure": "Up to 42% fewer nighttime injury pedestrian crashes at intersections"
  },
  {
    "id": "speed-safety-cameras",
    "name": "Speed Safety Cameras",
    "url": "https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/Proven%20Safety%20Countermeasures%20Booklet_0.pdf#page=5",
    "plain": "Cameras that ticket drivers going over the limit, fixed in place or moved between streets.",
    "bestFor": [
      "speeding"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "54%",
        "appliesTo": "Fixed units on urban principal arterials, for all crashes."
      },
      {
        "percent": "48%",
        "appliesTo": "Fixed units on urban principal arterials, for injury crashes."
      },
      {
        "percent": "37%",
        "appliesTo": "P2P units on urban expressways, freeways, and principal arterials, for fatal and injury crashes."
      },
      {
        "percent": "20%",
        "appliesTo": "Mobile units on urban principal arterials, for fatal and injury crashes."
      }
    ],
    "quote": "Fixed units can reduce crashes on urban principal arterials up to:\n54% for all crashes.\n\nFixed units can reduce crashes on urban principal arterials up to:\n48% for injury crashes.\n\nP2P units can reduce crashes on urban expressways, freeways, and principal arterials up to:\n37% for fatal and injury crashes.\n\nMobile units can reduce crashes on urban principal arterials up to:\n20% for fatal and injury crashes.",
    "figure": "Up to 54% fewer crashes with fixed cameras on urban principal arterials"
  },
  {
    "id": "roundabouts",
    "name": "Roundabouts",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Roundabouts_508.pdf",
    "plain": "Replaces a stop sign or signal with a circle where traffic slows down and merges instead of crossing head-on.",
    "bestFor": [
      "intersection",
      "angle",
      "intersection-only"
    ],
    "setting": "any",
    "lead": 0,
    "reductions": [
      {
        "percent": "82%",
        "appliesTo": "Two-Way Stop-Controlled Intersection to a Roundabout. reduction in fatal and injury crashes."
      },
      {
        "percent": "78%",
        "appliesTo": "Signalized Intersection to a Roundabout. reduction in fatal and injury crashes."
      }
    ],
    "quote": "Two-Way Stop-Controlled Intersection to a Roundabout\n82% reduction in fatal and injury crashes.\n\nSignalized Intersection to a Roundabout\n78% reduction in fatal and injury crashes.",
    "figure": "82% fewer fatal and injury crashes when a two-way stop became a roundabout"
  },
  {
    "id": "longitudinal-rumble-strips-and-stripes",
    "name": "Longitudinal Rumble Strips and Stripes on Two-Lane Roads",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Longitudinal%20Rumble%20Strips_508.pdf",
    "plain": "Grooves along the center line or shoulder that rumble when a drifting driver crosses them.",
    "bestFor": [
      "head-on",
      "run-off-road"
    ],
    "setting": "rural",
    "lead": 0,
    "reductions": [
      {
        "percent": "44-64%",
        "appliesTo": "Center Line Rumble Strips. reduction in head-on fatal and injury crashes on two-lane rural roads."
      },
      {
        "percent": "13-51%",
        "appliesTo": "Shoulder Rumble Strips. reduction in single vehicle, run-off-road fatal and injury crashes on two-lane rural roads."
      }
    ],
    "quote": "Center Line Rumble Strips\n44-64% reduction in head-on fatal and injury crashes on two-lane rural roads.\n\nShoulder Rumble Strips\n13-51% reduction in single vehicle, run-off-road fatal and injury crashes on two-lane rural roads.",
    "figure": "44 to 64% fewer head-on fatal and injury crashes on two-lane rural roads with center line rumble strips"
  },
  {
    "id": "median-barriers",
    "name": "Median Barriers",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Median%20Barriers_508.pdf",
    "plain": "A barrier in the median that stops vehicles from crossing into oncoming traffic on divided highways.",
    "bestFor": [
      "head-on"
    ],
    "setting": "rural",
    "lead": 0,
    "reductions": [
      {
        "percent": "97%",
        "appliesTo": "Median Barriers Installed on Rural Four-Lane Freeways. reduction in cross-median crashes."
      }
    ],
    "quote": "Median Barriers Installed on Rural Four-Lane Freeways\n97% reduction in cross-median crashes.",
    "figure": "97% fewer cross-median crashes on rural four-lane freeways"
  },
  {
    "id": "wider-edge-lines",
    "name": "Wider Edge Lines",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Wider%20Edge%20Lines_508_0.pdf",
    "plain": "Wider painted lines at the road edge so drivers can see where the road goes, especially at night.",
    "bestFor": [
      "run-off-road",
      "dark"
    ],
    "setting": "rural",
    "lead": 0,
    "reductions": [
      {
        "percent": "37%",
        "appliesTo": "for non-intersection, fatal and injury crashes on rural, two-lane roads."
      },
      {
        "percent": "22%",
        "appliesTo": "for fatal and injury crashes on rural freeways."
      }
    ],
    "quote": "Wider edge lines can reduce crashes up to:\n37% for non-intersection, fatal and injury crashes on rural, two-lane roads.\n\nWider edge lines can reduce crashes up to:\n22% for fatal and injury crashes on rural freeways.",
    "figure": "Up to 37% fewer non-intersection fatal and injury crashes on rural two-lane roads"
  },
  {
    "id": "safetyedge",
    "name": "SafetyEdge",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/SafetyEdge_508.pdf",
    "plain": "Shapes the pavement edge at an angle so a driver who drifts off can steer back safely.",
    "bestFor": [
      "run-off-road",
      "head-on"
    ],
    "setting": "rural",
    "lead": 1,
    "reductions": [
      {
        "percent": "11%",
        "appliesTo": "reduction in fatal and injury crashes."
      },
      {
        "percent": "21%",
        "appliesTo": "reduction in run-off-road crashes."
      },
      {
        "percent": "19%",
        "appliesTo": "reduction in head-on crashes."
      }
    ],
    "quote": "11% reduction in fatal and injury crashes.\n\n21% reduction in run-off-road crashes.\n\n19% reduction in head-on crashes.",
    "figure": "21% fewer run-off-road crashes"
  },
  {
    "id": "dedicated-left-and-right-turn-lanes",
    "name": "Dedicated Left- and Right-Turn Lanes at Intersections",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Left-%20and%20Right-Turn%20Lanes_508.pdf",
    "plain": "Separate lanes for turning cars so they wait out of the way of through traffic.",
    "bestFor": [
      "intersection",
      "angle",
      "intersection-only"
    ],
    "setting": "any",
    "lead": 0,
    "reductions": [
      {
        "percent": "28-48%",
        "appliesTo": "Left-Turn Lanes. reduction in total crashes."
      },
      {
        "percent": "14-26%",
        "appliesTo": "Right-Turn Lanes. reduction in total crashes."
      },
      {
        "percent": "36%",
        "appliesTo": "Positive Offset Left-Turn Lanes. reduction in fatal and injury crashes."
      }
    ],
    "quote": "Left-Turn Lanes\n28-48% reduction in total crashes.\n\nRight-Turn Lanes\n14-26% reduction in total crashes.\n\nPositive Offset Left-Turn Lanes\n36% reduction in fatal and injury crashes.",
    "figure": "28 to 48% fewer total crashes with left-turn lanes"
  },
  {
    "id": "systemic-application-at-stop-controlled-intersections",
    "name": "Systemic Application of Multiple Low-Cost Countermeasures at Stop-Controlled Intersections",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Systemic%20Application%20at%20Stop-Controlled%20Intersections_508.pdf",
    "plain": "A package of low-cost fixes at stop signs: bigger signs, reflective posts, stop bars and warning signs.",
    "bestFor": [
      "intersection",
      "angle",
      "intersection-only",
      "dark"
    ],
    "setting": "rural",
    "lead": 2,
    "reductions": [
      {
        "percent": "10%",
        "appliesTo": "reduction of fatal and injury crashes at all locations/types/areas."
      },
      {
        "percent": "15%",
        "appliesTo": "reduction of nighttime crashes at all locations/types/areas."
      },
      {
        "percent": "27%",
        "appliesTo": "reduction of fatal and injury crashes at rural intersections."
      },
      {
        "percent": "19%",
        "appliesTo": "reduction of fatal and injury crashes at 2-lane by 2-lane intersections."
      }
    ],
    "quote": "10% reduction of fatal and injury crashes at all locations/types/areas.\n\n15% reduction of nighttime crashes at all locations/types/areas.\n\n27% reduction of fatal and injury crashes at rural intersections.\n\n19% reduction of fatal and injury crashes at 2-lane by 2-lane intersections.",
    "figure": "27% fewer fatal and injury crashes at rural intersections"
  },
  {
    "id": "walkways",
    "name": "Walkways",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Walkways_508.pdf",
    "plain": "Sidewalks or paved shoulders so people are not forced to walk in the road.",
    "bestFor": [
      "walking-along"
    ],
    "setting": "any",
    "lead": 0,
    "reductions": [
      {
        "percent": "65-89%",
        "appliesTo": "Sidewalks. reduction in crashes involving pedestrians walking along roadways."
      },
      {
        "percent": "71%",
        "appliesTo": "Paved Shoulders. reduction in crashes involving pedestrians walking along roadways."
      }
    ],
    "quote": "Sidewalks\n65-89% reduction in crashes involving pedestrians walking along roadways.\n\nPaved Shoulders\n71% reduction in crashes involving pedestrians walking along roadways.",
    "figure": "65 to 89% fewer crashes involving people walking along the road where sidewalks were added"
  },
  {
    "id": "enhanced-delineation-for-horizontal-curves",
    "name": "Enhanced Delineation for Horizontal Curves",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Enhanced%20Delineation%20for%20Curves_508.pdf",
    "plain": "Chevron signs and reflective markers that show drivers how sharp a curve is.",
    "bestFor": [
      "run-off-road",
      "dark"
    ],
    "setting": "rural",
    "lead": 0,
    "reductions": [
      {
        "percent": "25%",
        "appliesTo": "Chevron Signs. reduction in nighttime crashes."
      },
      {
        "percent": "16%",
        "appliesTo": "Chevron Signs. reduction in non-intersection fatal and injury crashes."
      },
      {
        "percent": "15%",
        "appliesTo": "Oversized Chevron Signs. reduction in fatal and injury crashes."
      },
      {
        "percent": "60%",
        "appliesTo": "Sequential Dynamic Chevrons. reduction in fatal and injury crashes."
      },
      {
        "percent": "35-38%",
        "appliesTo": "In-Lane Curve Warning Pavement Markings. reduction in all crashes."
      },
      {
        "percent": "18%",
        "appliesTo": "New Fluorescent Curve Signs or Upgrade Existing Curve Signs to Fluorescent Sheeting. reduction in non-intersection, head-on, run-off-road, and sideswipe in rural areas."
      }
    ],
    "quote": "Chevron Signs\n25% reduction in nighttime crashes.\n\nChevron Signs\n16% reduction in non-intersection fatal and injury crashes.\n\nOversized Chevron Signs\n15% reduction in fatal and injury crashes.\n\nSequential Dynamic Chevrons\n60% reduction in fatal and injury crashes.\n\nIn-Lane Curve Warning Pavement Markings\n35 - 38% reduction in all crashes.\n\nNew Fluorescent Curve Signs or Upgrade Existing Curve Signs to Fluorescent Sheeting\n18% reduction in non-intersection, head-on, run-off-road, and sideswipe in rural areas.",
    "figure": "25% fewer nighttime crashes with chevron signs on curves"
  },
  {
    "id": "backplates-with-retroreflective-borders",
    "name": "Backplates with Retroreflective Borders",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Backplates%20with%20Retroreflective%20Borders_508.pdf",
    "plain": "A reflective border around traffic signals so they stand out at night and in glare.",
    "bestFor": [
      "intersection",
      "dark",
      "intersection-only"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "15%",
        "appliesTo": "reduction in total crashes."
      }
    ],
    "quote": "15% reduction in total crashes.",
    "figure": "15% fewer total crashes"
  },
  {
    "id": "reduced-left-turn-conflict-intersections",
    "name": "Reduced Left-Turn Conflict Intersections",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Reduced%20Left-Turn%20Conflict%20Intersections_508.pdf",
    "plain": "Redesigns an intersection so drivers turn right and U-turn instead of crossing traffic to turn left.",
    "bestFor": [
      "intersection",
      "angle",
      "intersection-only"
    ],
    "setting": "any",
    "lead": 0,
    "reductions": [
      {
        "percent": "54%",
        "appliesTo": "Two-Way Stop-Controlled to RCUT: reduction in fatal and injury crashes."
      },
      {
        "percent": "22%",
        "appliesTo": "Signalized Intersection to Signalized RCUT: reduction in fatal and injury crashes."
      },
      {
        "percent": "63%",
        "appliesTo": "Unsignalized Intersection to Unsignalized RCUT: reduction in fatal and injury crashes."
      },
      {
        "percent": "30%",
        "appliesTo": "MUT. reduction in intersection-related injury crash rate."
      }
    ],
    "quote": "Two-Way Stop-Controlled to RCUT:\n54% reduction in fatal and injury crashes.\n\nSignalized Intersection to Signalized RCUT:\n22% reduction in fatal and injury crashes.\n\nUnsignalized Intersection to Unsignalized RCUT:\n63% reduction in fatal and injury crashes.\n\nMUT\n30% reduction in intersection-related injury crash rate.",
    "figure": "54% fewer fatal and injury crashes when a two-way stop became a reduced left-turn design"
  },
  {
    "id": "yellow-change-intervals",
    "name": "Yellow Change Intervals",
    "url": "https://highways.dot.gov/sites/fhwa.dot.gov/files/Yellow%20Change%20Intervals_508_0.pdf",
    "plain": "Sets yellow lights to the right length so drivers are not caught in the intersection on red.",
    "bestFor": [
      "intersection",
      "angle",
      "intersection-only"
    ],
    "setting": "urban",
    "lead": 0,
    "reductions": [
      {
        "percent": "8-14%",
        "appliesTo": "reduction in total crashes."
      },
      {
        "percent": "12%",
        "appliesTo": "reduction in injury crashes."
      }
    ],
    "quote": "8-14% reduction in total crashes.\n\n12% reduction in injury crashes.",
    "figure": "8 to 14% fewer total crashes"
  }
];

export function leadFigure(cm: Countermeasure) {
  return cm.reductions[cm.lead] ?? cm.reductions[0];
}
