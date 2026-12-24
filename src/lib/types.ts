export type Category = 'GREEN' | 'YELLOW' | 'RED';

export interface ScreeningData {
  // Basic Info
  whatsappNumber: string;
  name: string;
  age: number;
  gender: string;
  consentGiven: boolean;

  // Blood Pressure
  bpSystolic: number;
  bpDiastolic: number;
  bpCategory: Category;

  // BMI & BRI
  heightCm: number;
  weightKg: number;
  bmiValue: number;
  bmiCategory: Category;
  waistCm: number;
  briValue: number;
  briCategory: Category;

  // Sleep (B-PSQI)
  sleepScore: number;
  sleepCategory: Category;

  // Stress (PSS-4)
  stressScore: number;
  stressCategory: Category;

  // Final
  finalCategory: Category;
  status: 'REGISTERED' | 'LINK_SENT' | 'COMPLETED';
}
