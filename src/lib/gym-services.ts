import { Category } from './types';

// Measurements a gym needs to suggest services.
export interface MeasurementInput {
  bpSystolic?: number | null;
  bpDiastolic?: number | null;
  bpCategory: Category | null;
  bmiValue: number | null;
  bmiCategory: Category | null;
  briValue?: number | null;
  briCategory: Category | null;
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
  parameter: 'BP' | 'BMI' | 'BRI';
  title: string;
  /** Very short service prefix shown under the measurement in the table row */
  short: string;
  icon: string;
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

// ─── Blood pressure ─────────────────────────────────────────────────────────
export function getBpPlan(s: MeasurementInput): ParameterPlan | null {
  if (!s.bpCategory) return null;

  if (s.bpCategory === 'RED') {
    return {
      parameter: 'BP', title: 'Blood Pressure', icon: '❤️', short: 'Heart-Safe Training',
      summary: 'Blood pressure is in the high range. Training should be gentle and supervised.',
      pitchLine: 'With supervised sessions, you can exercise safely and track progress without pushing too hard.',
      services: [
        {
          name: 'Heart-Safe Low-Intensity Training', icon: '🚶', tier: 'Premium',
          description: 'Gentle, supervised sessions that keep the heart rate in a safe zone.',
          frequency: '3-4 days / week', duration: '30-40 min',
          includes: ['Brisk walking / light cycling (RPE 3-5 of 10)', 'Light resistance bands and machines, high reps', 'Mobility and stretching', 'BP check before and after every session'],
        },
        {
          name: 'Yoga & Pranayama', icon: '🧘', tier: 'Upgrade',
          description: 'Breathing and relaxation practices that support blood pressure control.',
          frequency: '4-5 days / week', duration: '30 min',
          includes: ['Anulom-vilom, bhramari and deep belly breathing', 'Gentle asanas (no inversions)', 'Guided relaxation (shavasana)'],
        },
        {
          name: 'Low-Sodium Diet Guidance', icon: '🥗', tier: 'Upgrade',
          description: 'A DASH-style eating plan with reduced salt.',
          frequency: 'Monthly review', duration: '20 min',
          includes: ['Salt under 5 g / day', 'More fruit, vegetables, whole grains and potassium-rich foods', 'Cutting down packaged and fried food'],
        },
      ],
      precautions: [
        'Medical clearance is advised before starting any training.',
        'Avoid heavy lifting, breath-holding (Valsalva) and high-intensity intervals.',
        'Stop immediately if there is dizziness, chest discomfort or severe headache.',
      ],
    };
  }

  if (s.bpCategory === 'YELLOW') {
    return {
      parameter: 'BP', title: 'Blood Pressure', icon: '❤️', short: 'Cardio + Yoga',
      summary: 'Blood pressure is slightly elevated. Regular moderate activity usually brings it down.',
      pitchLine: 'A steady cardio and yoga routine helps build stamina and keeps heart health on track.',
      services: [
        {
          name: 'Moderate Cardio Conditioning', icon: '🏃', tier: 'Core',
          description: 'Steady-state cardio to improve heart health.',
          frequency: '4-5 days / week', duration: '30-45 min',
          includes: ['Treadmill, cycling or cross-trainer at 60-70% max heart rate', 'Gradual progression every 2 weeks', 'Cool-down with stretching'],
        },
        {
          name: 'Yoga & Stress Relief Classes', icon: '🧘', tier: 'Upgrade',
          description: 'Relaxation and breathing to help keep blood pressure down.',
          frequency: '2-3 days / week', duration: '45 min',
          includes: ['Pranayama and meditation', 'Flexibility flow', 'Stress management tips'],
        },
        {
          name: 'Light Strength Training', icon: '🏋️', tier: 'Core',
          description: 'Controlled resistance work with moderate loads.',
          frequency: '2 days / week', duration: '30 min',
          includes: ['Machine and dumbbell circuits, 12-15 reps', 'Full-body routine', 'Proper breathing technique'],
        },
      ],
      precautions: [
        'Re-check BP every 2 weeks for the first 2 months.',
        'Limit salt and caffeine around workouts.',
      ],
    };
  }

  return {
    parameter: 'BP', title: 'Blood Pressure', icon: '❤️', short: 'Regular Training',
    summary: 'Blood pressure is normal. No restrictions on training.',
    pitchLine: 'You are cleared for full gym access, strength training, and high-energy group classes.',
    services: [
      {
        name: 'General Fitness Membership', icon: '🏋️', tier: 'Core',
        description: 'Full access to the gym floor, cardio and strength equipment.',
        frequency: '3-5 days / week', duration: '45-60 min',
        includes: ['Open gym access', 'Group classes (Zumba, HIIT, spin)', 'Orientation session with a trainer'],
      },
      {
        name: 'Heart-Health Maintenance', icon: '❤️', tier: 'Core',
        description: 'Keep BP in the healthy range with a balanced routine.',
        frequency: '150 min / week of cardio', duration: 'Ongoing',
        includes: ['Mix of cardio and strength', 'BP re-check every 3 months'],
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
      parameter: 'BMI', title: 'Body Mass Index', icon: '⚖️', short: 'Muscle Gain',
      summary: 'BMI is below the healthy range. The goal is to build lean mass.',
      pitchLine: 'Pairing structured strength training with a protein plan delivers visible muscle gain faster.',
      services: [
        {
          name: 'Strength & Muscle Gain Program', icon: '💪', tier: 'Premium',
          description: 'Progressive resistance training to add healthy muscle weight.',
          frequency: '4 days / week', duration: '60 min',
          includes: ['Push / pull / legs split', 'Compound lifts: squat, deadlift, bench, row', 'Progressive overload tracked every week'],
        },
        {
          name: 'High-Protein Nutrition Plan', icon: '🍗', tier: 'Upgrade',
          description: 'A calorie-surplus diet built around protein.',
          frequency: 'Fortnightly review', duration: '20 min',
          includes: ['Surplus of 300-500 kcal / day', '1.6-2 g protein per kg body weight', 'Meal timing around workouts'],
        },
        {
          name: 'Recovery & Sleep Coaching', icon: '😴', tier: 'Core',
          description: 'Gaining weight depends on recovery.',
          frequency: 'Monthly', duration: '15 min',
          includes: ['7-9 hours sleep target', 'Rest-day planning', 'Hydration guidance'],
        },
      ],
      precautions: ['Keep cardio light while gaining.', 'If weight loss is unintentional, check with a doctor.'],
    };
  }

  if (s.bmiCategory === 'RED') {
    return {
      parameter: 'BMI', title: 'Body Mass Index', icon: '⚖️', short: 'Fat Loss',
      summary: 'BMI is in the overweight/obese range. Fat loss is the priority.',
      pitchLine: 'Members get far better results when workouts, diet coaching, and PT accountability are combined.',
      services: [
        {
          name: 'Fat Loss Program', icon: '🔥', tier: 'Upgrade',
          description: 'Structured cardio and strength plan for steady fat loss.',
          frequency: '5 days / week', duration: '60 min',
          includes: ['3 strength days + 2 cardio days', 'Low-impact start, then HIIT intervals', 'Weekly weight and waist tracking'],
        },
        {
          name: 'Calorie-Controlled Diet Plan', icon: '🥗', tier: 'Upgrade',
          description: 'A realistic deficit diet that suits the member\'s lifestyle.',
          frequency: 'Weekly check-in', duration: '15-20 min',
          includes: ['300-500 kcal daily deficit', 'High-protein, high-fibre meals', 'Portion control and food swaps'],
        },
        {
          name: 'Personal Training', icon: '🧑‍🏫', tier: 'Premium',
          description: 'One-on-one coaching for accountability and safe progression.',
          frequency: '2-3 sessions / week', duration: '45 min',
          includes: ['Customised plan', 'Form correction', 'Monthly body measurements'],
        },
      ],
      precautions: ['Aim for 0.5-1 kg loss per week.', 'Start low impact to protect knees and joints.'],
    };
  }

  if (s.bmiCategory === 'YELLOW') {
    return {
      parameter: 'BMI', title: 'Body Mass Index', icon: '⚖️', short: 'Weight Mgmt',
      summary: 'BMI is slightly above the ideal range. A balanced plan will keep it from rising.',
      pitchLine: 'A few simple nutrition tweaks plus a balanced weekly routine bring quick, sustainable results.',
      services: [
        {
          name: 'Weight Management Plan', icon: '⚖️', tier: 'Core',
          description: 'Balanced training and eating guidance to move back into the healthy range.',
          frequency: '4 days / week', duration: '45-60 min',
          includes: ['2 strength + 2 cardio days', 'Daily step target (8-10k)', 'Monthly progress review'],
        },
        {
          name: 'Nutrition Consultation', icon: '🥗', tier: 'Upgrade',
          description: 'Simple changes to daily eating habits.',
          frequency: 'Monthly', duration: '20 min',
          includes: ['Calorie and protein targets', 'Meal planning basics'],
        },
      ],
      precautions: ['Track weight weekly, not daily.'],
    };
  }

  return {
    parameter: 'BMI', title: 'Body Mass Index', icon: '⚖️', short: 'Fitness Maintenance',
    summary: 'BMI is in the healthy range.',
    pitchLine: 'Great starting base — focus on building strength, stamina, and hitting performance milestones.',
    services: [
      {
        name: 'Fitness Maintenance Program', icon: '🏆', tier: 'Core',
        description: 'Keep weight and strength steady while improving performance.',
        frequency: '3-4 days / week', duration: '45-60 min',
        includes: ['Balanced strength and cardio split', 'Quarterly progress tests', 'Optional group classes'],
      },
      {
        name: 'Strength & Conditioning', icon: '💪', tier: 'Upgrade',
        description: 'Build strength and stamina for specific goals.',
        frequency: '3 days / week', duration: '60 min',
        includes: ['Goal-based programming', 'Mobility work'],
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
      parameter: 'BRI', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Fat Loss + Core',
      summary: 'BRI shows a high level of central body fat, which is linked to cardiometabolic risk.',
      pitchLine: 'Targeted core work combined with fat-loss training shows clear inch loss within weeks.',
      services: [
        {
          name: 'Central Fat Reduction Program', icon: '🔥', tier: 'Premium',
          description: 'Whole-body training plus diet to reduce waist circumference.',
          frequency: '5 days / week', duration: '60 min',
          includes: ['Strength training for large muscle groups', 'Zone-2 cardio and interval blocks', 'Waist measured every 2 weeks'],
        },
        {
          name: 'Core & Functional Training', icon: '🎯', tier: 'Upgrade',
          description: 'Strengthen the core and improve posture and movement.',
          frequency: '3 days / week', duration: '25 min',
          includes: ['Planks, dead-bugs, bird-dogs, farmer carries', 'Pelvic stability work', 'Progressions every 3 weeks'],
        },
        {
          name: 'Metabolic Health Check-ins', icon: '📋', tier: 'Upgrade',
          description: 'Track progress and risk markers.',
          frequency: 'Monthly', duration: '15 min',
          includes: ['Waist and weight tracking', 'Diet adherence review', 'Doctor referral if needed'],
        },
      ],
      precautions: ['Spot reduction does not work: pair core work with overall fat loss.', 'Consider a blood sugar and lipid check-up.'],
    };
  }

  if (s.briCategory === 'YELLOW') {
    return {
      parameter: 'BRI', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Core Training',
      summary: 'BRI is moderate. Core strength and a small waist reduction will bring it to the healthy range.',
      pitchLine: 'Adding focused core and conditioning blocks helps trim inches and improve posture quickly.',
      services: [
        {
          name: 'Core & Functional Training', icon: '🎯', tier: 'Upgrade',
          description: 'Strengthen the core and improve movement quality.',
          frequency: '3 days / week', duration: '25-30 min',
          includes: ['Plank variations, leg raises, rotations', 'Kettlebell and TRX basics'],
        },
        {
          name: 'Cardio Conditioning', icon: '🏃', tier: 'Core',
          description: 'Regular cardio to reduce abdominal fat.',
          frequency: '3 days / week', duration: '30-40 min',
          includes: ['Steady-state and interval cardio', 'Group HIIT classes'],
        },
      ],
      precautions: ['Re-measure waist every month.'],
    };
  }

  return {
    parameter: 'BRI', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'General Conditioning',
    summary: 'BRI is healthy.',
    pitchLine: 'Keep core strength and mobility sharp with short conditioning add-ons.',
    services: [
      {
        name: 'General Conditioning', icon: '🤸', tier: 'Core',
        description: 'Keep the waist and core strong.',
        frequency: '2-3 days / week', duration: '20-30 min',
        includes: ['Core circuits', 'Mobility and posture work'],
      },
    ],
    precautions: [],
  };
}

export function getAllPlans(s: MeasurementInput): ParameterPlan[] {
  return [getBpPlan(s), getBmiPlan(s), getBriPlan(s)].filter((p): p is ParameterPlan => p !== null);
}

export function getServiceKey(parameter: ParameterPlan['parameter'], serviceName: string): string {
  return `${parameter}:${serviceName}`;
}

export function getDefaultSelectedKeys(plans: ParameterPlan[]): string[] {
  return plans
    .map((p) => (p.services[0] ? getServiceKey(p.parameter, p.services[0].name) : null))
    .filter((k): k is string => k !== null);
}

export function getRecommendedBundle(s: MeasurementInput): RecommendedBundle {
  const cats = [s.bpCategory, s.bmiCategory, s.briCategory];
  const redCount = cats.filter((c) => c === 'RED').length;
  const yellowCount = cats.filter((c) => c === 'YELLOW').length;
  const underweight = s.bmiValue !== null && s.bmiValue < 18.5;

  if (s.bpCategory === 'RED') {
    return {
      title: 'Heart-Safe Guided Program',
      subtitle: 'Supervised low-intensity workouts paired with breathwork and nutrition support.',
      tierLabel: 'High-Priority PT Fit',
      tierTone: 'pt',
      pitchTip: 'Emphasize safety and supervision — members willingly upgrade when a trainer watches their pace and recovery.',
      requiresMedicalClearance: true,
    };
  }

  if (underweight) {
    return {
      title: 'Lean Strength & Muscle Gain Plan',
      subtitle: 'Progressive resistance training backed by high-protein nutrition and recovery coaching.',
      tierLabel: redCount > 0 ? 'High-Priority PT Fit' : 'Guided Upgrade Fit',
      tierTone: redCount > 0 ? 'pt' : 'upgrade',
      pitchTip: 'Bundle strength coaching with the high-protein diet plan — most muscle-gain members struggle with food consistency alone.',
      requiresMedicalClearance: false,
    };
  }

  if (s.bmiCategory === 'RED' || s.briCategory === 'RED') {
    return {
      title: 'Total Fat-Loss & Core Reset',
      subtitle: 'Structured fat-loss training, waist-reduction coaching, and weekly diet accountability.',
      tierLabel: 'High-Priority PT Fit',
      tierTone: 'pt',
      pitchTip: 'Pitch results + accountability: pair Personal Training with a simple diet plan instead of selling open gym alone.',
      requiresMedicalClearance: false,
    };
  }

  if (yellowCount >= 2) {
    return {
      title: 'Balanced Weight & Cardio Plan',
      subtitle: 'Targeted cardio, core work, and nutrition habits to move into the green zone.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip: 'Offer a starter upgrade (yoga/core classes or monthly diet check-in) alongside regular membership.',
      requiresMedicalClearance: false,
    };
  }

  if (yellowCount === 1 || redCount === 1) {
    return {
      title: 'Focused Wellness Upgrade Plan',
      subtitle: 'Core fitness membership boosted with one targeted specialty program.',
      tierLabel: 'Guided Upgrade Fit',
      tierTone: 'upgrade',
      pitchTip: 'Keep it simple: recommend the core membership plus one focused add-on matching their highlighted goal.',
      requiresMedicalClearance: false,
    };
  }

  return {
    title: 'Peak Fitness & Performance Plan',
    subtitle: 'Full gym access paired with strength conditioning and mobility maintenance.',
    tierLabel: 'Core Membership Fit',
    tierTone: 'core',
    pitchTip: 'Great candidate for longer membership durations and performance-focused group classes or coaching packs.',
    requiresMedicalClearance: false,
  };
}

export function buildPlanWhatsAppText(
  memberName: string,
  bundle: RecommendedBundle,
  selected: { name: string; frequency: string; duration: string }[]
): string {
  const lines = selected.map((s) => `• ${s.name} (${s.frequency}, ${s.duration})`);
  return [
    `Hi ${memberName}! Based on your quick screening, we prepared your personalized *${bundle.title}*:`,
    '',
    ...lines,
    '',
    'Reply here to confirm your trial session or get membership & package pricing.',
  ].join('\n');
}
