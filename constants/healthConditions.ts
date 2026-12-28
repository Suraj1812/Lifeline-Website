// Health Conditions Data for condition-specific landing pages
import { HealthCondition } from '../types/healthCondition';

export const HEALTH_CONDITIONS: Record<string, HealthCondition> = {
  'digestive-gut-health': {
    slug: 'digestive-gut-health',
    id: 'digestive',
    title: 'Digestive & Gut Health',
    shortTitle: 'Digestive Health',
    color: '#7BC7B3',
    icon: 'stomach',

    // Hero
    heroHeadline: 'Reclaim Your Digestive Comfort',
    heroSubheadline: 'Struggling with bloating, acidity, or unpredictable digestion? You deserve relief—and a path to lasting gut health.',
    heroImage: 'https://plus.unsplash.com/premium_photo-1661396881246-a12356777d0a?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    heroCTA: {
      text: 'Start Your Gut Reset',
      link: '/programs/dyh',
    },

    // Empathy
    empathyHeadline: 'We Understand What You\'re Going Through',
    empathyDescription: 'Digestive issues affect every part of your life—from what you eat to how you sleep. You\'re not alone, and there is a way forward.',
    painPoints: [
      { text: 'Constant bloating after meals that makes you uncomfortable' },
      { text: 'Unpredictable bowel movements that disrupt your daily routine' },
      { text: 'Acid reflux and heartburn that keeps you up at night' },
      { text: 'Food sensitivities that limit what you can enjoy' },
      { text: 'Fatigue and brain fog from poor nutrient absorption' },
      { text: 'Embarrassment from digestive symptoms in social situations' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80',

    // Symptoms
    symptoms: [
      { name: 'Acidity & Heartburn', description: 'Burning sensation after meals', icon: 'flame' },
      { name: 'IBS', description: 'Irregular bowel patterns', icon: 'activity' },
      { name: 'Bloating', description: 'Uncomfortable fullness', icon: 'circle-dot' },
      { name: 'Constipation', description: 'Difficulty with elimination', icon: 'pause-circle' },
      { name: 'Fatty Liver', description: 'Liver function concerns', icon: 'heart' },
      { name: 'Poor Digestion', description: 'Slow or incomplete digestion', icon: 'clock' },
      { name: 'Food Sensitivities', description: 'Reactions to certain foods', icon: 'alert-triangle' },
      { name: 'Leaky Gut', description: 'Intestinal permeability issues', icon: 'droplets' },
    ],

    // Programs
    primaryProgram: {
      id: 'dyh',
      name: 'Detox Your Health',
      shortName: 'DYH',
      description: 'A 1-week guided detox program designed to reset your digestive system and restore gut balance.',
      whyItWorks: 'DYH targets the root causes of digestive distress through a gentle yet effective cleansing process. Our expert-designed liver, gut, and gallbladder detox helps eliminate toxins, reduce inflammation, and restore your digestive fire.',
      isPrimary: true,
      link: '/programs/dyh',
    },
    secondaryPrograms: [
      {
        id: 'tyh',
        name: 'Transform Your Health',
        shortName: 'TYH at home',
        description: 'A comprehensive 14-day program for deeper lifestyle transformation and lasting digestive health.',
        whyItWorks: 'For those seeking more comprehensive healing, TYH at home provides the full toolkit—daily rituals, personalized nutrition, and ongoing support to transform your relationship with food and digestion.',
        isPrimary: false,
        link: '/programs/tyh',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'How quickly will I see improvements in my digestion?',
        answer: 'Many participants report feeling lighter and experiencing improved digestion within the first 3-5 days. However, lasting gut health requires consistent practice of the habits you\'ll learn. The DYH program gives you a strong foundation that can be sustained with our follow-up support.',
      },
      {
        question: 'Can I do this program if I have IBS or other diagnosed conditions?',
        answer: 'Yes, our programs are designed to support natural healing through lifestyle change. They complement medical care but don\'t replace it. We recommend consulting your physician before starting, and our Care Partners work with you to adapt the program to your specific needs.',
      },
      {
        question: 'What kind of foods will I eat during the detox?',
        answer: 'You\'ll enjoy nourishing, plant-based whole foods that support digestive healing. The program includes enzyme-rich foods, healing broths, and foods that reduce inflammation. Everything is designed to be gentle on your system while providing essential nutrients.',
      },
      {
        question: 'Will I be hungry during the detox?',
        answer: 'Our approach focuses on nourishment, not deprivation. You\'ll eat satisfying meals designed to support your body\'s cleansing process. Most participants are surprised by how satisfied they feel throughout the program.',
      },
      {
        question: 'How is this different from other detox programs?',
        answer: 'Unlike extreme cleanses, our program is based on time-tested natural methods that support your body\'s own healing mechanisms. You\'ll have daily Care Partner support, a personalized wellness kit, and post-detox integration guidance to maintain your results.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Personalized Guidance for Digestive Health',
    leadCaptureDescription: 'Share your concerns and our Care Partners will reach out with tailored recommendations for your journey to better gut health.',

    // Final CTA
    finalCTAHeadline: 'Ready to Transform Your Digestive Health?',
    finalCTADescription: 'Take the first step toward lasting relief. Our proven methods have helped thousands reclaim their digestive comfort.',

    // SEO
    metaTitle: 'Digestive & Gut Health Programs | Lifeline Wellness Institute',
    metaDescription: 'Find relief from acidity, IBS, bloating, and digestive issues with our proven wellness programs. Natural solutions for lasting gut health.',
  },

  'metabolic-heart-health': {
    slug: 'metabolic-heart-health',
    id: 'metabolic',
    title: 'Metabolic & Heart Health',
    shortTitle: 'Heart Health',
    color: '#E8B44D',
    icon: 'heart',

    // Hero
    heroHeadline: 'Take Control of Your Metabolic Health',
    heroSubheadline: 'High blood pressure, elevated cholesterol, or diabetes concerns? Discover how lifestyle transformation can support your heart and metabolism.',
    heroImage: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=1600&q=80',
    heroCTA: {
      text: 'Begin Your Transformation',
      link: '/programs/tyh',
    },

    // Empathy
    empathyHeadline: 'We Understand the Weight You Carry',
    empathyDescription: 'Managing metabolic conditions can feel overwhelming—the medications, the restrictions, the worry. There\'s a better way to support your health.',
    painPoints: [
      { text: 'Struggling to manage blood sugar levels despite your efforts' },
      { text: 'Worrying about your heart health and longevity' },
      { text: 'Feeling controlled by medication schedules' },
      { text: 'Watching your weight fluctuate despite dieting' },
      { text: 'Low energy that affects your daily activities' },
      { text: 'Feeling frustrated with slow progress' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1505576399279-565b52d4ac71?w=800&q=80',

    // Symptoms
    symptoms: [
      { name: 'Obesity', description: 'Weight management challenges', icon: 'scale' },
      { name: 'Diabetes', description: 'Blood sugar imbalances', icon: 'droplet' },
      { name: 'Prediabetes', description: 'Elevated glucose levels', icon: 'trending-up' },
      { name: 'Hypertension', description: 'High blood pressure', icon: 'activity' },
      { name: 'High Cholesterol', description: 'Lipid imbalances', icon: 'bar-chart' },
      { name: 'Thyroid Imbalance', description: 'Metabolic regulation issues', icon: 'zap' },
      { name: 'Metabolic Syndrome', description: 'Combined risk factors', icon: 'shield' },
      { name: 'Fatigue', description: 'Persistent tiredness', icon: 'battery-low' },
    ],

    // Programs
    primaryProgram: {
      id: 'tyh',
      name: 'Transform Your Health',
      shortName: 'TYH at home',
      description: 'A comprehensive 14-day program that addresses the root causes of metabolic imbalance through lifestyle transformation.',
      whyItWorks: 'TYH at home targets metabolic health through daily rituals, plant-based nutrition, and expert guidance. Our participants often see improvements in blood pressure, blood sugar, and cholesterol—naturally supporting their bodies to function optimally.',
      isPrimary: true,
      link: '/programs/tyh',
    },
    secondaryPrograms: [
      {
        id: 'kyh',
        name: 'Know Your Health',
        shortName: 'KYH',
        description: 'Start with a comprehensive assessment to understand your current metabolic health baseline.',
        whyItWorks: 'KYH provides clarity on your metabolic markers and helps you understand exactly where to focus your transformation journey.',
        isPrimary: false,
        link: '/programs/kyh',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'Can I reduce my medications through this program?',
        answer: 'Many participants have worked with their physicians to reduce or eliminate medications as their health improves. However, any medication changes must be discussed with your doctor. We support your body\'s natural healing, which may lead to conversations with your healthcare provider about your medication needs.',
      },
      {
        question: 'Is this safe for someone with diabetes?',
        answer: 'Yes, with appropriate medical supervision. Our programs support healthy blood sugar levels through nutrition and lifestyle. If you\'re on diabetes medication, we recommend close coordination with your physician, as your needs may change as you progress.',
      },
      {
        question: 'How much weight can I expect to lose?',
        answer: 'Weight loss is often a natural outcome, though it varies by individual. Our focus is on building sustainable habits rather than quick fixes. Many participants lose weight, but more importantly, they gain energy, better markers, and lasting lifestyle changes.',
      },
      {
        question: 'What if I\'ve tried other programs without success?',
        answer: 'Our approach is different—we focus on root causes rather than symptoms, and we provide ongoing support through Care Partners and community. Many who\'ve struggled elsewhere find success with our holistic, personalized approach.',
      },
      {
        question: 'How does the program address heart health specifically?',
        answer: 'Through plant-based nutrition, stress management, physical activity, and lifestyle habits that support cardiovascular health. These time-tested methods help improve cholesterol profiles, blood pressure, and overall heart function.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Personalized Guidance for Metabolic Health',
    leadCaptureDescription: 'Share your health concerns and let our Care Partners help you find the right path to metabolic wellness.',

    // Final CTA
    finalCTAHeadline: 'Ready to Support Your Heart & Metabolism?',
    finalCTADescription: 'Thousands have transformed their metabolic health with our proven approach. Your journey starts with one step.',

    // SEO
    metaTitle: 'Metabolic & Heart Health Programs | Lifeline Wellness Institute',
    metaDescription: 'Support your heart health, manage diabetes, and improve metabolic markers through proven lifestyle transformation programs.',
  },

  'cancer-care': {
    slug: 'cancer-care',
    id: 'cancer',
    title: 'Cancer Care & Recovery',
    shortTitle: 'Cancer Care',
    color: '#D27B9E',
    icon: 'ribbon',
    facilityOnly: true,

    // Hero
    heroHeadline: 'Strengthen Your Body, Support Your Healing',
    heroSubheadline: 'Whether you\'re in treatment, recovery, or prevention—discover how lifestyle medicine can support your journey.',
    heroImage: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=1600&q=80',
    heroCTA: {
      text: 'Explore Cancer Wellness',
      link: '/programs/cancer-wellness',
    },

    // Empathy
    empathyHeadline: 'You Don\'t Have to Face This Alone',
    empathyDescription: 'A cancer diagnosis changes everything. We\'re here to support you with evidence-based lifestyle approaches that complement your medical care.',
    painPoints: [
      { text: 'Feeling overwhelmed by your diagnosis and treatment options' },
      { text: 'Experiencing fatigue and weakness from treatments' },
      { text: 'Searching for ways to support your body\'s healing' },
      { text: 'Wanting to do everything possible to prevent recurrence' },
      { text: 'Feeling isolated in your health journey' },
      { text: 'Struggling with the emotional weight of cancer' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',

    // Symptoms
    symptoms: [
      { name: 'Treatment Support', description: 'Complement medical care', icon: 'shield-plus' },
      { name: 'Recovery', description: 'Post-treatment healing', icon: 'heart-pulse' },
      { name: 'Prevention', description: 'Reduce recurrence risk', icon: 'shield-check' },
      { name: 'Immune Support', description: 'Strengthen defenses', icon: 'shield' },
      { name: 'Energy Restoration', description: 'Combat fatigue', icon: 'zap' },
      { name: 'Detoxification', description: 'Reduce toxic burden', icon: 'leaf' },
      { name: 'Emotional Resilience', description: 'Mental strength', icon: 'brain' },
      { name: 'Nutrition Support', description: 'Healing foods', icon: 'apple' },
    ],

    // Programs
    primaryProgram: {
      id: 'cancer-wellness',
      name: 'Cancer Wellness Package',
      shortName: 'Cancer Wellness',
      description: 'A specialized 14-day residential program designed to strengthen the body and support healing for those affected by cancer.',
      whyItWorks: 'Our Cancer Wellness Package combines immune-supportive therapies, detoxification protocols, and emotional support to help your body fight at its best. This program complements medical treatment—never replaces it—to give you every advantage in your healing journey.',
      isPrimary: true,
      link: '/programs/cancer-wellness',
    },
    secondaryPrograms: [
      {
        id: 'tyh-residential',
        name: 'Life Transformation Program',
        shortName: 'TYH Residential',
        description: 'A comprehensive 14-day residential program for those seeking full immersion wellness transformation.',
        whyItWorks: 'For those in remission or focused on prevention, our residential program provides deep lifestyle transformation in a supportive environment.',
        isPrimary: false,
        link: '/programs/tyh-residential',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'Is this a medical treatment for cancer?',
        answer: 'No. Our program is not a medical treatment or cure for cancer. It is a lifestyle support program that complements your medical care by strengthening your body, supporting your immune system, and helping you cope emotionally. Always continue your prescribed treatments and consult your oncologist.',
      },
      {
        question: 'Can I participate while undergoing chemotherapy or radiation?',
        answer: 'Many participants join us during or between treatments. We adapt the program to your current treatment schedule and energy levels. Your medical team should be aware of your participation, and we work to support—not interfere with—your treatment plan.',
      },
      {
        question: 'What therapies are included in the Cancer Wellness Package?',
        answer: 'The program includes specialized therapies like clay wraps, fever baths, charcoal baths, ozone therapy, poultices, and our comprehensive LWI Cancer Protocol. All are designed to support detoxification and immune function while being gentle on your body.',
      },
      {
        question: 'How does nutrition support cancer recovery?',
        answer: 'Our plant-based, enzyme-rich cuisine provides nutrients that support cellular health and immune function. We focus on anti-inflammatory foods, antioxidants, and proper nutrition to help your body function optimally during this challenging time.',
      },
      {
        question: 'Is emotional support included?',
        answer: 'Absolutely. Emotional health is crucial to physical healing. The program includes group activities, private counseling, and a supportive community of others who understand what you\'re going through. You\'ll never feel alone.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Compassionate Guidance for Your Cancer Journey',
    leadCaptureDescription: 'Our Care Partners are here to answer your questions and help you understand how our programs can support your healing.',

    // Final CTA
    finalCTAHeadline: 'Ready to Support Your Healing Journey?',
    finalCTADescription: 'Take the next step in strengthening your body and spirit. We\'re here to support you every step of the way.',

    // SEO
    metaTitle: 'Cancer Care & Recovery Programs | Lifeline Wellness Institute',
    metaDescription: 'Supportive wellness programs for cancer patients, survivors, and those focused on prevention. Complement your medical care with lifestyle medicine.',
  },

  'hormonal-reproductive': {
    slug: 'hormonal-reproductive',
    id: 'hormonal',
    title: 'Hormonal & Reproductive',
    shortTitle: 'Hormonal Health',
    color: '#9B8FD9',
    icon: 'cycle',

    // Hero
    heroHeadline: 'Restore Your Hormonal Harmony',
    heroSubheadline: 'PCOS, irregular cycles, or menopause symptoms? Discover natural approaches to support your hormonal balance.',
    heroImage: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1600&q=80',
    heroCTA: {
      text: 'Begin Hormonal Balance',
      link: '/programs/tyh',
    },

    // Empathy
    empathyHeadline: 'Your Hormones Shouldn\'t Control Your Life',
    empathyDescription: 'Hormonal imbalances affect everything—mood, energy, weight, fertility. We understand the frustration, and we\'re here to help.',
    painPoints: [
      { text: 'Painful or irregular periods that disrupt your life' },
      { text: 'PCOS symptoms that affect your confidence and health' },
      { text: 'Fertility challenges that weigh on your heart' },
      { text: 'Menopause symptoms that make you feel unlike yourself' },
      { text: 'Mood swings and emotional fluctuations' },
      { text: 'Weight gain that doesn\'t respond to diet and exercise' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&q=80',

    // Symptoms
    symptoms: [
      { name: 'PCOS', description: 'Polycystic ovary syndrome', icon: 'circle-dot' },
      { name: 'PCOD', description: 'Polycystic ovarian disease', icon: 'circle' },
      { name: 'Irregular Periods', description: 'Cycle irregularities', icon: 'calendar' },
      { name: 'Fertility Concerns', description: 'Conception challenges', icon: 'heart' },
      { name: 'Menopause', description: 'Transition symptoms', icon: 'thermometer' },
      { name: 'Hormonal Imbalance', description: 'System disruption', icon: 'scale' },
      { name: 'Mood Fluctuations', description: 'Emotional changes', icon: 'brain' },
      { name: 'Weight Changes', description: 'Hormonal weight gain', icon: 'trending-up' },
    ],

    // Programs
    primaryProgram: {
      id: 'tyh',
      name: 'Transform Your Health',
      shortName: 'TYH at home',
      description: 'An intensive 14-day program for those ready for deeper transformation in their hormonal health journey.',
      whyItWorks: 'TYH at home provides focused, intensive support to jumpstart your hormonal healing through daily rituals, personalized nutrition, and comprehensive lifestyle changes that address the root causes of hormonal imbalance.',
      isPrimary: true,
      link: '/programs/tyh',
    },
    secondaryPrograms: [
      {
        id: 'syh',
        name: 'Sustain Your Health',
        shortName: 'SYH',
        description: 'A 12-week program focused on building lasting habits that support hormonal balance through consistent lifestyle practices.',
        whyItWorks: 'Hormonal health requires consistent habits over time. SYH provides 12 weeks of themed guidance, daily actions, and community support to help you maintain the gains from TYH at home.',
        isPrimary: false,
        link: '/programs/syh',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'Can lifestyle changes really help with PCOS?',
        answer: 'Yes, research shows that lifestyle modifications—nutrition, exercise, stress management, and sleep—can significantly improve PCOS symptoms. Our programs target the root causes of hormonal imbalance through sustainable habit changes.',
      },
      {
        question: 'How long before I see improvements in my cycle?',
        answer: 'Hormonal changes take time. Most participants notice improvements within 2-3 menstrual cycles of consistent practice. Our 12-week SYH program is specifically designed to give you enough time to establish habits and see results.',
      },
      {
        question: 'Can this help with fertility?',
        answer: 'Many factors affect fertility, and lifestyle is one of them. By supporting overall hormonal health, our programs may help optimize your body\'s natural fertility. However, we recommend working with a fertility specialist alongside our program.',
      },
      {
        question: 'What about menopause symptoms?',
        answer: 'Our programs support women through menopause by addressing symptoms like hot flashes, mood changes, and sleep issues through nutrition, stress management, and lifestyle practices that support hormonal transition.',
      },
      {
        question: 'Will I need to give up certain foods?',
        answer: 'We focus on adding nourishing foods rather than restriction. You\'ll learn which foods support hormonal health and how to create satisfying meals that help, not hurt, your hormones. Our AI Meal Planner adapts to your preferences.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Personalized Guidance for Hormonal Balance',
    leadCaptureDescription: 'Share your hormonal concerns and our Care Partners will help you find the right path to balance.',

    // Final CTA
    finalCTAHeadline: 'Ready to Restore Your Hormonal Harmony?',
    finalCTADescription: 'Take control of your hormonal health with proven, natural approaches. Your body knows how to heal—let us show you how to support it.',

    // SEO
    metaTitle: 'Hormonal & Reproductive Health Programs | Lifeline Wellness Institute',
    metaDescription: 'Natural support for PCOS, irregular periods, menopause, and hormonal imbalances. Evidence-based lifestyle programs for hormonal harmony.',
  },

  'emotional-wellbeing': {
    slug: 'emotional-wellbeing',
    id: 'emotional',
    title: 'Emotional Well-Being',
    shortTitle: 'Emotional Health',
    color: '#5DADE2',
    icon: 'brain',

    // Hero
    heroHeadline: 'Find Peace in the Chaos',
    heroSubheadline: 'Stress, anxiety, and emotional fatigue don\'t have to define your days. Discover tools for lasting mental wellness.',
    heroImage: 'https://images.unsplash.com/photo-1499209974431-9dddcece7f88?w=1600&q=80',
    heroCTA: {
      text: 'Start Your Journey to Peace',
      link: '/programs/syh',
    },

    // Empathy
    empathyHeadline: 'It\'s Okay to Not Be Okay',
    empathyDescription: 'Life\'s demands can leave you feeling depleted, anxious, or disconnected. You deserve support—and a path back to yourself.',
    painPoints: [
      { text: 'Constant stress that never seems to let up' },
      { text: 'Anxiety that makes it hard to enjoy the present' },
      { text: 'Burnout from giving too much without replenishing' },
      { text: 'Sleep issues that leave you exhausted' },
      { text: 'Low mood that dims your outlook on life' },
      { text: 'Feeling disconnected from yourself and others' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?w=800&q=80',

    // Symptoms
    symptoms: [
      { name: 'Stress', description: 'Chronic tension', icon: 'zap' },
      { name: 'Anxiety', description: 'Persistent worry', icon: 'alert-circle' },
      { name: 'Burnout', description: 'Complete exhaustion', icon: 'battery-low' },
      { name: 'Low Mood', description: 'Emotional heaviness', icon: 'cloud' },
      { name: 'Emotional Fatigue', description: 'Feeling drained', icon: 'coffee' },
      { name: 'Sleep Issues', description: 'Rest difficulties', icon: 'moon' },
      { name: 'Overwhelm', description: 'Too much to handle', icon: 'layers' },
      { name: 'Disconnection', description: 'Feeling isolated', icon: 'users' },
    ],

    // Programs
    primaryProgram: {
      id: 'syh',
      name: 'Sustain Your Health',
      shortName: 'SYH',
      description: 'A 12-week program focused on building lasting emotional wellness habits and long-term mental health support.',
      whyItWorks: 'SYH provides sustained support for emotional wellness through weekly themes, daily actions, and community connection. The 12-week structure allows time to build lasting habits that support your mental health journey.',
      isPrimary: true,
      link: '/programs/syh',
    },
    secondaryPrograms: [
      {
        id: 'tyh',
        name: 'Transform Your Health',
        shortName: 'TYH at home',
        description: 'A 14-day comprehensive program that addresses emotional well-being through mind-body practices, nutrition, and lifestyle transformation.',
        whyItWorks: 'TYH at home provides an intensive reset for those needing a deeper immersion. Through daily rituals, stress management techniques, and lifestyle changes, you\'ll build resilience and find your way back to balance.',
        isPrimary: false,
        link: '/programs/tyh',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'Is this a replacement for therapy or psychiatric care?',
        answer: 'No, but we do have counselors on board as part of our program to support your emotional wellness journey. Our programs complement professional mental health care through lifestyle practices and counseling support. If you\'re working with a therapist or psychiatrist, our programs can enhance your care. For serious mental health concerns, please also seek professional help.',
      },
      {
        question: 'How does lifestyle affect emotional health?',
        answer: 'Profoundly. Nutrition, sleep, movement, stress management, and community connection all impact brain chemistry and emotional resilience. Our programs address these lifestyle factors to support your emotional well-being from multiple angles.',
      },
      {
        question: 'Can this help with sleep issues?',
        answer: 'Yes. Many emotional struggles are connected to poor sleep, and vice versa. Our programs include sleep hygiene practices, evening rituals, and lifestyle changes that support restful, restorative sleep.',
      },
      {
        question: 'Will I have support if I\'m struggling?',
        answer: 'Absolutely. Your Care Partner checks in regularly and is available when you need support. You\'ll also be part of a community of others on similar journeys. You\'re never alone in this.',
      },
      {
        question: 'How quickly will I feel better?',
        answer: 'Many participants notice improvements in mood and energy within the first week. However, lasting emotional wellness requires consistent practice. Our programs are designed to build sustainable habits for long-term well-being.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Compassionate Support for Your Emotional Health',
    leadCaptureDescription: 'You don\'t have to figure this out alone. Share what you\'re experiencing and let us help guide you toward peace.',

    // Final CTA
    finalCTAHeadline: 'Ready to Reclaim Your Peace of Mind?',
    finalCTADescription: 'Your emotional well-being matters. Take the first step toward a calmer, more balanced life.',

    // SEO
    metaTitle: 'Emotional Well-Being Programs | Lifeline Wellness Institute',
    metaDescription: 'Find support for stress, anxiety, burnout, and emotional fatigue through holistic wellness programs that address mind and body.',
  },

  'liver-kidney-detox': {
    slug: 'liver-kidney-detox',
    id: 'detox',
    title: 'Liver, Kidney & Detox',
    shortTitle: 'Detox Health',
    color: '#2D8B6F',
    icon: 'leaf',

    // Hero
    heroHeadline: 'Cleanse, Restore, Revitalize',
    heroSubheadline: 'Feeling sluggish, toxic, or depleted? Give your liver and kidneys the reset they need to function optimally.',
    heroImage: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=1600&q=80',
    heroCTA: {
      text: 'Start Your Detox Reset',
      link: '/programs/dyh',
    },

    // Empathy
    empathyHeadline: 'Your Body is Asking for a Reset',
    empathyDescription: 'Modern life bombards us with toxins—in our food, air, and environment. When your detox organs are overwhelmed, you feel it everywhere.',
    painPoints: [
      { text: 'Persistent fatigue despite getting enough sleep' },
      { text: 'Brain fog that makes it hard to think clearly' },
      { text: 'Sluggish metabolism that resists all efforts' },
      { text: 'Skin issues that won\'t clear up' },
      { text: 'Digestive problems and bloating' },
      { text: 'Medication burden affecting your organs' },
    ],
    empathyImage: 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=800&q=80',

    // Symptoms
    symptoms: [
      { name: 'Fatty Liver', description: 'Liver congestion', icon: 'heart' },
      { name: 'Sluggish Metabolism', description: 'Slow energy conversion', icon: 'trending-down' },
      { name: 'Toxin Overload', description: 'Environmental burden', icon: 'alert-triangle' },
      { name: 'Medication Burden', description: 'Organ stress', icon: 'pill' },
      { name: 'Low Energy', description: 'Persistent fatigue', icon: 'battery-low' },
      { name: 'Brain Fog', description: 'Mental cloudiness', icon: 'cloud' },
      { name: 'Skin Issues', description: 'Elimination problems', icon: 'droplet' },
      { name: 'Poor Elimination', description: 'Detox pathway issues', icon: 'filter' },
    ],

    // Programs
    primaryProgram: {
      id: 'dyh',
      name: 'Detox Your Health',
      shortName: 'DYH',
      description: 'A 1-week guided detox program specifically designed to support liver, kidney, and gallbladder function.',
      whyItWorks: 'DYH provides a safe, nourishing reset for your detox organs. Our expert-designed protocol supports your body\'s natural cleansing processes without extreme measures, helping you feel lighter, clearer, and more energized.',
      isPrimary: true,
      link: '/programs/dyh',
    },
    secondaryPrograms: [
      {
        id: 'tyh',
        name: 'Transform Your Health',
        shortName: 'TYH at home',
        description: 'A comprehensive 14-day program that includes deeper detoxification and lifestyle transformation.',
        whyItWorks: 'For those wanting more comprehensive cleansing and lasting lifestyle change, TYH at home extends the benefits of DYH with deeper protocols and ongoing support.',
        isPrimary: false,
        link: '/programs/tyh',
      },
    ],

    // FAQs
    faqs: [
      {
        question: 'Is this detox safe?',
        answer: 'Yes. Our approach avoids extremes and focuses on nourishing your body while supporting its natural detoxification processes. We emphasize hydration, rest, and gentle cleansing rather than harsh deprivation.',
      },
      {
        question: 'Who should not do this detox?',
        answer: 'We recommend consulting your physician before starting if you\'re pregnant, nursing, have acute illness, or have diagnosed liver or kidney disease. Children should not participate without medical supervision.',
      },
      {
        question: 'Will I be miserable during the detox?',
        answer: 'Most participants feel progressively better, not worse. Some experience mild detox symptoms in the first 1-2 days (headache, fatigue), but these typically pass quickly. Our approach prioritizes your comfort and well-being.',
      },
      {
        question: 'What\'s in the personalized wellness kit?',
        answer: 'Your kit includes supplements and supplies that support the detox process—specific to the liver, gut, and gallbladder protocols we use. Everything is designed to enhance your cleansing experience safely.',
      },
      {
        question: 'How often should I do a detox?',
        answer: 'We recommend seasonal detoxes—about 2-4 times per year—to support your body\'s natural cleansing cycles. After your first DYH, you\'ll have tools and knowledge to maintain ongoing detox support.',
      },
    ],

    // Lead capture
    leadCaptureHeadline: 'Get Personalized Detox Guidance',
    leadCaptureDescription: 'Wondering if our detox program is right for you? Share your concerns and we\'ll help you determine the best path forward.',

    // Final CTA
    finalCTAHeadline: 'Ready to Give Your Body the Reset It Deserves?',
    finalCTADescription: 'Feel lighter, clearer, and more energized. Our proven detox programs support your body\'s natural healing processes.',

    // SEO
    metaTitle: 'Liver, Kidney & Detox Programs | Lifeline Wellness Institute',
    metaDescription: 'Safe, effective detox programs for liver health, kidney support, and whole-body cleansing. Feel lighter and more energized.',
  },
};

// Helper function to get condition by slug
export const getConditionBySlug = (slug: string): HealthCondition | undefined => {
  return HEALTH_CONDITIONS[slug];
};

// Get all condition slugs for routing
export const getAllConditionSlugs = (): string[] => {
  return Object.keys(HEALTH_CONDITIONS);
};

// Get conditions as array for mapping
export const getConditionsArray = (): HealthCondition[] => {
  return Object.values(HEALTH_CONDITIONS);
};
