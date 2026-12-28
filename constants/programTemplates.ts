/**
 * Program Templates - Pre-built section configurations
 * These templates are used when programs don't have custom sections in Firestore
 * All use brand colors: Green (#2D8B6F), Teal (#7BC7B3), Orange (#E8B44D)
 */

import { ProgramSection } from "../types/program";

// Generate unique IDs
const genId = () => `section_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// Common images
const IMAGES = {
  food1: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/programs%2FBzICncsw9jECaJ6w5BgM%2Fsections%2Fhero%2F8B16A283_B047_4F8E_887B_011E73ABB88C_1769677550261_jo0pj0.png?alt=media&token=8bdd1b26-f192-4eab-a114-87be8091ecd7",
  wellness1: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/programs%2F097oUBJWXXjTxewFhEVF%2Fsections%2Fstory%2FFE5CE397_14DC_4DEE_81EB_C18FFB912023_1769693180542_bcnnpa.png?alt=media&token=ea7a83b8-288b-4ebd-acad-339fe12f6b6f",
  wellness2: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/programs%2FXHz91RfzPyKPT66uw2Pv%2Fsections%2Fhero%2FBC084545_4E6B_4F2A_88EA_9A514F9B7A10_1769693535554_kzdo5d.png?alt=media&token=ae45ed75-4081-42e0-93eb-9ddc9359681d",
  gallery1: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FChatGPT%20Image%20Jan%2014%2C%202026%2C%2009_37_51%20AM.png?alt=media&token=3c05f603-7f2c-47f2-9e5c-d76e77be70d7",
  gallery2: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/programs%2FytqTOANIRfr1ApyaDfxm%2Fsections%2Fstory%2F48467DD7_413A_4416_8590_6FBCFA9B010C_1769677799262_fhlgjs.png?alt=media&token=b605a81b-c751-4cd9-9179-524fcde02e6d",
  gallery3: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/programs%2FBzICncsw9jECaJ6w5BgM%2Fsections%2Fstory%2FD920DD2C_3357_4CB6_93BA_B4CA48BD6F70_1769677639850_w3ieoy.png?alt=media&token=978f20b5-5352-4677-a9c5-7fbfeae5c5c4",
  gallery4: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Ffacility-interior.png?alt=media&token=155bd362-51ac-465d-97cf-979be7513487",
  // An assessment in progress (also on the Facilities page). Stands in for the Live Blood
  // Analysis step until marketing sends a photo of that test.
  assessment: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Fmodern-amenities.png?alt=media&token=bf371f5f-7fee-48f6-b549-df3d2b623d63",
};

/**
 * Default CTA section - consistent across all programs
 */
export function createDefaultCTA(order: number = 999): ProgramSection {
  return {
    id: genId(),
    type: "cta",
    order,
    isVisible: true,
    heading: "Ready to Start Your Journey?",
    subheading: "Take the first step towards better health today.",
    primaryButton: { text: "Contact Us", link: "/contact" },
    secondaryButton: { text: "View All Programs", link: "/programs" },
    backgroundColor: "primary",
  };
}

/**
 * TYH Residential Program Template - Concise version
 */
export const TYH_RESIDENTIAL_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: IMAGES.wellness1,
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "14", label: "Days" },
      { value: "98%", label: "Satisfaction" },
      { value: "24/7", label: "Support" },
      { value: "500+", label: "Transformed" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "THE EXPERIENCE",
    heading: "Your Transformation Awaits",
    blocks: [
      {
        heading: "Complete Immersion",
        content: "<p>Step away from daily distractions and immerse yourself in a supportive environment designed for healing. Our residential program provides everything you need for a complete reset.</p>",
        image: IMAGES.gallery1,
        imagePosition: "right",
      },
      {
        heading: "Expert-Guided Care",
        content: "<p>Work with our team of wellness experts who create a personalized plan for your unique needs. From nutrition to movement to rest, every aspect is thoughtfully designed.</p>",
        image: IMAGES.gallery2,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "home", title: "Private Accommodation", subtitle: "Comfortable rooms" },
      { icon: "utensils", title: "Nourishing Meals", subtitle: "Plant-based cuisine" },
      { icon: "activity", title: "Daily Activities", subtitle: "Yoga & movement" },
      { icon: "users", title: "Expert Guidance", subtitle: "Personal support" },
      { icon: "clipboard-check", title: "Health Assessments", subtitle: "Comprehensive evaluation" },
      { icon: "heart", title: "Post-Program Plan", subtitle: "Lasting change" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "What you can achieve during your stay.",
    outcomes: [
      "Renewed energy and vitality",
      "Improved digestion and gut health",
      "Better sleep quality",
      "Reduced stress and anxiety",
      "Sustainable healthy habits",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "What should I bring?",
        answer: "We provide most essentials. Bring comfortable clothing, personal items, and any prescribed medications.",
      },
      {
        question: "Can I leave during the program?",
        answer: "For best results, we recommend staying for the full duration. However, the program is voluntary.",
      },
      {
        question: "Is this program right for me?",
        answer: "Our programs benefit most adults seeking improved health. Schedule a free consultation to discuss your needs.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Begin Your Transformation",
    subheading: "Limited spots available. Reserve your place today.",
    primaryButton: { text: "Schedule Consultation", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * KYH Program Template - Know Your Health (60-75 min assessment)
 */
export const KYH_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: IMAGES.wellness1,
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "60-75", label: "Minutes" },
      { value: "4", label: "Care Assessments" },
      { value: "100%", label: "Personalized" },
      { value: "$250", label: "Investment" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "THE ASSESSMENT",
    heading: "A clear snapshot of your health",
    blocks: [
      {
        heading: "Know Where You Stand",
        content: "<p>Your health journey begins with understanding. Our comprehensive Full-Circle Care Assessment measures 4 key dimensions—Self Care, Joy Care, Haemo Care, and Fit Care—giving you a complete picture of your current wellness.</p>",
        image: IMAGES.wellness1,
        imagePosition: "right",
        highlight: "Early detection is the key to prevention.",
      },
      {
        heading: "Live Blood Analysis",
        content: "<p>A wellness assessment that examines a fresh blood sample under a microscope to provide insights into blood-cell appearance and overall health indicators.</p>",
        image: IMAGES.assessment,
        imagePosition: "left",
        highlight: "A wellness screening. It is not a medical test or a diagnosis.",
      },
      {
        heading: "Your Personal Roadmap",
        content: "<p>Walk away with actionable insights, your personalized Wellness Balance Score, and a clear plan delivered directly to your Lifeline App. No guesswork—just clarity.</p>",
        image: IMAGES.gallery4,
        imagePosition: "right",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Measured",
    layout: "grid",
    features: [
      { icon: "heart", title: "Self Care Assessment", subtitle: "Lifestyle & habits" },
      { icon: "smile", title: "Joy Care Assessment", subtitle: "Emotional wellness" },
      { icon: "droplets", title: "Haemo Care Assessment", subtitle: "Blood health markers, with live blood analysis" },
      { icon: "dumbbell", title: "Fit Care Assessment", subtitle: "Physical fitness" },
      { icon: "clipboard-check", title: "Wellness Balance Score", subtitle: "Your overall score" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "What You'll Receive",
    subheading: "Instant insights and a clear path forward.",
    outcomes: [
      "Early imbalance detection",
      "Personalized Wellness Balance Score",
      "One-on-one consultation with Care Partner",
      "Clear targets and next steps",
      "Results delivered in-app instantly",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "How do I enroll in Know Your Health?",
        answer: "Begin by taking our initial screening, then book a slot at your nearest Lifeline Wellness Camp with your assigned Care Partner.",
      },
      {
        question: "Is my data private?",
        answer: "Yes. Your results are secure in the Lifeline App, visible only to you and your chosen Care Partner.",
      },
      {
        question: "How soon are results available?",
        answer: "Your report is available instantly in the app and reviewed with you during the consultation.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Ready for Clarity?",
    subheading: "Book your assessment and know where you stand.",
    primaryButton: { text: "Book KYH Assessment", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * TYH Digital Program Template - Transform Your Health (14-day digital)
 */
export const TYH_DIGITAL_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: IMAGES.wellness2,
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "14", label: "Days" },
      { value: "90%", label: "Feel Better" },
      { value: "24/7", label: "Support" },
      { value: "$975", label: "Investment" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "THE TRANSFORMATION",
    heading: "Focused Action. Real Momentum.",
    blocks: [
      {
        heading: "Your 14-Day Journey",
        content: "<p>Transform Your Health is designed for those ready for intensive lifestyle change. Through daily guided rituals, personalized support, and the Lifeline App, you'll experience real shifts in energy, clarity, and well-being.</p>",
        image: IMAGES.wellness2,
        imagePosition: "right",
        highlight: "Small daily actions create lasting transformation.",
      },
      {
        heading: "Never Alone",
        content: "<p>Your Care Partner checks in daily, while Welly AI provides instant support around the clock. Pre and post assessments show you exactly how far you've come.</p>",
        image: IMAGES.gallery3,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "clipboard-check", title: "Pre & Post Assessments", subtitle: "Measure your progress" },
      { icon: "calendar", title: "Daily Guided Rituals", subtitle: "Step-by-step guidance" },
      { icon: "package", title: "Personalized Wellness Kit", subtitle: "Delivered to you" },
      { icon: "users", title: "Daily Care Partner Support", subtitle: "Real human connection" },
      { icon: "smartphone", title: "Full Lifeline App Access", subtitle: "Everything in one place" },
      { icon: "video", title: "Expert Webinars", subtitle: "Learn from the best" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "What you can achieve in 14 days.",
    outcomes: [
      "Relief from lifestyle-related imbalances",
      "Clear understanding of root causes",
      "Visible shifts in mind, body, and habits",
      "Improved energy and mental clarity",
      "Sustainable daily wellness routines",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "What's the daily time commitment?",
        answer: "Rituals are spread across the day with 1-2 hour gaps. Each ritual takes 1-15 minutes.",
      },
      {
        question: "Do I get live coach support?",
        answer: "Yes! Your Care Partner checks in and guides you throughout the program.",
      },
      {
        question: "Can I follow my own diet?",
        answer: "The program provides a plant-based structure, but it can be adapted with our Meal Planner.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Ready to Transform?",
    subheading: "Your 14-day journey starts with one decision.",
    primaryButton: { text: "Begin Transformation", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * SYH Program Template - Sustain Your Health (12-week maintenance)
 */
export const SYH_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: IMAGES.gallery1,
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "12", label: "Weeks" },
      { value: "66", label: "Days to Form Habits" },
      { value: "$149", label: "Investment" },
      { value: "∞", label: "Lasting Results" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "THE PROGRAM",
    heading: "Habits That Last",
    blocks: [
      {
        heading: "Beyond the Quick Fix",
        content: "<p>Sustain Your Health is designed for those who want lasting change—not another temporary program. Over 12 weeks, you'll build sustainable habits through gamified daily actions, weekly masterclasses, and community support.</p>",
        image: IMAGES.gallery1,
        imagePosition: "right",
        highlight: "Research shows it takes 66 days to form a lasting habit.",
      },
      {
        heading: "Progress You Can Measure",
        content: "<p>Track your journey with weekly themes, community challenges, and reassessments that show your growth. Cue cards and progress dashboards keep you motivated.</p>",
        image: IMAGES.wellness1,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "calendar", title: "12 Weekly Themes", subtitle: "Structured progression" },
      { icon: "gamepad-2", title: "Daily Gamified Actions", subtitle: "Make wellness fun" },
      { icon: "video", title: "Weekly Masterclasses", subtitle: "Expert knowledge" },
      { icon: "credit-card", title: "Cue Cards", subtitle: "Quick reference guides" },
      { icon: "users", title: "Community Challenges", subtitle: "Together we thrive" },
      { icon: "bar-chart", title: "Progress Tracking", subtitle: "See your growth" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "What 12 weeks of consistency delivers.",
    outcomes: [
      "Long-term energy and balance",
      "Consistent healthy habits",
      "Measurable progress dashboards",
      "Stronger wellness community connection",
      "Sustainable lifestyle transformation",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "What's the structure each week?",
        answer: "One theme + 3–5 daily actions + weekly masterclass + community activity.",
      },
      {
        question: "Do I need to complete TYH first?",
        answer: "No, but many participants find TYH provides momentum that SYH sustains.",
      },
      {
        question: "How much daily commitment?",
        answer: "Daily tasks take just 15-20 minutes of your day.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Ready for Lasting Change?",
    subheading: "12 weeks to build habits that stick.",
    primaryButton: { text: "Enroll in SYH", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * DYH Digital Program Template - Concise version
 */
export const DYH_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: IMAGES.food1,
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "7", label: "Days" },
      { value: "98%", label: "Feel Better" },
      { value: "24/7", label: "Support" },
      { value: "1000+", label: "Resets" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "THE PROGRAM",
    heading: "A Safe, Seasonal Reset",
    blocks: [
      {
        heading: "Why Detox Matters",
        content: "<p>Our bodies accumulate toxins from food, environment, and stress. A seasonal detox helps your liver, gut, and gallbladder release this burden, restoring energy and vitality.</p>",
        image: IMAGES.food1,
        imagePosition: "right",
        highlight: "Detox is not about deprivation—it's about deep nourishment.",
      },
      {
        heading: "Your Daily Rhythm",
        content: "<p>Each day includes guided rituals delivered through the Lifeline App. Your Care Partner and Welly AI provide support whenever you need it.</p>",
        image: IMAGES.wellness1,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "leaf", title: "Liver & Gut Protocol", subtitle: "Expert cleansing methods" },
      { icon: "package", title: "Wellness Kit", subtitle: "Supplements delivered" },
      { icon: "smartphone", title: "Daily App Guidance", subtitle: "Step-by-step rituals" },
      { icon: "users", title: "Care Partner + AI", subtitle: "24/7 support" },
      { icon: "book-open", title: "Educational Resources", subtitle: "Understand the why" },
      { icon: "heart", title: "Post-Detox Plan", subtitle: "Continue your progress" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "What You'll Experience",
    subheading: "Benefits that extend beyond the 7 days.",
    outcomes: [
      "Renewed energy and mental clarity",
      "Improved digestion and reduced bloating",
      "Better sleep quality",
      "Clearer, more radiant skin",
      "Sustainable wellness habits",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "Is this detox safe?",
        answer: "Yes. Our protocol avoids extremes, focusing on nourishment and rest. Pregnant women and those with health conditions should consult their physician first.",
      },
      {
        question: "Will I be hungry?",
        answer: "No! You'll eat enzyme-rich, satisfying meals throughout. This is not a starvation cleanse.",
      },
      {
        question: "Can I work during the detox?",
        answer: "Yes! The program is designed for busy lives. Daily rituals take about 30-45 minutes total.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Ready for a Reset?",
    subheading: "Your transformation is just 7 days away.",
    primaryButton: { text: "Start Your Reset", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * Cancer Wellness Program Template - 14-day specialized care
 */
export const CANCER_WELLNESS_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Faccommodations.png?alt=media&token=b638bd16-915d-4d19-8994-15c2181885c2",
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "14", label: "Days" },
      { value: "24/7", label: "Care Team" },
      { value: "9", label: "Specialized Therapies" },
      { value: "100%", label: "Personalized" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "GENTLE HEALING",
    heading: "Strengthen. Heal. Renew.",
    blocks: [
      {
        heading: "A Holistic Approach",
        content: "<p>Cancer wellness is about strengthening the body so it can function properly and support healing. Our program combines immune-supportive therapies, plant-based nutrition, and emotional care in a nurturing residential environment.</p>",
        image: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Faccommodations.png?alt=media&token=b638bd16-915d-4d19-8994-15c2181885c2",
        imagePosition: "right",
        highlight: "Complementing medical care with natural healing support.",
      },
      {
        heading: "You're Not Alone",
        content: "<p>Our team provides private coaching, group support, and specialized therapies designed to reduce toxic burden, boost immunity, and build emotional resilience through this journey.</p>",
        image: IMAGES.gallery2,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "Specialized Care Includes",
    layout: "grid",
    features: [
      { icon: "clipboard-check", title: "Health Evaluation", subtitle: "Comprehensive assessment" },
      { icon: "utensils", title: "Enzyme-rich Cuisine", subtitle: "Healing nutrition" },
      { icon: "book-open", title: "50+ Hours Instruction", subtitle: "Wellness education" },
      { icon: "user-check", title: "Private Coaching", subtitle: "One-on-one support" },
      { icon: "leaf", title: "Detox & Cleansing", subtitle: "Gentle protocols" },
      { icon: "sparkles", title: "Special Treatments", subtitle: "Clay, fever baths, ozone" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "Supporting your body's natural healing.",
    outcomes: [
      "Improved vitality and immunity",
      "Reduced toxic burden",
      "Emotional strength and clarity",
      "Deeper understanding of lifestyle support",
      "Renewed hope and resilience",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "Is this a medical treatment?",
        answer: "No. It complements medical care by strengthening the body's natural healing capacity.",
      },
      {
        question: "Who should join?",
        answer: "Individuals living with cancer, in remission, or seeking preventive lifestyle support.",
      },
      {
        question: "What results can I expect?",
        answer: "Improved energy, immunity, and coping ability; deeper emotional support.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Begin Your Healing Journey",
    subheading: "Compassionate care in a supportive environment.",
    primaryButton: { text: "Inquire Now", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * Life Refresh Program Template - 14-day alumni residential
 */
export const LIFE_REFRESH_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Fgroup-activities.png?alt=media&token=6660405d-9f00-4446-b003-e838c27e8b68",
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "14", label: "Days" },
      { value: "15%", label: "Alumni Discount" },
      { value: "50+", label: "Hours Learning" },
      { value: "∞", label: "Renewed Habits" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "FOR ALUMNI",
    heading: "A Renewal for Past Participants",
    blocks: [
      {
        heading: "Refresh Your Journey",
        content: "<p>Life Refresh is designed for those who have already experienced Lifeline and want to take their wellness to the next level. Whether you're reinforcing habits or addressing new challenges, this 14-day program provides the reset you need.</p>",
        image: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Fgroup-activities.png?alt=media&token=6660405d-9f00-4446-b003-e838c27e8b68",
        imagePosition: "right",
        highlight: "Building on your foundation of wellness.",
      },
      {
        heading: "Same Depth, Renewed Focus",
        content: "<p>Enjoy all the benefits of the Life Transformation Program with the wisdom of experience. Your Care Team will help you go deeper this time around.</p>",
        image: IMAGES.gallery1,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "clipboard-check", title: "Health Evaluation", subtitle: "Start & end assessments" },
      { icon: "utensils", title: "Enzyme-rich Cuisine", subtitle: "Plant-based meals" },
      { icon: "book-open", title: "50+ Hours Instruction", subtitle: "Workshops & learning" },
      { icon: "user-check", title: "Private Coaching", subtitle: "Personalized guidance" },
      { icon: "dumbbell", title: "Group Workouts", subtitle: "Gym access included" },
      { icon: "leaf", title: "Detox & Cleansing", subtitle: "Full protocols" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "Taking your wellness to the next level.",
    outcomes: [
      "Renewed healthy habits",
      "Continued disease prevention",
      "Deeper lifestyle integration",
      "Reinforced knowledge and skills",
      "Fresh motivation and clarity",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "faq",
    order: 5,
    isVisible: true,
    heading: "Common Questions",
    faqs: [
      {
        question: "Who is this for?",
        answer: "Alumni of Lifeline's residential programs within the past year.",
      },
      {
        question: "Why repeat the program?",
        answer: "To refresh your health, reinforce your habits, and take your wellness to the next level.",
      },
      {
        question: "What's the alumni discount?",
        answer: "Returning participants receive 15% off the standard rate.",
      },
    ],
  },
  {
    id: genId(),
    type: "cta",
    order: 6,
    isVisible: true,
    heading: "Ready to Refresh?",
    subheading: "Continue your wellness journey with us.",
    primaryButton: { text: "Reserve Your Spot", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * 4-Day Boost Program Template - Quick intensive reset
 */
export const FOUR_DAY_BOOST_SECTIONS: ProgramSection[] = [
  {
    id: genId(),
    type: "hero",
    order: 0,
    isVisible: true,
    showBadges: true,
    backgroundImage: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Fyoga-meditation.png?alt=media&token=05d385e2-56da-44ce-8a74-8c0543aad537",
  },
  {
    id: genId(),
    type: "stats",
    order: 1,
    isVisible: true,
    stats: [
      { value: "4", label: "Days" },
      { value: "$800", label: "Investment" },
      { value: "7+", label: "Hours Learning" },
      { value: "Fri-Mon", label: "Schedule" },
    ],
    theme: "accent",
  },
  {
    id: genId(),
    type: "story",
    order: 2,
    isVisible: true,
    eyebrow: "QUICK RESET",
    heading: "A Quick, Powerful Reset",
    blocks: [
      {
        heading: "Maximum Impact, Minimal Time",
        content: "<p>Can't take 14 days off? The 4-Day Boost packs intensive evaluations, plant-based nutrition, health-enhancing therapies, and expert instruction into a long weekend—from Friday to Monday.</p>",
        image: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Ffacilities%2Fyoga-meditation.png?alt=media&token=05d385e2-56da-44ce-8a74-8c0543aad537",
        imagePosition: "right",
        highlight: "Experience Lifeline in just 4 days.",
      },
      {
        heading: "Full Evaluation, Clear Direction",
        content: "<p>Walk away with a complete health picture—body composition, biological age, live blood analysis, and more—plus a custom follow-up plan to continue your progress at home.</p>",
        image: IMAGES.gallery4,
        imagePosition: "left",
      },
    ],
    theme: "light",
  },
  {
    id: genId(),
    type: "features",
    order: 3,
    isVisible: true,
    heading: "What's Included",
    layout: "grid",
    features: [
      { icon: "bed", title: "Private Room", subtitle: "Comfortable stay" },
      { icon: "clipboard-check", title: "Full Health Evaluation", subtitle: "5+ assessments" },
      { icon: "user-check", title: "Private Counseling", subtitle: "One-on-one guidance" },
      { icon: "utensils", title: "Alkaline Meals", subtitle: "Plant-based nutrition" },
      { icon: "heart-pulse", title: "Health Therapies", subtitle: "Contrast, sauna, sitz" },
      { icon: "clipboard-list", title: "Custom Follow-up Plan", subtitle: "Continue at home" },
    ],
  },
  {
    id: genId(),
    type: "outcomes",
    order: 4,
    isVisible: true,
    heading: "Expected Outcomes",
    subheading: "What you can achieve in a long weekend.",
    outcomes: [
      "Rapid refresh of body and mind",
      "Early imbalance detection",
      "Renewed motivation and direction",
      "Clear health baseline",
      "Actionable follow-up plan",
    ],
    showLeadForm: true,
  },
  {
    id: genId(),
    type: "cta",
    order: 5,
    isVisible: true,
    heading: "Ready for a Weekend Reset?",
    subheading: "Experience Lifeline in just 4 days.",
    primaryButton: { text: "Inquire Now", link: "/contact" },
    backgroundColor: "primary",
  },
];

/**
 * Get default sections for a program based on its ID
 */
export function getDefaultSectionsForProgram(programId: string): ProgramSection[] {
  switch (programId) {
    // Digital Programs
    case "kyh":
    case "know-your-health":
      return KYH_SECTIONS;
    case "tyh":
    case "transform-your-health":
      return TYH_DIGITAL_SECTIONS;
    case "syh":
    case "sustain-your-health":
      return SYH_SECTIONS;
    case "dyh":
    case "detox-your-health":
      return DYH_SECTIONS;
    // Residential Programs
    case "tyh-residential":
    case "life-transformation":
      return TYH_RESIDENTIAL_SECTIONS;
    case "cancer-wellness":
      return CANCER_WELLNESS_SECTIONS;
    case "life-refresh":
      return LIFE_REFRESH_SECTIONS;
    case "4-day-boost":
      return FOUR_DAY_BOOST_SECTIONS;
    default:
      return [];
  }
}

/**
 * Ensure a program has a CTA section at the end
 */
export function ensureCTASection(sections: ProgramSection[]): ProgramSection[] {
  const hasCTA = sections.some(s => s.type === 'cta');
  if (hasCTA) return sections;

  const maxOrder = Math.max(...sections.map(s => s.order), 0);
  return [...sections, createDefaultCTA(maxOrder + 1)];
}

/**
 * Create sections from basic program data (features/outcomes)
 */
export function createSectionsFromProgramData(
  features: string[] = [],
  outcomes: string[] = [],
  heroImage?: string
): ProgramSection[] {
  const sections: ProgramSection[] = [
    {
      id: genId(),
      type: "hero",
      order: 0,
      isVisible: true,
      showBadges: true,
      backgroundImage: heroImage,
    },
  ];

  if (features.length > 0) {
    sections.push({
      id: genId(),
      type: "features",
      order: 1,
      isVisible: true,
      heading: "What's Included",
      layout: "list",
      features: features.map(f => ({
        icon: "check-circle",
        title: f,
        subtitle: "",
      })),
    });
  }

  if (outcomes.length > 0) {
    sections.push({
      id: genId(),
      type: "outcomes",
      order: 2,
      isVisible: true,
      heading: "Expected Outcomes",
      outcomes,
      showLeadForm: true,
    });
  }

  // Always add CTA
  sections.push(createDefaultCTA(sections.length));

  return sections;
}
