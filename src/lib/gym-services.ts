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

export interface DetailedService {
  name: string;
  icon: string;
  description: string;
  frequency: string;
  duration: string;
  includes: string[];
}

export interface ParameterPlan {
  parameter: 'BP' | 'BMI' | 'BRI';
  title: string;
  /** Very short service prefix shown under the measurement in the table row */
  short: string;
  icon: string;
  summary: string;
  services: DetailedService[];
  precautions: string[];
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
  const reading = s.bpSystolic && s.bpDiastolic ? `${s.bpSystolic}/${s.bpDiastolic} mmHg` : 'BP';

  if (s.bpCategory === 'RED') {
    return {
      parameter: 'BP', title: 'Blood Pressure', icon: '❤️', short: 'Heart-Safe Training',
      summary: `${reading} is in the high range. Training should be gentle and supervised.`,
      services: [
        {
          name: 'Heart-Safe Low-Intensity Training', icon: '🚶',
          description: 'Gentle, supervised sessions that keep the heart rate in a safe zone.',
          frequency: '3-4 days / week', duration: '30-40 min',
          includes: ['Brisk walking / light cycling (RPE 3-5 of 10)', 'Light resistance bands and machines, high reps', 'Mobility and stretching', 'BP check before and after every session'],
        },
        {
          name: 'Yoga & Pranayama', icon: '🧘',
          description: 'Breathing and relaxation practices that support blood pressure control.',
          frequency: '4-5 days / week', duration: '30 min',
          includes: ['Anulom-vilom, bhramari and deep belly breathing', 'Gentle asanas (no inversions)', 'Guided relaxation (shavasana)'],
        },
        {
          name: 'Low-Sodium Diet Guidance', icon: '🥗',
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
      summary: `${reading} is slightly elevated. Regular moderate activity usually brings it down.`,
      services: [
        {
          name: 'Moderate Cardio Conditioning', icon: '🏃',
          description: 'Steady-state cardio to improve heart health.',
          frequency: '4-5 days / week', duration: '30-45 min',
          includes: ['Treadmill, cycling or cross-trainer at 60-70% max heart rate', 'Gradual progression every 2 weeks', 'Cool-down with stretching'],
        },
        {
          name: 'Yoga & Stress Relief Classes', icon: '🧘',
          description: 'Relaxation and breathing to help keep blood pressure down.',
          frequency: '2-3 days / week', duration: '45 min',
          includes: ['Pranayama and meditation', 'Flexibility flow', 'Stress management tips'],
        },
        {
          name: 'Light Strength Training', icon: '🏋️',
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
    summary: `${reading} is normal. No restrictions on training.`,
    services: [
      {
        name: 'General Fitness Membership', icon: '🏋️',
        description: 'Full access to the gym floor, cardio and strength equipment.',
        frequency: '3-5 days / week', duration: '45-60 min',
        includes: ['Open gym access', 'Group classes (Zumba, HIIT, spin)', 'Orientation session with a trainer'],
      },
      {
        name: 'Heart-Health Maintenance', icon: '❤️',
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
  const reading = v ? `BMI ${v}` : 'BMI';
  const underweight = v !== null && v < 18.5;

  if (underweight) {
    return {
      parameter: 'BMI', title: 'Body Mass Index', icon: '⚖️', short: 'Muscle Gain',
      summary: `${reading} is below the healthy range. The goal is to build lean mass.`,
      services: [
        {
          name: 'Strength & Muscle Gain Program', icon: '💪',
          description: 'Progressive resistance training to add healthy muscle weight.',
          frequency: '4 days / week', duration: '60 min',
          includes: ['Push / pull / legs split', 'Compound lifts: squat, deadlift, bench, row', 'Progressive overload tracked every week'],
        },
        {
          name: 'High-Protein Nutrition Plan', icon: '🍗',
          description: 'A calorie-surplus diet built around protein.',
          frequency: 'Fortnightly review', duration: '20 min',
          includes: ['Surplus of 300-500 kcal / day', '1.6-2 g protein per kg body weight', 'Meal timing around workouts'],
        },
        {
          name: 'Recovery & Sleep Coaching', icon: '😴',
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
      summary: `${reading} is in the overweight/obese range. Fat loss is the priority.`,
      services: [
        {
          name: 'Fat Loss Program', icon: '🔥',
          description: 'Structured cardio and strength plan for steady fat loss.',
          frequency: '5 days / week', duration: '60 min',
          includes: ['3 strength days + 2 cardio days', 'Low-impact start, then HIIT intervals', 'Weekly weight and waist tracking'],
        },
        {
          name: 'Calorie-Controlled Diet Plan', icon: '🥗',
          description: 'A realistic deficit diet that suits the member\'s lifestyle.',
          frequency: 'Weekly check-in', duration: '15-20 min',
          includes: ['300-500 kcal daily deficit', 'High-protein, high-fibre meals', 'Portion control and food swaps'],
        },
        {
          name: 'Personal Training', icon: '🧑‍🏫',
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
      summary: `${reading} is slightly above the ideal range. A balanced plan will keep it from rising.`,
      services: [
        {
          name: 'Weight Management Plan', icon: '⚖️',
          description: 'Balanced training and eating guidance to move back into the healthy range.',
          frequency: '4 days / week', duration: '45-60 min',
          includes: ['2 strength + 2 cardio days', 'Daily step target (8-10k)', 'Monthly progress review'],
        },
        {
          name: 'Nutrition Consultation', icon: '🥗',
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
    summary: `${reading} is in the healthy range.`,
    services: [
      {
        name: 'Fitness Maintenance Program', icon: '🏆',
        description: 'Keep weight and strength steady while improving performance.',
        frequency: '3-4 days / week', duration: '45-60 min',
        includes: ['Balanced strength and cardio split', 'Quarterly progress tests', 'Optional group classes'],
      },
      {
        name: 'Strength & Conditioning', icon: '💪',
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
  const reading = s.briValue ? `BRI ${s.briValue}` : 'BRI';

  if (s.briCategory === 'RED') {
    return {
      parameter: 'BRI', title: 'Body Roundness (Abdominal Fat)', icon: '🎯', short: 'Fat Loss + Core',
      summary: `${reading} shows a high level of central body fat, which is linked to cardiometabolic risk.`,
      services: [
        {
          name: 'Central Fat Reduction Program', icon: '🔥',
          description: 'Whole-body training plus diet to reduce waist circumference.',
          frequency: '5 days / week', duration: '60 min',
          includes: ['Strength training for large muscle groups', 'Zone-2 cardio and interval blocks', 'Waist measured every 2 weeks'],
        },
        {
          name: 'Core & Functional Training', icon: '🎯',
          description: 'Strengthen the core and improve posture and movement.',
          frequency: '3 days / week', duration: '25 min',
          includes: ['Planks, dead-bugs, bird-dogs, farmer carries', 'Pelvic stability work', 'Progressions every 3 weeks'],
        },
        {
          name: 'Metabolic Health Check-ins', icon: '📋',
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
      summary: `${reading} is moderate. Core strength and a small waist reduction will bring it to the healthy range.`,
      services: [
        {
          name: 'Core & Functional Training', icon: '🎯',
          description: 'Strengthen the core and improve movement quality.',
          frequency: '3 days / week', duration: '25-30 min',
          includes: ['Plank variations, leg raises, rotations', 'Kettlebell and TRX basics'],
        },
        {
          name: 'Cardio Conditioning', icon: '🏃',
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
    summary: `${reading} is healthy.`,
    services: [
      {
        name: 'General Conditioning', icon: '🤸',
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
