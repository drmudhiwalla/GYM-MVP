import type { Category } from './types';

// Measurements & assessments a gym uses to review health and suggest services.
export interface MeasurementInput {
  bpSystolic?: number | null;
  bpDiastolic?: number | null;
  bpCategory: Category | null;
  bmiValue: number | null;
  bmiCategory: Category | null;
  briValue?: number | null;
  briCategory: Category | null;
  sleepScore?: number | null;
  sleepCategory?: Category | null;
  stressScore?: number | null;
  stressCategory?: Category | null;
}

export type ServiceTier = 'Core' | 'Upgrade' | 'Premium';

export interface DetailedService {
  name: string;
  icon: string;
  description: string;
  frequency: string;
  duration: string;
  includes: string[];
  tier?: ServiceTier;
}

export interface ParameterPlan {
  parameter: 'BP' | 'BMI' | 'BRI' | 'Sleep' | 'Stress';
  category: Category;
  title: string;
  /** Very short service prefix shown under the measurement in the table row */
  short: string;
  icon: string;
  scoreText?: string;
  summary: string;
  /** Ready-to-say one-liner a trainer can use when pitching to the member */
  pitchLine: string;
  services: DetailedService[];
  precautions: string[];
}

export interface RecommendedBundle {
  title: string;
  subtitle: string;
  tierLabel: string;
  tierTone: 'pt' | 'upgrade' | 'core';
  pitchTip: string;
  requiresMedicalClearance: boolean;
}

export function hasBodyMeasurements(s: MeasurementInput): boolean {
  return !!(s.bmiCategory && s.briCategory);
}

export function needsBp(s: MeasurementInput): boolean {
  return hasBodyMeasurements(s) && !s.bpCategory;
}

export function hasMeasurements(s: MeasurementInput): boolean {
  return !!(s.bpCategory && s.bmiCategory && s.briCategory);
}

export function hasSleepReview(s: MeasurementInput): boolean {
  return !!s.sleepCategory;
}

export function hasStressReview(s: MeasurementInput): boolean {
  return !!s.stressCategory;
}

export function hasLifestyleReview(s: MeasurementInput): boolean {
  return !!(s.sleepCategory || s.stressCategory);
}

export function hasAllAssessments(s: MeasurementInput): boolean {
  return hasMeasurements(s) && !!(s.sleepCategory && s.stressCategory);
}

// ─── Blood pressure ─────────────────────────────────────────────────────────
export function getBpPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.bpCategory) return null;

  if (s.bpCategory === 'RED') {
    return {
      parameter: 'BP', category: 'RED', title: 'Blood Pressure', icon: '❤️', short: 'Special Population PT',
      summary: 'Blood pressure is in the high range. Training must be gentle and supervised under a Special Population coach.',
      pitchLine: 'Our Special Population trainer monitors your BP and heart-rate zone every session so you train safely with confidence.',
      services: [
        {
          name: 'Special Population Personal Training', icon: '🧑‍🏫', tier: 'Premium',
          description: 'Supervised heart-safe workouts led by a Special Population certified trainer.',
          frequency: '3-4 days / week', duration: '30-40 min',
          includes: [
            'Controlled Zone-1/2 cardio (walk / light spin bike, RPE 3-5)',
            'Light machine & resistance-band circuits with guided breathing',
            'BP check before and after every session',
            'Calm cooldown in recovery room / member lounge',
          ],
        },
        {
          name: 'Gentle Yoga, Pilates & Pranayama', icon: '🧘', tier: 'Upgrade',
          description: 'Restorative breathing, gentle stretches, and floor Pilates that support healthy BP.',
          frequency: '4-5 days / week', duration: '30 min',
          includes: [
            'Anulom-vilom, bhramari & deep nasal breathing',
            'Seated / supine Pilates & gentle asanas (no inversions)',
            'Guided relaxation cooldown',
          ],
        },
        {
          name: 'Diet Counselling (Low-Sodium Nutrition)', icon: '🥗', tier: 'Upgrade',
          description: 'Personalized diet & nutrition counselling focused on heart health and salt control.',
          frequency: 'Monthly review', duration: '20 min',
          includes: [
            'DASH-style Indian meal plan (salt under 5 g / day)',
            'Potassium-rich fruits, greens & whole grains',
            'Cutting packaged, fried & high-sodium snacks',
          ],
        },
      ],
      precautions: [
        'Medical clearance is advised before starting training.',
        'Avoid Hardcore Training, CrossFit, Tabata, heavy lifting, and breath-holding.',
        'Avoid extreme chiller / cold showers or prolonged hot steam bath without doctor approval.',
        'Stop immediately if there is dizziness, chest discomfort, or headache.',
      ],
    };
  }

  if (s.bpCategory === 'YELLOW') {
    return {
      parameter: 'BP', category: 'YELLOW', title: 'Blood Pressure', icon: '❤️', short: 'Zone Cardio + Yoga',
      summary: 'Blood pressure is slightly elevated. Guided Zone Training, Spin Bikes, and Yoga help bring it down steadily.',
      pitchLine: 'Combining heart-rate Zone Training with Yoga and moderate Cardio & Weight Training keeps your heart stamina strong.',
      services: [
        {
          name: 'Zone Training & Spin Bike Cardio', icon: '🚴', tier: 'Core',
          description: 'Heart-rate Zone-2 conditioning on Spin Bikes, treadmill, and cross-trainer.',
          frequency: '4-5 days / week', duration: '30-45 min',
          includes: [
            'Guided 60-70% max heart-rate Zone Training',
            'Low-impact Spin Bike & incline walk blocks',
            'Stamina progression tracked every 2 weeks',
          ],
        },
        {
          name: 'Power Yoga (Moderate), Pilates & Breathwork', icon: '🧘', tier: 'Upgrade',
          description: 'Controlled flow, Pilates mobility, and breathing drills to lower resting BP.',
          frequency: '2-3 days / week', duration: '45 min',
          includes: [
            'Pranayama & guided breath control',
            'Core Pilates & full-body flexibility flow',
            'Relaxed cooldown finish',
          ],
        },
        {
          name: 'Cardio & Weight Training (General Training)', icon: '🏋️', tier: 'Core',
          description: 'Balanced floor routine with controlled resistance and proper breathing form.',
          frequency: '3 days / week', duration: '35-40 min',
          includes: [
            'Machine & dumbbell circuits (12-15 reps, moderate load)',
            'General trainer floor supervision',
            'Member lounge & Wi-Fi access',
          ],
        },
      ],
      precautions: [
        'Re-check BP every 2 weeks for the first 2 months.',
        'Limit salt and pre-workout caffeine around gym sessions.',
      ],
    };
  }

  return {
    parameter: 'BP', category: 'GREEN', title: 'Blood Pressure', icon: '❤️', short: 'General & Strength',
    summary: 'Blood pressure is normal — cleared for full floor access, Strength Training, and high-energy batches.',
    pitchLine: 'You are cleared for full Cardio & Weight Training, Strength Training, Spin Bikes, and high-energy group classes.',
    services: [
      {
        name: 'General Training + Cardio & Weight Training', icon: '🏋️', tier: 'Core',
        description: 'Complete access to the strength floor, cardio zone, and general trainer guidance.',
        frequency: '4-5 days / week', duration: '45-60 min',
        includes: [
          'Cardio & weight training floor + general trainer support',
          'Group batches (Zumba, Aerobics, Spin Bikes)',
          'Complimentary Wi-Fi & Member Lounge access',
        ],
      },
      {
        name: 'CrossFit Classes, Tabata & Circuit Workouts', icon: '⚡', tier: 'Upgrade',
        description: 'High-energy conditioning batches for stamina, athleticism, and cardiovascular peak.',
        frequency: '3 days / week', duration: '45 min',
        includes: [
          'Coach-led CrossFit classes & Tabata workout intervals',
          'Full-body Circuit Workout & Spin Bike sprints',
          'Quarterly BP & fitness benchmark check',
        ],
      },
    ],
    precautions: ['Re-check BP every 3 months.'],
  };
}

// ─── BMI ────────────────────────────────────────────────────────────────────
export function getBmiPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.bmiCategory) return null;
  const v = s.bmiValue;
  const underweight = v !== null && v < 18.5;

  if (underweight) {
    return {
      parameter: 'BMI', category: s.bmiCategory, title: 'Body Mass Index', icon: '⚖️', short: 'Strength + Diet',
      summary: 'BMI is below the healthy range. Priority is building lean muscle with Strength Training, Diet Nutrition, and BCA tracking.',
      pitchLine: 'Pairing Personal Training on the strength floor with Diet Counselling and monthly BCA scans builds clean muscle weight fast.',
      services: [
        {
          name: 'Strength Training & Muscle-Gain PT', icon: '💪', tier: 'Premium',
          description: 'Progressive resistance & weight training coached 1-on-1 to pack on healthy lean mass.',
          frequency: '4 days / week', duration: '60 min',
          includes: [
            'Hypertrophy Strength Training split (push / pull / legs)',
            'Guided compound lifts & progressive overload log',
            'Form coaching & injury-safe progression',
          ],
        },
        {
          name: 'Diet Counselling & High-Protein Nutrition', icon: '🍗', tier: 'Upgrade',
          description: 'Calorie-surplus diet nutrition plan built around protein and workout meal timing.',
          frequency: 'Fortnightly review', duration: '20 min',
          includes: [
            '300-500 kcal daily surplus with Indian home-food options',
            '1.6-2 g protein / kg body weight target',
            'Pre- & post-workout nutrition plan',
          ],
        },
        {
          name: 'Monthly BCA Scan & Recovery Room Access', icon: '📊', tier: 'Core',
          description: 'Track pure muscle mass gain on the BCA machine while prioritizing rest.',
          frequency: 'Monthly BCA + weekly recovery', duration: '20 min',
          includes: [
            'Body Composition Analysis (BCA) muscle vs fat report',
            'Recovery Room & rest-day programming',
          ],
        },
      ],
      precautions: ['Keep high-burn cardio light while gaining mass.', 'If weight loss was unintentional, consult a doctor.'],
    };
  }

  if (s.bmiCategory === 'RED') {
    return {
      parameter: 'BMI', category: 'RED', title: 'Body Mass Index', icon: '⚖️', short: 'Weight Loss + PT',
      summary: 'BMI is in the overweight/obese range. A structured Weight Loss Program with PT, Diet Counselling, and BCA tracking works best.',
      pitchLine: 'Our Weight Loss Program pairs Personal Training, Diet Counselling, and BCA scans so you see real fat loss every month.',
      services: [
        {
          name: 'Weight Loss Program + BCA Tracking', icon: '🔥', tier: 'Upgrade',
          description: 'Structured Cardio & Weight Training plus Circuit Workouts built for steady fat loss.',
          frequency: '5 days / week', duration: '60 min',
          includes: [
            '3 Strength Training days + 2 Zone Cardio / Circuit Workout days',
            'Fortnightly BCA (Body Composition Analysis) fat & muscle scan',
            'Weekly weight & inch-loss tracking',
          ],
        },
        {
          name: 'Personal Training (Fat Loss / Special Population)', icon: '🧑‍🏫', tier: 'Premium',
          description: '1-on-1 Personal Training with joint-friendly progressions and daily accountability.',
          frequency: '3 sessions / week', duration: '45 min',
          includes: [
            'Customized fat-burn & strength plan (knee/back safe)',
            'Dedicated trainer accountability & form correction',
            'Monthly BCA & posture review',
          ],
        },
        {
          name: 'Diet Counselling & Nutrition Plan', icon: '🥗', tier: 'Upgrade',
          description: 'Practical calorie-deficit diet nutrition plan tailored to home meals and work routine.',
          frequency: 'Weekly check-in', duration: '15-20 min',
          includes: [
            'Sustainable 300-500 kcal deficit with high protein & fibre',
            'Portion guide, cheat-meal swaps & hydration targets',
          ],
        },
        {
          name: 'Zumba, Aerobics, Bollywood Dance & Spin Bikes', icon: '💃', tier: 'Core',
          description: 'Fun, high-calorie-burn group cardio classes to stay consistent all week.',
          frequency: '3 days / week', duration: '45 min',
          includes: [
            'Zumba, Aerobics & Bollywood Dance group batches',
            'Guided Spin Bike fat-burn rides',
          ],
        },
      ],
      precautions: ['Target 0.5-1 kg fat loss per week.', 'Start low-impact on Spin Bikes / incline walk to protect knees and ankles.'],
    };
  }

  if (s.bmiCategory === 'YELLOW') {
    return {
      parameter: 'BMI', category: 'YELLOW', title: 'Body Mass Index', icon: '⚖️', short: 'Weight Loss + BCA',
      summary: 'BMI is slightly above ideal. Combining Cardio & Weight Training, Circuit Workouts, and Diet Counselling brings quick results.',
      pitchLine: 'A structured Weight Loss & Circuit routine plus monthly BCA scans and Diet Counselling gets you into the green zone fast.',
      services: [
        {
          name: 'Weight Loss & Circuit Workout Plan', icon: '⚖️', tier: 'Core',
          description: 'Balanced Cardio & Weight Training mixed with Circuit Workouts and group batches.',
          frequency: '4 days / week', duration: '45-60 min',
          includes: [
            '2 Strength Training + 2 Circuit Workout / Spin Bike days',
            'Optional Aerobics, Zumba or Functional Training batches',
            '8-10k daily step target',
          ],
        },
        {
          name: 'Diet Counselling + Monthly BCA Scan', icon: '📊', tier: 'Upgrade',
          description: 'Simple daily diet nutrition fixes verified by Body Composition Analysis.',
          frequency: 'Monthly', duration: '20 min',
          includes: [
            'Calorie & protein targets with practical Indian meal swaps',
            'Monthly BCA body-fat %, muscle mass & visceral fat check',
          ],
        },
      ],
      precautions: ['Track BCA fat % monthly rather than daily scale weight.'],
    };
  }

  return {
    parameter: 'BMI', category: 'GREEN', title: 'Body Mass Index', icon: '⚖️', short: 'Strength & CrossFit',
    summary: 'BMI is in the healthy range — ideal base for Strength Training, Functional Training, and CrossFit.',
    pitchLine: 'Great fitness base — level up with Strength Training, CrossFit classes, or Hardcore conditioning blocks.',
    services: [
      {
        name: 'Strength Training & Functional Training', icon: '💪', tier: 'Core',
        description: 'Build lean strength, athletic mobility, and stamina on the gym floor.',
        frequency: '4 days / week', duration: '45-60 min',
        includes: [
          'Cardio & Weight Training + Functional Training zone',
          'Quarterly BCA (Body Composition Analysis) benchmark',
          'Access to group classes, Wi-Fi & Member Lounge',
        ],
      },
      {
        name: 'CrossFit Classes, Tabata & Hardcore Training', icon: '🔥', tier: 'Upgrade',
        description: 'Advanced strength and high-intensity metabolic coaching for peak physique & performance.',
        frequency: '3-4 days / week', duration: '60 min',
        includes: [
          'Coach-led CrossFit classes & Hardcore Training splits',
          'Tabata Workout & high-output Circuit Workout finishers',
        ],
      },
    ],
    precautions: [],
  };
}

// ─── BRI (body roundness / abdominal fat) ───────────────────────────────────
export function getBriPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.briCategory) return null;

  if (s.briCategory === 'RED') {
    return {
      parameter: 'BRI', category: 'RED', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Functional + BCA',
      summary: 'BRI shows elevated central/abdominal fat. Pairing Zone Training, Functional Core work, Diet Counselling, and BCA scans trims waist inches safely.',
      pitchLine: 'Functional core training paired with Zone Cardio, Diet Counselling, and bi-weekly BCA waist tracking delivers visible inch loss.',
      services: [
        {
          name: 'Weight Loss, Zone Training & Circuit Program', icon: '🔥', tier: 'Premium',
          description: 'Full-body fat-burn combining Zone-2 Spin Bikes/cardio with metabolic Circuit Workouts.',
          frequency: '5 days / week', duration: '60 min',
          includes: [
            'Compound Strength Training for high metabolic burn',
            'Zone Training cardio & low-impact Circuit Workout blocks',
            'Waist circumference measured every 2 weeks',
          ],
        },
        {
          name: 'Functional Training & Pilates Core', icon: '🎯', tier: 'Upgrade',
          description: 'Strengthen deep core muscles, posture, and functional movement.',
          frequency: '3 days / week', duration: '30-40 min',
          includes: [
            'Functional Training (kettlebells, TRX, battle ropes, farmer carries)',
            'Pilates core stability, planks & pelvic alignment',
          ],
        },
        {
          name: 'BCA Visceral-Fat Scan & Diet Nutrition Review', icon: '📊', tier: 'Upgrade',
          description: 'Track visceral fat & waist reduction alongside targeted diet nutrition.',
          frequency: 'Fortnightly', duration: '20 min',
          includes: [
            'BCA visceral fat, waist-to-height & muscle retention report',
            'Sugar/refined-carb reduction via Diet Counselling',
          ],
        },
      ],
      precautions: ['Pair core exercises with overall fat-loss training & diet.', 'Consider a routine blood sugar and lipid check-up.'],
    };
  }

  if (s.briCategory === 'YELLOW') {
    return {
      parameter: 'BRI', category: 'YELLOW', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Functional & Circuit',
      summary: 'BRI is moderate. Functional Training, Circuit/Tabata blocks, and Pilates will tighten waist inches into the green zone.',
      pitchLine: 'Adding Functional Training, Circuit Workouts, and Pilates core sessions trims waist inches and sharpens posture fast.',
      services: [
        {
          name: 'Functional Training, Tabata & Circuit Workouts', icon: '⚡', tier: 'Upgrade',
          description: 'Metabolic conditioning and core strength to burn stubborn midsection fat.',
          frequency: '3-4 days / week', duration: '40 min',
          includes: [
            'Functional Training circuits (kettlebell, TRX, medicine ball)',
            'Tabata Workout & core conditioning blocks',
          ],
        },
        {
          name: 'Power Yoga, Pilates & Spin Bike Cardio', icon: '🧘', tier: 'Core',
          description: 'Core-sculpting Pilates & Power Yoga paired with calorie-burning Spin Bike rides.',
          frequency: '3 days / week', duration: '45 min',
          includes: [
            'Pilates core stability & Power Yoga flows',
            'Spin Bike & Aerobics fat-burn sessions',
          ],
        },
      ],
      precautions: ['Re-measure waist and BCA monthly.'],
    };
  }

  return {
    parameter: 'BRI', category: 'GREEN', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Functional & Core',
    summary: 'BRI is healthy — great core waist-to-height ratio.',
    pitchLine: 'Keep your core athletic and conditioned with Functional Training, Pilates, or Kickboxing / MMA sessions.',
    services: [
      {
        name: 'Functional Training, Pilates & Core Conditioning', icon: '🤸', tier: 'Core',
        description: 'Maintain waist definition, core stability, and athletic mobility.',
        frequency: '2-3 days / week', duration: '30-40 min',
        includes: [
          'Functional Training & Pilates core circuits',
          'Mobility, posture & athletic conditioning',
        ],
      },
      {
        name: 'Kickboxing, MMA & Tabata Conditioning', icon: '🥊', tier: 'Upgrade',
        description: 'High-energy combat & interval conditioning for core power and agility.',
        frequency: '2-3 days / week', duration: '45 min',
        includes: [
          'Coach-led Kickboxing & MMA bag/pad workouts',
          'Explosive Tabata & Circuit Workout finishers',
        ],
      },
    ],
    precautions: [],
  };
}

// ─── Sleep (B-PSQI adapted, 0-15) ───────────────────────────────────────────
export function getSleepPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.sleepCategory) return null;
  const scoreText = typeof s.sleepScore === 'number' ? `${s.sleepScore} / 15` : undefined;

  if (s.sleepCategory === 'RED') {
    return {
      parameter: 'Sleep', category: 'RED', title: 'Sleep Quality', icon: '🌙', short: 'Spa & Recovery Room', scoreText,
      summary: 'Sleep quality is poor. Muscle recovery and fat loss stall without deep rest — prioritize Spa, Steam Bath, and Recovery Room care.',
      pitchLine: 'Better results happen when you recover well — our Recovery Room, Steam Bath, Spa, and evening Yoga help you sleep deeper.',
      services: [
        {
          name: 'Recovery Room, Spa & Sleep Coaching', icon: '🧖', tier: 'Premium',
          description: 'Dedicated recovery room sessions, relaxing spa therapy, and weekly sleep-habit coaching.',
          frequency: '2-3 days / week', duration: '30 min',
          includes: [
            'Guided Recovery Room & Spa relaxation therapy',
            'Consistent bedtime, caffeine-cutoff & wind-down plan',
            'Training load adjusted on low-sleep days',
          ],
        },
        {
          name: 'Steam Bath / Steam Room & Hot-Cold Shower', icon: '♨️', tier: 'Upgrade',
          description: 'Post-workout steam relaxation and contrast hot & cold shower therapy to release body tension.',
          frequency: '2-3 days / week', duration: '20 min',
          includes: [
            'Steam Bath / Steam Room muscle relaxation',
            'Hot & Cold Shower therapy for nervous-system calm',
            'Electrolyte & hydration routine in Member Lounge',
          ],
        },
        {
          name: 'Evening Yoga, Pilates & Breathwork', icon: '🧘', tier: 'Upgrade',
          description: 'Calming mobility, gentle Pilates stretches, and breathwork to fall asleep faster.',
          frequency: '4 days / week', duration: '30-40 min',
          includes: [
            'Restorative stretching & foam rolling',
            'Bhramari pranayama & guided yoga nidra relaxation',
          ],
        },
      ],
      precautions: [
        'Avoid Hardcore Training, late-night CrossFit/Tabata, or caffeine pre-workouts after 5 pm.',
        'Keep workouts moderate on days following under 5 hours of sleep.',
        'If poor sleep persists over 4 weeks or includes loud snoring/daytime fatigue, advise a doctor check.',
      ],
    };
  }

  if (s.sleepCategory === 'YELLOW') {
    return {
      parameter: 'Sleep', category: 'YELLOW', title: 'Sleep Quality', icon: '🌙', short: 'Steam & Mobility', scoreText,
      summary: 'Sleep is mildly disrupted. Post-workout Steam Room, Hot & Cold / Chiller Shower recovery, and evening mobility will deepen rest.',
      pitchLine: 'Adding Steam Bath, Hot & Cold Shower recovery, and evening Pilates/Yoga mobility boosts your daily energy and workout recovery.',
      services: [
        {
          name: 'Steam Room & Hot-Cold / Chiller Shower Access', icon: '♨️', tier: 'Upgrade',
          description: 'Post-training steam bath and contrast / chiller shower recovery to unwind sore muscles.',
          frequency: '2 days / week', duration: '20 min',
          includes: [
            'Steam Bath / Steam Room session after workouts',
            'Hot & Cold Shower or post-sweat Chiller Shower refresh',
          ],
        },
        {
          name: 'Recovery Room, Pilates & Sleep Routine', icon: '🧘', tier: 'Core',
          description: 'Guided cooldown mobility in the Recovery Room plus simple sleep-hygiene habits.',
          frequency: '2-3 days / week', duration: '30 min',
          includes: [
            'Recovery Room stretching, foam rolling & Pilates release',
            '7-8 hr sleep target & late-screen/caffeine cutoff tips',
          ],
        },
      ],
      precautions: [
        'Re-check sleep quality after 30 days of consistent training.',
        'Limit caffeine within 6 hours of bedtime.',
      ],
    };
  }

  return {
    parameter: 'Sleep', category: 'GREEN', title: 'Sleep Quality', icon: '🌙', short: 'Steam & Recovery', scoreText,
    summary: 'Sleep quality is healthy — strong recovery base for heavy Strength Training, CrossFit, and combat workouts.',
    pitchLine: 'Your sleep supports strong recovery — add Chiller Shower, Steam Bath, or Spa recovery to keep training hard injury-free.',
    services: [
      {
        name: 'Recovery Room, Chiller Shower & Mobility', icon: '❄️', tier: 'Core',
        description: 'Keep muscles fresh between heavy Strength, Functional, or CrossFit sessions.',
        frequency: '2-3 days / week', duration: '20-30 min',
        includes: [
          'Recovery Room cooldown & guided stretching',
          'Chiller Shower / Hot & Cold Shower post-workout refresh',
        ],
      },
      {
        name: 'Steam Bath, Spa & Member Lounge Add-on', icon: '🧖', tier: 'Upgrade',
        description: 'Weekly wellness recovery package to unwind after intense training weeks.',
        frequency: '1-2 days / week', duration: '25 min',
        includes: [
          'Steam Room / Steam Bath & Spa relaxation access',
          'Member Lounge & Wi-Fi recovery zone',
        ],
      },
    ],
    precautions: [],
  };
}

// ─── Stress (PSS-4, 0-16) ───────────────────────────────────────────────────
export function getStressPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.stressCategory) return null;
  const scoreText = typeof s.stressScore === 'number' ? `${s.stressScore} / 16` : undefined;

  if (s.stressCategory === 'RED') {
    return {
      parameter: 'Stress', category: 'RED', title: 'Stress Level', icon: '🧠', short: 'Power Yoga & Spa', scoreText,
      summary: 'Stress levels are high. Combine calming Power Yoga / Pilates, Spa & Steam Bath recovery, and feel-good group movement.',
      pitchLine: 'Use the gym as your daily stress reset — Power Yoga, Steam/Spa recovery, and uplifting group sessions leave you refreshed, not drained.',
      services: [
        {
          name: 'Power Yoga, Pilates & Breathwork Program', icon: '🧘', tier: 'Premium',
          description: 'Mind-body yoga flow, Pilates breathing, and neck/back tension release.',
          frequency: '4-5 days / week', duration: '45 min',
          includes: [
            'Guided pranayama, meditation & grounding drills',
            'Power Yoga (flow pace) & restorative Pilates mobility',
            'Shoulder, neck & spine decompression stretches',
          ],
        },
        {
          name: 'Spa, Steam Bath & Recovery Room Package', icon: '🧖', tier: 'Upgrade',
          description: 'Physical tension release through steam, spa recovery, and contrast showers.',
          frequency: '2-3 days / week', duration: '25-30 min',
          includes: [
            'Steam Bath / Steam Room & Spa relaxation sessions',
            'Hot & Cold Shower refresh + calm Member Lounge unwind',
          ],
        },
        {
          name: 'Zone Training, Zumba & Bollywood Dance', icon: '💃', tier: 'Core',
          description: 'Mood-lifting group classes and steady Zone-2 cardio without max-effort burnout.',
          frequency: '3-4 days / week', duration: '35-45 min',
          includes: [
            'Fun Zumba, Bollywood Dance & Aerobics batches',
            'Rhythmic Zone-2 Spin Bike or treadmill sessions',
          ],
        },
      ],
      precautions: [
        'Skip punishing Hardcore Training or max-effort lifts on high-stress days.',
        'Prioritize consistency over intensity — even 30 minutes lowers stress hormones.',
        'If stress feels overwhelming or persistent, advise speaking with a qualified doctor or counsellor.',
      ],
    };
  }

  if (s.stressCategory === 'YELLOW') {
    return {
      parameter: 'Stress', category: 'YELLOW', title: 'Stress Level', icon: '🧠', short: 'Zumba, Yoga & MMA', scoreText,
      summary: 'Stress is moderate. Fun group batches like Zumba/Bollywood Dance, Power Yoga, or Kickboxing pad-work keep stress in check.',
      pitchLine: 'Mixing your floor workouts with Zumba, Power Yoga, or Kickboxing sessions melts work stress and keeps motivation high.',
      services: [
        {
          name: 'Zumba, Bollywood Dance & Aerobics Batches', icon: '💃', tier: 'Core',
          description: 'Upbeat group workouts that boost mood, burn calories, and build routine.',
          frequency: '3 days / week', duration: '45 min',
          includes: [
            'Evening / morning Zumba, Aerobics & Bollywood Dance',
            'Member Lounge & social accountability',
          ],
        },
        {
          name: 'Power Yoga & Pilates Flow', icon: '🧘', tier: 'Upgrade',
          description: 'Guided breathwork, core control, and full-body flexibility after work.',
          frequency: '2-3 days / week', duration: '45 min',
          includes: [
            'Power Yoga vinyasa & pranayama breathing',
            'Pilates core & posture release',
          ],
        },
        {
          name: 'Kickboxing & MMA Stress-Buster Classes', icon: '🥊', tier: 'Upgrade',
          description: 'Coach-led bag and pad sessions for a fun, high-energy mental release.',
          frequency: '2 days / week', duration: '45 min',
          includes: [
            'Guided Kickboxing & MMA striking combinations',
            'Cooldown stretch & breathing finish',
          ],
        },
      ],
      precautions: ['Check in on energy and recovery weekly alongside workouts.'],
    };
  }

  return {
    parameter: 'Stress', category: 'GREEN', title: 'Stress Level', icon: '🧠', short: 'Zumba & Kickboxing', scoreText,
    summary: 'Stress levels are low and well balanced — ready for social group batches and combat/athletic classes.',
    pitchLine: 'Great mindset for consistency — keep workouts exciting with Zumba, Bollywood Dance, Power Yoga, or Kickboxing & MMA.',
    services: [
      {
        name: 'Zumba, Aerobics & Bollywood Dance Classes', icon: '🤸', tier: 'Core',
        description: 'High-spirit group batches to keep weekly training fun, social, and consistent.',
        frequency: '2-3 days / week', duration: '45 min',
        includes: [
          'Zumba, Aerobics, Bollywood Dance & Spin Bike batches',
          'Member Lounge & Wi-Fi community access',
        ],
      },
      {
        name: 'Kickboxing, MMA & Power Yoga Add-on', icon: '🥊', tier: 'Upgrade',
        description: 'Blend combat conditioning with flexibility and breathwork.',
        frequency: '2-3 days / week', duration: '45 min',
        includes: [
          'Kickboxing & MMA conditioning classes',
          'Power Yoga & Pilates mobility sessions',
        ],
      },
    ],
    precautions: [],
  };
}

export function getAllPlans(s: MeasurementInput): ParameterPlan[] {
  return [
    getBpPlan(s),
    getBmiPlan(s),
    getBriPlan(s),
    getSleepPlan(s),
    getStressPlan(s),
  ].filter((p): p is ParameterPlan => p !== null);
}

export function getServiceKey(parameter: ParameterPlan['parameter'], serviceName: string): string {
  return `${parameter}:${serviceName}`;
}

export function getDefaultSelectedKeys(plans: ParameterPlan[]): string[] {
  return plans
    .map((p) => (p.services[0] ? getServiceKey(p.parameter, p.services[0].name) : null))
    .filter((k): k is string => k !== null);
}

function joinNatural(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function buildCombinationSalesTip(s: MeasurementInput): string {
  const bpRed = s.bpCategory === 'RED';
  const underweight = s.bmiValue !== null && s.bmiValue < 18.5;
  const redOffers: string[] = [];
  const yellowOffers: string[] = [];
  const greenUpsells: string[] = [];

  if (bpRed) {
    redOffers.push('Special Population Personal Training (BP-monitored)');
    redOffers.push('Gentle Yoga, Pilates & Pranayama');

    if (underweight) {
      yellowOffers.push('High-Protein & Low-Sodium Diet Counselling + Monthly BCA');
    } else if (s.bmiCategory === 'RED' || s.briCategory === 'RED') {
      redOffers.push('Low-Impact Weight Loss + Low-Sodium Diet Counselling & BCA');
    } else if (s.bmiCategory === 'YELLOW' || s.briCategory === 'YELLOW') {
      yellowOffers.push('Low-Sodium Diet Counselling + Monthly BCA Scan');
    } else {
      redOffers.push('Low-Sodium Diet Counselling');
    }

    if (s.sleepCategory === 'RED' || s.stressCategory === 'RED') {
      redOffers.push('Recovery Room & Guided Relaxation Coaching');
    } else if (s.sleepCategory === 'YELLOW' || s.stressCategory === 'YELLOW') {
      yellowOffers.push('Recovery Room & Breathwork Cooldown');
    }

    return `Offer Basic Gym Membership combined with ${joinNatural([...redOffers, ...yellowOffers])}.`;
  }

  let hasDietBca = false;
  let hasSpaSteam = false;

  // BMI
  if (underweight) {
    yellowOffers.push('Strength Training Personal Training (PT)');
    yellowOffers.push('High-Protein Diet Counselling + Monthly BCA');
    hasDietBca = true;
  } else if (s.bmiCategory === 'RED') {
    redOffers.push('Weight Loss Program + Personal Training (PT)');
    redOffers.push('Diet Counselling & BCA Scan');
    hasDietBca = true;
  } else if (s.bmiCategory === 'YELLOW') {
    yellowOffers.push('Weight Loss & Circuit Workouts');
    yellowOffers.push('Diet Counselling + Monthly BCA');
    hasDietBca = true;
  }

  // BRI (waist / abdominal fat)
  if (s.briCategory === 'RED') {
    redOffers.push(
      s.bmiCategory === 'RED'
        ? 'Functional & Pilates Core Training'
        : 'Functional Core & Zone Fat-Loss Training'
    );
    if (!hasDietBca) {
      redOffers.push('Diet Counselling & BCA Visceral-Fat Scan');
      hasDietBca = true;
    }
  } else if (s.briCategory === 'YELLOW') {
    yellowOffers.push('Functional Training, Tabata & Pilates Core');
  }

  // BP (moderate)
  if (s.bpCategory === 'YELLOW') {
    yellowOffers.push('Zone Spin-Bike Cardio & Power Yoga');
  }

  // Sleep
  if (s.sleepCategory === 'RED') {
    redOffers.push('Spa, Steam Bath & Recovery Room Package');
    hasSpaSteam = true;
  } else if (s.sleepCategory === 'YELLOW') {
    yellowOffers.push('Steam Room & Hot-Cold / Chiller Shower Recovery');
    hasSpaSteam = true;
  }

  // Stress
  if (s.stressCategory === 'RED') {
    redOffers.push('Power Yoga, Pilates & Zumba / Bollywood Dance');
    if (!hasSpaSteam) {
      redOffers.push('Spa & Steam Bath Recovery');
      hasSpaSteam = true;
    }
  } else if (s.stressCategory === 'YELLOW') {
    yellowOffers.push('Zumba / Bollywood Dance, Power Yoga, or Kickboxing Batches');
  }

  const priorityOffers = [...redOffers, ...yellowOffers];

  if (priorityOffers.length === 0) {
    const fitOffers: string[] = ['Strength Training & CrossFit / Functional Classes'];
    if (s.stressCategory === 'GREEN') {
      fitOffers.push('Zumba, Aerobics, or Kickboxing / MMA Batches');
    } else if (s.briCategory === 'GREEN') {
      fitOffers.push('Kickboxing / MMA or Tabata Conditioning');
    }
    if (s.sleepCategory === 'GREEN') {
      fitOffers.push('Steam Bath, Chiller Shower & Recovery Room Access');
    }
    fitOffers.push('Quarterly BCA Scans');

    return `Offer Basic Gym Membership combined with ${joinNatural(fitOffers)}.`;
  }

  if (priorityOffers.length <= 3) {
    if (s.sleepCategory === 'GREEN' && !hasSpaSteam) {
      greenUpsells.push('Steam / Chiller Shower Recovery');
    }
    if (s.stressCategory === 'GREEN') {
      greenUpsells.push('Zumba & Kickboxing / MMA batches');
    } else if (s.briCategory === 'GREEN' && !s.sleepCategory && !s.stressCategory && priorityOffers.length <= 2) {
      greenUpsells.push('Functional Core Conditioning');
    }
  }

  if (greenUpsells.length > 0) {
    return `Offer Basic Gym Membership combined with ${joinNatural(priorityOffers)} — plus optional ${joinNatural(greenUpsells)}.`;
  }

  return `Offer Basic Gym Membership combined with ${joinNatural(priorityOffers)}.`;
}

export function getRecommendedBundle(s: MeasurementInput): RecommendedBundle {
  const cats = [s.bpCategory, s.bmiCategory, s.briCategory, s.sleepCategory ?? null, s.stressCategory ?? null];
  const redCount = cats.filter((c) => c === 'RED').length;
  const yellowCount = cats.filter((c) => c === 'YELLOW').length;
  const underweight = s.bmiValue !== null && s.bmiValue < 18.5;
  const lifestyleRed = (s.sleepCategory === 'RED' ? 1 : 0) + (s.stressCategory === 'RED' ? 1 : 0);
  const sleepOrStressRed = lifestyleRed > 0;
  const sleepOrStressYellow = s.sleepCategory === 'YELLOW' || s.stressCategory === 'YELLOW';
  const hasBothLifestyle = !!(s.sleepCategory && s.stressCategory);
  const pitchTip = buildCombinationSalesTip(s);

  if (s.bpCategory === 'RED') {
    return {
      title: 'Basic Membership + Special Population PT Plan',
      subtitle: sleepOrStressRed
        ? 'Basic Gym Membership paired with supervised Special Population PT, gentle Yoga/Pilates, Recovery Room, and Diet Counselling.'
        : 'Basic Gym Membership paired with supervised Special Population PT, gentle Yoga/Pranayama, and Low-Sodium Diet Counselling.',
      tierLabel: 'High-Priority PT Fit',
      tierTone: 'pt',
      pitchTip,
      requiresMedicalClearance: true,
    };
  }

  if (underweight) {
    return {
      title: 'Basic Membership + Strength PT, Diet & BCA Plan',
      subtitle: sleepOrStressRed
        ? 'Basic Gym Membership with 1-on-1 Strength Training PT, high-protein Diet Counselling, monthly BCA scans, and Spa/Recovery Room care.'
        : 'Basic Gym Membership with 1-on-1 Strength Training PT, high-protein Diet Counselling, and monthly BCA muscle tracking.',
      tierLabel: redCount > 0 ? 'High-Priority PT Fit' : 'Guided Upgrade Fit',
      tierTone: redCount > 0 ? 'pt' : 'upgrade',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (s.bmiCategory === 'RED' || s.briCategory === 'RED') {
    return {
      title: sleepOrStressRed
        ? 'Basic Membership + Weight Loss, PT & Recovery Bundle'
        : 'Basic Membership + Weight Loss, PT & Diet Bundle',
      subtitle: sleepOrStressRed
        ? 'Basic Gym Membership with Weight Loss Program, Functional/Circuit training, Diet Counselling, BCA scans, and Steam/Spa recovery.'
        : 'Basic Gym Membership with Personal Training, Functional & Circuit Workouts, Diet Counselling, and fortnightly BCA scans.',
      tierLabel: 'High-Priority PT Fit',
      tierTone: 'pt',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (lifestyleRed >= 2) {
    return {
      title: 'Basic Membership + Power Yoga, Spa & Recovery Bundle',
      subtitle: 'Basic Gym Membership paired with Power Yoga & Pilates, Steam Bath / Hot-Cold Shower, and Spa & Recovery Room sessions.',
      tierLabel: 'High-Priority Wellness Fit',
      tierTone: 'pt',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (s.sleepCategory === 'RED') {
    return {
      title: 'Basic Membership + Spa, Steam & Recovery Room Plan',
      subtitle: 'Basic Gym Membership paired with Recovery Room, Steam Bath, Hot-Cold Shower, and evening Yoga/Pilates.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (s.stressCategory === 'RED') {
    return {
      title: 'Basic Membership + Power Yoga, Spa & Group Reset',
      subtitle: 'Basic Gym Membership paired with Power Yoga & Pilates, Steam/Spa recovery, and Zumba / Bollywood Dance batches.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (yellowCount >= 2) {
    return {
      title: sleepOrStressYellow
        ? 'Basic Membership + Functional, Diet & Steam Recovery'
        : 'Basic Membership + Weight Loss, Functional & Diet Plan',
      subtitle: sleepOrStressYellow
        ? 'Basic Gym Membership with Circuit & Functional Training, Spin Bikes, Diet Counselling + BCA, and Yoga / Steam recovery.'
        : 'Basic Gym Membership with Functional/Circuit Workouts, Spin Bikes, and Diet Counselling + monthly BCA.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  if (yellowCount === 1 || redCount === 1) {
    return {
      title: 'Basic Membership + Targeted Specialty Upgrade',
      subtitle: 'Basic Gym Membership boosted with focused coaching matched to their screening results.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip,
      requiresMedicalClearance: false,
    };
  }

  return {
    title: 'Basic Membership + CrossFit, Combat & Recovery Pack',
    subtitle: hasBothLifestyle
      ? 'Basic Gym Membership paired with CrossFit/Tabata/MMA batches, Chiller Shower & Steam recovery, and BCA tracking.'
      : 'Basic Gym Membership paired with Strength Training, CrossFit/Functional classes, Kickboxing/MMA, and BCA scans.',
    tierLabel: 'Core + Performance Fit',
    tierTone: 'core',
    pitchTip,
    requiresMedicalClearance: false,
  };
}

export function buildPlanWhatsAppText(
  memberName: string,
  bundle: RecommendedBundle,
  selected: { name: string; frequency: string; duration: string }[]
): string {
  const hasBaseMembership = selected.some((s) =>
    s.name.toLowerCase().includes('general training')
  );
  const lines = [
    ...(hasBaseMembership ? [] : ['• Basic Gym Membership (Cardio & Weight Floor Access)']),
    ...selected.map((s) => `• ${s.name} (${s.frequency}, ${s.duration})`),
  ];
  return [
    `Hi ${memberName}! Based on your complete screening, we prepared your personalized *${bundle.title}*:`,
    '',
    ...lines,
    '',
    'Reply here to confirm your trial session or get membership & package pricing.',
  ].join('\n');
}
