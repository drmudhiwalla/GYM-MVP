import { DataTypes, Sequelize } from 'sequelize';
import { ROLES } from '../roles.ts';

export const RISK_CATEGORIES = ['GREEN', 'YELLOW', 'RED'] as const;
export const SCREENING_STATUSES = ['PARTIAL', 'REGISTERED', 'LINK_SENT', 'COMPLETED', 'ARCHIVED'] as const;
export const GYM_STAFF_ROLES = ['owner', 'manager', 'trainer', 'front_desk'] as const;
export const SUBSCRIPTION_TIERS = ['free', 'starter', 'pro', 'enterprise'] as const;
export const SUBSCRIPTION_STATUSES = ['trial', 'active', 'past_due', 'cancelled'] as const;
export const SERVICE_CATEGORIES = ['pt', 'nutrition', 'cardio', 'yoga_recovery', 'core', 'membership', 'other'] as const;
export const SERVICE_TIERS = ['Core', 'Upgrade', 'Premium'] as const;
export const BILLING_CYCLES = ['one_time', 'monthly', 'quarterly', 'yearly', 'per_session'] as const;
export const LEAD_STATUSES = ['enquiry', 'measured', 'plan_pitched', 'trial_booked', 'converted', 'inactive', 'lost'] as const;
export const LEAD_SOURCES = ['walk_in', 'qr_link', 'whatsapp', 'referral', 'campaign', 'other'] as const;
export const PROPOSAL_TONES = ['pt', 'upgrade', 'core'] as const;
export const PROPOSAL_STATUSES = ['draft', 'sent_whatsapp', 'interested', 'accepted', 'declined'] as const;
export const PROPOSAL_CHANNELS = ['whatsapp_link', 'whatsapp_api', 'in_person'] as const;
export const COMM_CHANNELS = ['whatsapp_api', 'whatsapp_link', 'call', 'sms', 'in_person'] as const;
export const COMM_MESSAGE_TYPES = [
  'assessment_link',
  'assessment_resend',
  'followup',
  'plan_proposal',
  'results_report',
  'other',
] as const;
export const COMM_DELIVERY_STATUSES = ['queued', 'sent', 'link_generated', 'delivered', 'failed'] as const;

export function defineModels(sequelize: Sequelize) {
  // ─── 1. Gyms (Multi-Tenant Partner Organization) ──────────────────────────
  const Gym = sequelize.define(
    'Gym',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      name: { type: DataTypes.STRING(160), allowNull: false },
      slug: { type: DataTypes.STRING(100), allowNull: false },
      contactName: { type: DataTypes.STRING(120), allowNull: true },
      email: { type: DataTypes.STRING(190), allowNull: true },
      phone: { type: DataTypes.STRING(32), allowNull: true },
      whatsappNumber: { type: DataTypes.STRING(32), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      address: { type: DataTypes.STRING(255), allowNull: true },
      logoUrl: { type: DataTypes.STRING(500), allowNull: true },
      // Profit Calculator & commercial defaults persisted per gym
      defaultMembershipFee: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 2000.0 },
      expectedJoinPct: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
      expectedServicePct: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 25 },
      subscriptionTier: {
        type: DataTypes.ENUM(...SUBSCRIPTION_TIERS),
        allowNull: false,
        defaultValue: 'starter',
      },
      subscriptionStatus: {
        type: DataTypes.ENUM(...SUBSCRIPTION_STATUSES),
        allowNull: false,
        defaultValue: 'active',
      },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      tableName: 'gyms',
      paranoid: true,
      indexes: [
        { name: 'gyms_slug_unique', unique: true, fields: ['slug'] },
        { name: 'gyms_active_idx', fields: ['is_active'] },
        { name: 'gyms_city_idx', fields: ['city'] },
      ],
    }
  );

  // ─── 2. Users (Platform Admin / Staff & Gym Owners / Trainers) ────────────
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: false },
      phone: { type: DataTypes.STRING(32), allowNull: true },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      role: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: 'staff' },
      gymRole: { type: DataTypes.ENUM(...GYM_STAFF_ROLES), allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'users',
      paranoid: true,
      indexes: [
        { name: 'users_email_unique', unique: true, fields: ['email'] },
        { name: 'users_gym_role_idx', fields: ['gym_id', 'role'] },
        { name: 'users_role_active_idx', fields: ['role', 'is_active'] },
      ],
    }
  );

  // ─── 3. Gym Services (Per-Gym Priced Service & Upsell Catalog) ────────────
  const GymService = sequelize.define(
    'GymService',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      code: { type: DataTypes.STRING(64), allowNull: true },
      name: { type: DataTypes.STRING(160), allowNull: false },
      category: {
        type: DataTypes.ENUM(...SERVICE_CATEGORIES),
        allowNull: false,
        defaultValue: 'other',
      },
      tier: {
        type: DataTypes.ENUM(...SERVICE_TIERS),
        allowNull: false,
        defaultValue: 'Upgrade',
      },
      description: { type: DataTypes.STRING(500), allowNull: true },
      priceInr: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0.0 },
      billingCycle: {
        type: DataTypes.ENUM(...BILLING_CYCLES),
        allowNull: false,
        defaultValue: 'monthly',
      },
      defaultFrequency: { type: DataTypes.STRING(80), allowNull: true },
      defaultDuration: { type: DataTypes.STRING(80), allowNull: true },
      isEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    {
      tableName: 'gym_services',
      indexes: [
        { name: 'gym_services_gym_name_unique', unique: true, fields: ['gym_id', 'name'] },
        { name: 'gym_services_gym_enabled_idx', fields: ['gym_id', 'is_enabled', 'sort_order'] },
      ],
    }
  );

  // ─── 4. Members (Master Walk-In Lead / Member Profile) ────────────────────
  const Member = sequelize.define(
    'Member',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      assignedTrainerId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      name: { type: DataTypes.STRING(160), allowNull: false },
      whatsappNumber: { type: DataTypes.STRING(32), allowNull: false },
      phoneNormalized: { type: DataTypes.STRING(20), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: true },
      age: { type: DataTypes.INTEGER, allowNull: false },
      dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
      gender: { type: DataTypes.STRING(32), allowNull: false },
      leadStatus: {
        type: DataTypes.ENUM(...LEAD_STATUSES),
        allowNull: false,
        defaultValue: 'enquiry',
      },
      leadSource: {
        type: DataTypes.ENUM(...LEAD_SOURCES),
        allowNull: false,
        defaultValue: 'walk_in',
      },
      consentGiven: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      consentAt: { type: DataTypes.DATE, allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      totalScreenings: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      latestScreeningCode: { type: DataTypes.STRING(64), allowNull: true },
      latestRiskCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      lastScreenedAt: { type: DataTypes.DATE, allowNull: true },
      lastContactedAt: { type: DataTypes.DATE, allowNull: true },
      convertedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'members',
      paranoid: true,
      indexes: [
        { name: 'members_gym_phone_idx', fields: ['gym_id', 'phone_normalized'] },
        { name: 'members_phone_idx', fields: ['phone_normalized'] },
        { name: 'members_gym_lead_status_idx', fields: ['gym_id', 'lead_status', 'created_at'] },
        { name: 'members_trainer_idx', fields: ['assigned_trainer_id'] },
      ],
    }
  );

  // ─── 5. Screenings (Baseline & Repeat Health/Fitness Assessments) ─────────
  const Screening = sequelize.define(
    'Screening',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      screeningId: { type: DataTypes.STRING(64), allowNull: false },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      memberId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'members', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      measuredByUserId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      screeningNumber: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },

      // Snapshot participant details at time of screening
      whatsappNumber: { type: DataTypes.STRING(32), allowNull: false },
      phoneNormalized: { type: DataTypes.STRING(20), allowNull: false, defaultValue: '' },
      name: { type: DataTypes.STRING(160), allowNull: false },
      age: { type: DataTypes.INTEGER, allowNull: false },
      gender: { type: DataTypes.STRING(32), allowNull: false },
      consentGiven: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      consentAt: { type: DataTypes.DATE, allowNull: true },

      // Blood pressure & resting pulse
      bpSystolic: { type: DataTypes.INTEGER, allowNull: true },
      bpDiastolic: { type: DataTypes.INTEGER, allowNull: true },
      bpCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      restingHeartRate: { type: DataTypes.INTEGER, allowNull: true },

      // Body composition (BMI, BRI & future BCA machine metrics)
      heightCm: { type: DataTypes.DOUBLE, allowNull: true },
      weightKg: { type: DataTypes.DOUBLE, allowNull: true },
      bmiValue: { type: DataTypes.DOUBLE, allowNull: true },
      bmiCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      waistCm: { type: DataTypes.DOUBLE, allowNull: true },
      hipCm: { type: DataTypes.DOUBLE, allowNull: true },
      briValue: { type: DataTypes.DOUBLE, allowNull: true },
      briCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      bodyFatPct: { type: DataTypes.DOUBLE, allowNull: true },
      muscleMassKg: { type: DataTypes.DOUBLE, allowNull: true },
      measuredAt: { type: DataTypes.DATE, allowNull: true },

      // Sleep assessment (B-PSQI adapted, 0-15)
      sleepScore: { type: DataTypes.INTEGER, allowNull: true },
      sleepCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      sleepAnswers: { type: DataTypes.JSON, allowNull: true },
      sleepCompletedAt: { type: DataTypes.DATE, allowNull: true },

      // Stress assessment (PSS-4, 0-16)
      stressScore: { type: DataTypes.INTEGER, allowNull: true },
      stressCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      stressAnswers: { type: DataTypes.JSON, allowNull: true },
      stressCompletedAt: { type: DataTypes.DATE, allowNull: true },

      // Final outcome & workflow lifecycle
      finalCategory: { type: DataTypes.ENUM(...RISK_CATEGORIES), allowNull: true },
      status: {
        type: DataTypes.ENUM(...SCREENING_STATUSES),
        allowNull: false,
        defaultValue: 'REGISTERED',
      },
      linkSentAt: { type: DataTypes.DATE, allowNull: true },
      completedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'screenings',
      paranoid: true,
      indexes: [
        { name: 'screenings_screening_id_unique', unique: true, fields: ['screening_id'] },
        { name: 'screenings_status_idx', fields: ['status'] },
        { name: 'screenings_created_at_idx', fields: ['created_at'] },
        { name: 'screenings_gym_status_created_idx', fields: ['gym_id', 'status', 'created_at'] },
        { name: 'screenings_member_created_idx', fields: ['member_id', 'created_at'] },
        { name: 'screenings_phone_norm_idx', fields: ['phone_normalized'] },
        { name: 'screenings_final_cat_idx', fields: ['final_category'] },
      ],
    }
  );

  // ─── 6. Plan Proposals (Custom Plans Pitched / Sent to Members) ───────────
  const PlanProposal = sequelize.define(
    'PlanProposal',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      memberId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'members', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      screeningRecordId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'screenings', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      createdByUserId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      bundleTitle: { type: DataTypes.STRING(160), allowNull: false },
      tierLabel: { type: DataTypes.STRING(80), allowNull: false },
      tierTone: {
        type: DataTypes.ENUM(...PROPOSAL_TONES),
        allowNull: false,
        defaultValue: 'upgrade',
      },
      selectedServices: { type: DataTypes.JSON, allowNull: false },
      quotedTotalInr: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
      status: {
        type: DataTypes.ENUM(...PROPOSAL_STATUSES),
        allowNull: false,
        defaultValue: 'sent_whatsapp',
      },
      sentVia: {
        type: DataTypes.ENUM(...PROPOSAL_CHANNELS),
        allowNull: false,
        defaultValue: 'whatsapp_link',
      },
      sentAt: { type: DataTypes.DATE, allowNull: true },
      respondedAt: { type: DataTypes.DATE, allowNull: true },
      notes: { type: DataTypes.STRING(500), allowNull: true },
    },
    {
      tableName: 'plan_proposals',
      indexes: [
        { name: 'plan_proposals_gym_status_idx', fields: ['gym_id', 'status', 'created_at'] },
        { name: 'plan_proposals_member_idx', fields: ['member_id', 'created_at'] },
        { name: 'plan_proposals_screening_idx', fields: ['screening_record_id'] },
      ],
    }
  );

  // ─── 7. Communication Logs (WhatsApp & Follow-Up Delivery History) ────────
  const CommunicationLog = sequelize.define(
    'CommunicationLog',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      memberId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'members', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      screeningRecordId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'screenings', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      sentByUserId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      channel: { type: DataTypes.ENUM(...COMM_CHANNELS), allowNull: false },
      messageType: { type: DataTypes.ENUM(...COMM_MESSAGE_TYPES), allowNull: false },
      recipientPhone: { type: DataTypes.STRING(32), allowNull: false },
      templateName: { type: DataTypes.STRING(80), allowNull: true },
      messagePreview: { type: DataTypes.STRING(500), allowNull: true },
      providerRequestId: { type: DataTypes.STRING(120), allowNull: true },
      deliveryStatus: {
        type: DataTypes.ENUM(...COMM_DELIVERY_STATUSES),
        allowNull: false,
        defaultValue: 'sent',
      },
      errorMessage: { type: DataTypes.STRING(500), allowNull: true },
    },
    {
      tableName: 'communication_logs',
      indexes: [
        { name: 'comm_logs_gym_created_idx', fields: ['gym_id', 'created_at'] },
        { name: 'comm_logs_member_created_idx', fields: ['member_id', 'created_at'] },
        { name: 'comm_logs_screening_type_idx', fields: ['screening_record_id', 'message_type'] },
      ],
    }
  );

  // ─── 8. Audit Logs (Immutable Security & Operational Trail) ───────────────
  const AuditLog = sequelize.define(
    'AuditLog',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      gymId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'gyms', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      actorUserId: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      actorRole: { type: DataTypes.STRING(32), allowNull: true },
      action: { type: DataTypes.STRING(80), allowNull: false },
      entityType: { type: DataTypes.STRING(64), allowNull: false },
      entityId: { type: DataTypes.STRING(64), allowNull: false },
      metadata: { type: DataTypes.JSON, allowNull: true },
    },
    {
      tableName: 'audit_logs',
      updatedAt: false,
      indexes: [
        { name: 'audit_logs_entity_idx', fields: ['entity_type', 'entity_id', 'created_at'] },
        { name: 'audit_logs_gym_created_idx', fields: ['gym_id', 'created_at'] },
        { name: 'audit_logs_actor_created_idx', fields: ['actor_user_id', 'created_at'] },
      ],
    }
  );

  // ─── Relational Associations ──────────────────────────────────────────────
  Gym.hasMany(User, { foreignKey: 'gymId', as: 'users' });
  User.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  Gym.hasMany(GymService, { foreignKey: 'gymId', as: 'services' });
  GymService.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  Gym.hasMany(Member, { foreignKey: 'gymId', as: 'members' });
  Member.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  User.hasMany(Member, { foreignKey: 'assignedTrainerId', as: 'assignedMembers' });
  Member.belongsTo(User, { foreignKey: 'assignedTrainerId', as: 'assignedTrainer' });

  Gym.hasMany(Screening, { foreignKey: 'gymId', as: 'screenings' });
  Screening.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  Member.hasMany(Screening, { foreignKey: 'memberId', as: 'screenings' });
  Screening.belongsTo(Member, { foreignKey: 'memberId', as: 'member' });

  User.hasMany(Screening, { foreignKey: 'measuredByUserId', as: 'measuredScreenings' });
  Screening.belongsTo(User, { foreignKey: 'measuredByUserId', as: 'measuredBy' });

  Gym.hasMany(PlanProposal, { foreignKey: 'gymId', as: 'proposals' });
  PlanProposal.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  Member.hasMany(PlanProposal, { foreignKey: 'memberId', as: 'proposals' });
  PlanProposal.belongsTo(Member, { foreignKey: 'memberId', as: 'member' });

  Screening.hasMany(PlanProposal, { foreignKey: 'screeningRecordId', as: 'proposals' });
  PlanProposal.belongsTo(Screening, { foreignKey: 'screeningRecordId', as: 'screening' });

  User.hasMany(PlanProposal, { foreignKey: 'createdByUserId', as: 'createdProposals' });
  PlanProposal.belongsTo(User, { foreignKey: 'createdByUserId', as: 'createdBy' });

  Gym.hasMany(CommunicationLog, { foreignKey: 'gymId', as: 'communications' });
  CommunicationLog.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  Member.hasMany(CommunicationLog, { foreignKey: 'memberId', as: 'communications' });
  CommunicationLog.belongsTo(Member, { foreignKey: 'memberId', as: 'member' });

  Screening.hasMany(CommunicationLog, { foreignKey: 'screeningRecordId', as: 'communications' });
  CommunicationLog.belongsTo(Screening, { foreignKey: 'screeningRecordId', as: 'screening' });

  User.hasMany(CommunicationLog, { foreignKey: 'sentByUserId', as: 'sentCommunications' });
  CommunicationLog.belongsTo(User, { foreignKey: 'sentByUserId', as: 'sentBy' });

  Gym.hasMany(AuditLog, { foreignKey: 'gymId', as: 'auditLogs' });
  AuditLog.belongsTo(Gym, { foreignKey: 'gymId', as: 'gym' });

  User.hasMany(AuditLog, { foreignKey: 'actorUserId', as: 'auditLogs' });
  AuditLog.belongsTo(User, { foreignKey: 'actorUserId', as: 'actor' });

  return {
    Gym,
    User,
    GymService,
    Member,
    Screening,
    PlanProposal,
    CommunicationLog,
    AuditLog,
  };
}

export type Models = ReturnType<typeof defineModels>;
