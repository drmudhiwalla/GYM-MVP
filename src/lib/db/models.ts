import { DataTypes, Sequelize } from 'sequelize';
import { ROLES } from '../roles';

export function defineModels(sequelize: Sequelize) {
  // ─── Users (admin / staff / gym) ──────────────────────────────────────────
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: false },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      role: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: 'staff' },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'users',
      indexes: [{ name: 'users_email_unique', unique: true, fields: ['email'] }],
    }
  );

  // ─── Screenings ───────────────────────────────────────────────────────────
  const Screening = sequelize.define(
    'Screening',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      screeningId: { type: DataTypes.STRING(64), allowNull: false },
      whatsappNumber: { type: DataTypes.STRING(32), allowNull: false },
      name: { type: DataTypes.STRING(160), allowNull: false },
      age: { type: DataTypes.INTEGER, allowNull: false },
      gender: { type: DataTypes.STRING(32), allowNull: false },
      workingStatus: { type: DataTypes.STRING(64), allowNull: false, defaultValue: '' },

      // Consent
      consent1: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      consent2: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      consent3: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

      // Blood pressure
      bpSystolic: { type: DataTypes.INTEGER, allowNull: true },
      bpDiastolic: { type: DataTypes.INTEGER, allowNull: true },
      bpCategory: { type: DataTypes.STRING(16), allowNull: true },

      // BMI
      heightCm: { type: DataTypes.DOUBLE, allowNull: true },
      weightKg: { type: DataTypes.DOUBLE, allowNull: true },
      bmiValue: { type: DataTypes.DOUBLE, allowNull: true },
      bmiCategory: { type: DataTypes.STRING(16), allowNull: true },

      // BRI (waist circumference)
      waistCm: { type: DataTypes.DOUBLE, allowNull: true },
      briValue: { type: DataTypes.DOUBLE, allowNull: true },
      briCategory: { type: DataTypes.STRING(16), allowNull: true },

      // Sleep (B-PSQI)
      sleepScore: { type: DataTypes.INTEGER, allowNull: true },
      sleepCategory: { type: DataTypes.STRING(16), allowNull: true },

      // Stress (PSS-4)
      stressScore: { type: DataTypes.INTEGER, allowNull: true },
      stressCategory: { type: DataTypes.STRING(16), allowNull: true },

      // Family & medical history
      familyHistory: { type: DataTypes.BOOLEAN, allowNull: true },
      medicalHistory: { type: DataTypes.BOOLEAN, allowNull: true },

      // Smoking
      smokingCurrent: { type: DataTypes.BOOLEAN, allowNull: true },
      smokingPast: { type: DataTypes.BOOLEAN, allowNull: true },
      smokingCategory: { type: DataTypes.STRING(16), allowNull: true },

      // Final classification
      finalCategory: { type: DataTypes.STRING(16), allowNull: true },
      status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'PARTIAL' },
    },
    {
      tableName: 'screenings',
      indexes: [
        { name: 'screenings_screening_id_unique', unique: true, fields: ['screening_id'] },
        { name: 'screenings_status_idx', fields: ['status'] },
        { name: 'screenings_created_at_idx', fields: ['created_at'] },
      ],
    }
  );

  return { User, Screening };
}

export type Models = ReturnType<typeof defineModels>;
