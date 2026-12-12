// Complete PICU Logbook Schema — faithfully mapped from the Notion PICU Logbook template
// Covers all 13 Notion databases across Procedures (7), Cases & Transports (2), and Learning & Portfolio (4)

export const GROUPS = [
  {
    id: 'procedures',
    label: 'Procedures',
    shortLabel: 'Procedures',
    description: 'Airway, Vascular Access, Arterial Lines, POCUS, Chest Drains, LP & Other'
  },
  {
    id: 'clinical',
    label: 'Cases & Transports',
    shortLabel: 'Cases',
    description: 'Daily case reviews, ward/ED consults, and inter-hospital retrievals'
  },
  {
    id: 'learning',
    label: 'Learning & Portfolio',
    shortLabel: 'Learning',
    description: 'Academics, teaching, clinical reflections, research/QI, and communication'
  }
];

const AGE_UNITS = ['Days', 'Months', 'Years'];
const SHIFTS = ['Day', 'Night'];

// Common patient demographics block shared by all clinical & procedure forms
function clinicalPatientFields(titleLabel = 'Diagnosis', titlePlaceholder = 'e.g. Severe bronchiolitis, Septic shock') {
  return [
    { key: 'title', label: titleLabel, type: 'text', required: true, placeholder: titlePlaceholder, fullWidth: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'shift', label: 'Shift', type: 'select', options: SHIFTS, chips: true },
    { key: 'ageGroup', label: 'Age', type: 'age_compound', units: AGE_UNITS },
    { key: 'weight', label: 'Weight (kg)', type: 'number', step: '0.1', min: '0', placeholder: 'e.g. 8.5' }
  ];
}

export const CATEGORIES = [
  // ===================== PROCEDURES (7) =====================
  {
    id: 'airway',
    group: 'procedures',
    name: 'Airway',
    shortName: 'Airway',
    color: '#d97706',
    softBg: 'rgba(217, 119, 6, 0.12)',
    icon: 'wind',
    notionTitle: 'Airway',
    summaryFields: ['laryngoscopy', 'ettSize', 'airwayGrade', 'attempts', 'supervision'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. RSV Bronchiolitis, Status epilepticus'),
      {
        key: 'location',
        label: 'Location',
        type: 'select',
        options: ['PICU', 'ED/Resus', 'Ward', 'DGH'],
        chips: true
      },
      {
        key: 'organSupport',
        label: 'Organ Support',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Renal', 'Neurology', 'Endocrine', 'Surgical', 'Hematology', 'Liver'],
        fullWidth: true
      },
      {
        key: 'laryngoscopy',
        label: 'Laryngoscopy',
        type: 'select',
        options: ['Direct', 'Video'],
        chips: true
      },
      {
        key: 'laryngoscopeBlade',
        label: 'Laryngoscope Blade',
        type: 'select',
        options: ['Miller 0', 'Miller 1', 'MAC 0', 'MAC 1', 'MAC 2', 'MAC 3', 'MAC 4', 'Low pro S1', 'Low pro S2', 'D Blade'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'airwayGrade',
        label: 'Airway Grade (Cormack-Lehane)',
        type: 'select',
        options: ['1', '2a', '2b', '3', '4'],
        chips: true
      },
      {
        key: 'ettSize',
        label: 'ETT Size',
        type: 'select',
        options: ['3.0', '3.5', '4.0', '4.5', '5', '5.5', '6', '6.5', '7', '7.5'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'ettType',
        label: 'ETT Type',
        type: 'select',
        options: ['Cuffed', 'Uncuffed'],
        chips: true
      },
      {
        key: 'siteOfEtt',
        label: 'Site of ETT',
        type: 'select',
        options: ['Oral', 'Nasal', 'Oral to nasal'],
        chips: true
      },
      {
        key: 'ettFixationLength',
        label: 'Length of ETT Fixation (cm)',
        type: 'number',
        step: '0.5',
        min: '0',
        placeholder: 'e.g. 11.5'
      },
      {
        key: 'attempts',
        label: 'Attempts',
        type: 'number',
        step: '1',
        min: '1',
        placeholder: '1'
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant supervision', 'Supervised'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'complications',
        label: 'Complications',
        type: 'multi_select',
        options: ['None', 'Hypoxia', 'Hypotension', 'Arrhythmia', 'Injury', 'Arrest'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'Key learning points, airway challenges, or ergonomics...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'vascular_access',
    group: 'procedures',
    name: 'Vascular Access',
    shortName: 'CVC / Vascath',
    color: '#dc2626',
    softBg: 'rgba(220, 38, 38, 0.12)',
    icon: 'droplet',
    notionTitle: 'CVC/Vascath',
    summaryFields: ['vein', 'side', 'size', 'attempts', 'supervision'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. Septic shock, AKI requiring CRRT'),
      {
        key: 'vein',
        label: 'Vein',
        type: 'select',
        options: ['Internal Jugular', 'Femoral', 'Subclavian'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'side',
        label: 'Side',
        type: 'select',
        options: ['Right', 'Left'],
        chips: true
      },
      {
        key: 'attempts',
        label: 'Attempts',
        type: 'select',
        options: ['1', '2', '3', 'Too many'],
        chips: true
      },
      {
        key: 'size',
        label: 'Size',
        type: 'select',
        options: ['4.0Fr', '4.5Fr', '5.0Fr', '5.5Fr', '6.0Fr', '7.0Fr', '8.0Fr'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'length',
        label: 'Length',
        type: 'select',
        options: ['6cm', '8cm', '10cm', '13cm', '16cm', '20cm'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant', 'Direct', 'Taken over'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Organ System Involvement',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Neurology', 'Renal', 'Liver', 'Hematology'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'Ultrasound view, guidewire handling, positioning notes...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'arterial_line',
    group: 'procedures',
    name: 'Arterial Line',
    shortName: 'Art Line',
    color: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.12)',
    icon: 'activity',
    notionTitle: 'Arterial Lines',
    summaryFields: ['artery', 'side', 'type', 'adjunctsUsed', 'attempts'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. Post-op cardiac, Vasopressor shock'),
      {
        key: 'artery',
        label: 'Artery',
        type: 'select',
        options: ['Radial', 'Femoral', 'Dorsalis Pedis', 'Post tibial', 'Axillary'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'side',
        label: 'Side',
        type: 'select',
        options: ['Right', 'Left'],
        chips: true
      },
      {
        key: 'type',
        label: 'Type',
        type: 'select',
        options: ['Cannula', 'Leaderflex'],
        chips: true
      },
      {
        key: 'adjunctsUsed',
        label: 'Adjuncts Used',
        type: 'select',
        options: ['None', 'Cold light', 'Ultrasound'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'indication',
        label: 'Indication',
        type: 'multi_select',
        options: ['Bloods', 'Inotropes', 'Shock'],
        fullWidth: true
      },
      {
        key: 'attempts',
        label: 'Attempts',
        type: 'select',
        options: ['1', '2', '3', 'Too many'],
        chips: true
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant', 'Direct', 'Taken over'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'Technique, wrist positioning, waveform check...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'ultrasound',
    group: 'procedures',
    name: 'Ultrasound',
    shortName: 'POCUS',
    color: '#92400e',
    softBg: 'rgba(146, 64, 14, 0.12)',
    icon: 'scan',
    notionTitle: 'Ultrasound',
    summaryFields: ['organSystems', 'indication', 'experience'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. Shock assessment, Pleural effusion'),
      {
        key: 'organSystems',
        label: 'Organ Systems',
        type: 'multi_select',
        options: ['Lungs', 'Heart', 'Abdomen', 'Vascular', 'Neuro'],
        fullWidth: true
      },
      {
        key: 'indication',
        label: 'Indication',
        type: 'multi_select',
        options: ['Diagnosis', 'Fluid status', 'Function', 'FAST', 'Vascular access', 'Procedure'],
        fullWidth: true
      },
      {
        key: 'experience',
        label: 'Experience Level',
        type: 'select',
        options: ['Novice', 'Intermediate', 'Competent'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'findings',
        label: 'Describe Findings',
        type: 'textarea',
        placeholder: 'Document views obtained, B-lines, IVC collapsibility, contractility, free fluid...',
        fullWidth: true
      },
      {
        key: 'attachments',
        label: 'Files & Media (Anonymized stills/notes)',
        type: 'attachments',
        fullWidth: true
      }
    ]
  },
  {
    id: 'chest_drain',
    group: 'procedures',
    name: 'Chest Drain',
    shortName: 'Chest Drain',
    color: '#059669',
    softBg: 'rgba(5, 150, 105, 0.12)',
    icon: 'lungs',
    notionTitle: 'Chest drain',
    summaryFields: ['indication', 'type', 'side', 'size', 'supervision'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. Empyema, Tension pneumothorax'),
      {
        key: 'indication',
        label: 'Indication',
        type: 'select',
        options: ['Pneumothorax', 'Effusion', 'Trauma'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'type',
        label: 'Technique / Type',
        type: 'select',
        options: ['Seldinger', 'Direct'],
        chips: true
      },
      {
        key: 'side',
        label: 'Side',
        type: 'select',
        options: ['Right', 'Left'],
        chips: true
      },
      {
        key: 'size',
        label: 'Size',
        type: 'select',
        options: ['Needle aspiration', '12Fr', '14Fr', '16Fr'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'adjunctsUsed',
        label: 'Adjuncts Used',
        type: 'select',
        options: ['None', 'USG marked', 'Ultrasound guided'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant', 'Direct'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Organ Systems Involved',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Surgical', 'Infections', 'Oncology', 'Neurology', 'Renal', 'Hematology'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'Triangle of safety, confirmation CXR, output/swing...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'lumbar_puncture',
    group: 'procedures',
    name: 'Lumbar Puncture',
    shortName: 'LP',
    color: '#475569',
    softBg: 'rgba(71, 85, 105, 0.14)',
    icon: 'syringe',
    notionTitle: 'LP',
    summaryFields: ['attempts', 'supervision', 'organSystems'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. Suspected meningitis, Raised ICP'),
      {
        key: 'attempts',
        label: 'Attempts',
        type: 'select',
        options: ['1', '2', '3', 'Too many'],
        chips: true
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant', 'Direct'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Organ System',
        type: 'multi_select',
        options: ['Neuro', 'Infections', 'Respiratory', 'Cardiovascular'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'Positioning, opening pressure, CSF clarity...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'other_procedures',
    group: 'procedures',
    name: 'Other Procedures',
    shortName: 'Other Proc',
    color: '#ea580c',
    softBg: 'rgba(234, 88, 12, 0.12)',
    icon: 'stethoscope',
    notionTitle: 'Other Procedures',
    summaryFields: ['supervision', 'organSystems'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. IO access, Cardioversion, Pericardiocentesis'),
      {
        key: 'procedureDetails',
        label: 'Procedure Details',
        type: 'textarea',
        placeholder: 'Describe exact procedure performed, equipment, site, and outcome...',
        fullWidth: true
      },
      {
        key: 'supervision',
        label: 'Supervision',
        type: 'select',
        options: ['Independent', 'Distant', 'Direct'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Organ System',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Neurology', 'Renal', 'Surgical', 'Hematology', 'Infections', 'GI'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Reflection',
        type: 'textarea',
        placeholder: 'What did you learn or want to remember next time?',
        fullWidth: true
      }
    ]
  },

  // ===================== CLINICAL CASES & TRANSPORTS (2) =====================
  {
    id: 'case_reviews',
    group: 'clinical',
    name: 'Case Reviews',
    shortName: 'Case Review',
    color: '#f97316',
    softBg: 'rgba(249, 115, 22, 0.12)',
    icon: 'clipboard',
    notionTitle: 'Case Reviews',
    summaryFields: ['encounterType', 'organSystems', 'shift'],
    fields: [
      ...clinicalPatientFields('Diagnosis', 'e.g. DKA with cerebral oedema, Kawasaki shock'),
      {
        key: 'encounterType',
        label: 'Encounter Type',
        type: 'multi_select',
        options: ['Day Review', 'Ward review', 'ED', 'Resus', 'Advice call', 'Problem solve', 'Event review', 'Communication', 'Procedure'],
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Organ Systems Involved',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Renal', 'Neurology', 'Endocrine', 'Hematology', 'Oncology', 'Infections', 'Rheumatology'],
        fullWidth: true
      },
      {
        key: 'reflection',
        label: 'Clinical Summary & Reflection',
        type: 'textarea',
        placeholder: 'Key physiology, management decisions, escalation triggers, and clinical pearls...',
        fullWidth: true
      }
    ]
  },
  {
    id: 'transports',
    group: 'clinical',
    name: 'Transports',
    shortName: 'Transport',
    color: '#16a34a',
    softBg: 'rgba(22, 163, 74, 0.12)',
    icon: 'ambulance',
    notionTitle: 'Transports',
    summaryFields: ['transportType', 'transportMethod', 'pccLevel', 'outcome', 'supervision'],
    fields: [
      { key: 'date', label: 'Date', type: 'date', required: true },
      { key: 'time', label: 'Time', type: 'time' },
      { key: 'shift', label: 'Shift', type: 'select', options: SHIFTS, chips: true },
      {
        key: 'pccReferralNumber',
        label: 'PCC Referral Number',
        type: 'text',
        placeholder: 'e.g. PCC-2026-0412 (non-PHI log ID)'
      },
      {
        key: 'referralType',
        label: 'Type of Referral',
        type: 'select',
        options: ['Retrieval / Transfer', 'Advice Only', 'Repatriation', 'Bed Request', 'ECMO Referral', 'Neonatal / Cardiac'],
        chips: true,
        fullWidth: true
      },
      { key: 'ageGroup', label: 'Age', type: 'age_compound', units: AGE_UNITS },
      { key: 'weight', label: 'Weight (kg)', type: 'number', step: '0.1', min: '0', placeholder: 'e.g. 14.5' },
      {
        key: 'transportType',
        label: 'Type of Transfer',
        type: 'select',
        options: ['DGH - PICU', 'PICU - PICU', 'PICU - DGH (Repatriation)', 'DGH - DGH', 'Inter-Hospital', 'Time Critical', 'Elective'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'transportMethod',
        label: 'Transport Method',
        type: 'select',
        options: ['Road Ambulance', 'Helicopter (Air)', 'Fixed Wing (Air)', 'Local Team Transfer', 'Internal / Walking'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'destination',
        label: 'Destination',
        type: 'text',
        placeholder: 'e.g. Regional PICU / Cardiac ICU / Local DGH',
        fullWidth: true
      },
      {
        key: 'organSystems',
        label: 'Diagnosis Category / Organ Systems',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Neurology', 'Renal', 'Infection', 'Trauma', 'Surgical', 'Metabolic / Endocrine', 'Hematology', 'Oncology', 'ECMO'],
        fullWidth: true
      },
      { key: 'title', label: 'Diagnosis', type: 'text', required: true, placeholder: 'e.g. Refractory status asthmaticus, Duct-dependent CHD', fullWidth: true },
      {
        key: 'pccLevel',
        label: 'PCC Level',
        type: 'select',
        options: ['Level 1 (Basic)', 'Level 2 (HDU)', 'Level 3 (ICU)', 'Level 3+ (ECMO / Specialist)'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'managementAdvice',
        label: 'Management Advice Given / Decisions',
        type: 'textarea',
        placeholder: 'Stabilisation advice, intubation/ventilation targets, fluid & vasoactive decisions...',
        fullWidth: true
      },
      {
        key: 'respiratorySupport',
        label: 'Respiratory Support',
        type: 'multi_select',
        options: ['Self-ventilating', 'Low-flow O2', 'High-flow (HFNC)', 'CPAP / BiPAP (NIV)', 'Intubated / Conventional', 'Tracheostomy Vent', 'HFOV', 'iNO'],
        fullWidth: true
      },
      {
        key: 'cardiovascularSupport',
        label: 'Cardiovascular Support',
        type: 'multi_select',
        options: ['None', 'Fluid Boluses', 'Peripheral Inotropes', 'Central Inotropes / Vasopressors', 'Prostaglandin (PGE1)', 'Antiarrhythmics', 'ECMO'],
        fullWidth: true
      },
      {
        key: 'proceduresByTransportTeam',
        label: 'Procedures (Transport Team)',
        type: 'multi_select',
        options: ['Intubation', 'Central line', 'Insertion arterial line', 'Inotropes', 'Chest drain', 'IO access', 'Peripheral IV', 'Cardioversion', 'None'],
        fullWidth: true
      },
      {
        key: 'proceduresByLocal',
        label: 'Procedures (Local Team)',
        type: 'multi_select',
        options: ['Intubation', 'Central line', 'Insertion arterial line', 'Inotropes', 'Chest drain', 'IO access', 'None'],
        fullWidth: true
      },
      {
        key: 'procedureRole',
        label: 'Procedure Role (Assisted / Performed / Supervised)',
        type: 'select',
        options: ['Performed', 'Assisted', 'Supervised', 'Observed', 'N/A'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'sedationInfusion',
        label: 'Sedation Infusion',
        type: 'multi_select',
        options: ['None', 'Morphine', 'Fentanyl', 'Midazolam', 'Ketamine', 'Propofol', 'Dexmedetomidine', 'Muscle Relaxant'],
        fullWidth: true
      },
      {
        key: 'cpr',
        label: 'CPR',
        type: 'select',
        options: ['No', 'Yes - Pre-arrival', 'Yes - Stabilisation', 'Yes - En Route'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'safeguardingDocumented',
        label: 'Safeguarding Concerns Documented',
        type: 'select',
        options: ['No', 'Yes - Documented', 'N/A'],
        chips: true
      },
      {
        key: 'supervision',
        label: 'Level of Supervision',
        type: 'select',
        options: ['Direct', 'Distant', 'Independent', 'Consultant Present', 'Supervising Trainee'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'bloodProducts',
        label: 'Blood Products',
        type: 'multi_select',
        options: ['None', 'PRBC', 'FFP', 'Platelets', 'Cryoprecipitate', 'Major Haemorrhage Protocol'],
        fullWidth: true
      },
      {
        key: 'outcome',
        label: 'Outcome (Alive or Died)',
        type: 'select',
        options: ['Alive', 'Died', 'Ongoing / Unknown'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'incidents',
        label: 'Problems Encountered / Incidents',
        type: 'textarea',
        placeholder: 'Equipment issues, clinical deterioration en route, handover delays (or None)...',
        fullWidth: true
      },
      {
        key: 'sleLink',
        label: 'Link to Supervised Learning Events (SLE)',
        type: 'text',
        placeholder: 'ePortfolio URL or SLE reference (e.g. CBD #12 / DOPS)',
        fullWidth: true
      },
      {
        key: 'assessmentType',
        label: 'Assessment / Passport Type',
        type: 'multi_select',
        options: [
          'Assessment completed in ePortfolio',
          'Assessment completed in PCCS Transport Passport',
          'CBD',
          'Mini-CEX',
          'DOPS',
          'ACES'
        ],
        fullWidth: true
      },
      {
        key: 'nurse',
        label: 'Transport Nurse',
        type: 'text',
        placeholder: 'Nurse initials / name'
      },
      {
        key: 'driver',
        label: 'Ambulance Driver / Crew',
        type: 'text',
        placeholder: 'Driver / crew name'
      },
      {
        key: 'notes',
        label: 'Additional Notes & Reflection',
        type: 'textarea',
        placeholder: 'Stabilisation summary, ventilation settings, handover learning...',
        fullWidth: true
      }
    ]
  },

  // ===================== LEARNING & PORTFOLIO (4) =====================
  {
    id: 'academics',
    group: 'learning',
    name: 'Academics',
    shortName: 'Academics',
    color: '#db2777',
    softBg: 'rgba(219, 39, 119, 0.12)',
    icon: 'graduation',
    notionTitle: 'Academics',
    summaryFields: ['teachingOrLearning', 'typeOfTeaching', 'timeSpentMinutes', 'tagChapter'],
    fields: [
      { key: 'title', label: 'Title / Topic', type: 'text', required: true, placeholder: 'e.g. HFOV in pediatric ARDS, Journal club on FIRST-ABC', fullWidth: true },
      { key: 'date', label: 'Date', type: 'date', required: true },
      { key: 'time', label: 'Time', type: 'time' },
      {
        key: 'teachingOrLearning',
        label: 'Teaching / Learning',
        type: 'select',
        options: ['Learning', 'Teaching'],
        chips: true
      },
      {
        key: 'mode',
        label: 'Physical / Online',
        type: 'select',
        options: ['Face to Face', 'Online'],
        chips: true
      },
      {
        key: 'typeOfTeaching',
        label: 'Type of Teaching',
        type: 'select',
        options: ['Case presentation', 'Journal Club', 'Short topic', 'Workshop', 'Webinar', 'Conference', 'Online module'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'timeSpentMinutes',
        label: 'Time Spent (minutes)',
        type: 'number',
        step: '5',
        min: '0',
        placeholder: 'e.g. 60'
      },
      {
        key: 'organiser',
        label: 'Organiser',
        type: 'text',
        placeholder: 'e.g. PCCS, PICU Dept'
      },
      {
        key: 'venue',
        label: 'Venue',
        type: 'text',
        placeholder: 'e.g. PICU Seminar Room / Zoom'
      },
      {
        key: 'audience',
        label: 'Audience',
        type: 'multi_select',
        options: ['Self', 'Doctors', 'Nurses'],
        fullWidth: true
      },
      {
        key: 'tagChapter',
        label: 'Tag Chapter / Curriculum',
        type: 'multi_select',
        options: ['Respiratory', 'Cardiovascular', 'Neurology', 'Renal', 'Infections', 'GI', 'Surgical'],
        fullWidth: true
      },
      {
        key: 'takeHomeMsg',
        label: 'Take Home Message',
        type: 'textarea',
        placeholder: 'Key evidence, practice changes, or memorable pearls...',
        fullWidth: true
      },
      {
        key: 'website',
        label: 'Website / Reference URL',
        type: 'url',
        placeholder: 'https://...',
        fullWidth: true
      },
      {
        key: 'attachments',
        label: 'Files & Media (Certificates / Slides)',
        type: 'attachments',
        fullWidth: true
      }
    ]
  },
  {
    id: 'reflections',
    group: 'learning',
    name: 'Reflections',
    shortName: 'Reflection',
    color: '#d97706',
    softBg: 'rgba(217, 119, 6, 0.12)',
    icon: 'sparkles',
    notionTitle: 'Reflections',
    summaryFields: ['tags'],
    fields: [
      { key: 'title', label: 'About', type: 'text', required: true, placeholder: 'e.g. Managing parental distress during resus', fullWidth: true },
      { key: 'date', label: 'Date', type: 'date', required: true },
      {
        key: 'tags',
        label: 'Tags',
        type: 'multi_select',
        options: ['Notes', 'Skill', 'Communication'],
        fullWidth: true
      },
      {
        key: 'reflectiveNote',
        label: 'Reflective Note',
        type: 'textarea',
        placeholder: 'What happened? What went well? What will I change in future practice?',
        fullWidth: true
      },
      {
        key: 'url',
        label: 'Reference URL',
        type: 'url',
        placeholder: 'https://...',
        fullWidth: true
      },
      {
        key: 'attachments',
        label: 'Files & Media',
        type: 'attachments',
        fullWidth: true
      }
    ]
  },
  {
    id: 'research',
    group: 'learning',
    name: 'Research / QI',
    shortName: 'Research',
    color: '#9333ea',
    softBg: 'rgba(147, 51, 234, 0.12)',
    icon: 'flask',
    notionTitle: 'Research',
    summaryFields: ['typeOfResearch', 'activity', 'timeSpentMinutes'],
    fields: [
      { key: 'title', label: 'Name of Project', type: 'text', required: true, placeholder: 'e.g. PICU extubation readiness QI, Oxy-PICU trial', fullWidth: true },
      { key: 'date', label: 'Date', type: 'date', required: true },
      {
        key: 'typeOfResearch',
        label: 'Type of Research',
        type: 'select',
        options: ['QI', 'Audit', 'National'],
        chips: true
      },
      {
        key: 'timeSpentMinutes',
        label: 'Time Spent (minutes)',
        type: 'number',
        step: '5',
        min: '0',
        placeholder: 'e.g. 45'
      },
      {
        key: 'activity',
        label: 'Activity',
        type: 'multi_select',
        options: ['Consent', 'Randomisation', 'Intervention'],
        fullWidth: true
      },
      {
        key: 'attachments',
        label: 'Files & Media',
        type: 'attachments',
        fullWidth: true
      }
    ]
  },
  {
    id: 'communication',
    group: 'learning',
    name: 'Communication',
    shortName: 'Comms',
    color: '#e11d48',
    softBg: 'rgba(225, 29, 72, 0.12)',
    icon: 'message',
    notionTitle: 'Communication',
    summaryFields: ['persons'],
    fields: [
      { key: 'title', label: 'Setting / Topic', type: 'text', required: true, placeholder: 'e.g. End-of-life discussion, Explaining ECMO cannulation', fullWidth: true },
      { key: 'date', label: 'Date', type: 'date', required: true },
      {
        key: 'persons',
        label: 'Persons Involved',
        type: 'select',
        options: ['Parents', 'Patient', 'Colleague', 'Trainee', 'Consult'],
        chips: true,
        fullWidth: true
      },
      {
        key: 'whatWentWell',
        label: 'What went well?',
        type: 'textarea',
        placeholder: 'Empathy, clear chunking of information, quiet room, nursing presence...',
        fullWidth: true
      },
      {
        key: 'whatCouldBeImproved',
        label: 'What could be improved?',
        type: 'textarea',
        placeholder: 'Pacing, checking understanding, avoiding jargon...',
        fullWidth: true
      },
      {
        key: 'myReflection',
        label: 'My Reflection',
        type: 'textarea',
        placeholder: 'Personal takeaway and follow-up plan...',
        fullWidth: true
      }
    ]
  }
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id) {
  return CATEGORY_MAP[id] || CATEGORIES[0];
}

// Clean minimal clinical SVG icon set
export const ICONS = {
  wind: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`,
  droplet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
  activity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  scan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/><path d="M9 8.5c1.5-1 4.5-1 6 0"/><path d="M9 15.5c1.5 1 4.5 1 6 0"/></svg>`,
  lungs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="M12 10c-2 0-3 1-4.5 2.5C6 14 4 15.5 4 18a2 2 0 0 0 2 2h2c1.5 0 2.5-1 3-3"/><path d="M12 10c2 0 3 1 4.5 2.5C18 14 20 15.5 20 18a2 2 0 0 1-2 2h-2c-1.5 0-2.5-1-3-3"/></svg>`,
  syringe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5"/><path d="m9 11 4 4"/><path d="m5 19-3 3"/><path d="m14 4 6 6"/></svg>`,
  stethoscope: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/></svg>`,
  clipboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>`,
  ambulance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 10H6"/><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-3.076A1 1 0 0 0 16.382 8H14"/><path d="M8 8v4"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
  graduation: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`,
  flask: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg>`,
  message: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`
};

// Realistic anonymized sample PICU entries so users can preview the app & portfolio analytics immediately
export function buildSampleEntries() {
  const today = new Date();
  const fmt = (daysAgo) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().slice(0, 10);
  };
  const now = new Date().toISOString();

  return [
    {
      id: 'sample-airway-1',
      category: 'airway',
      date: fmt(0),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Severe RSV Bronchiolitis with Apnoeas',
        date: fmt(0),
        shift: 'Night',
        age: 7,
        ageUnit: 'Days',
        weight: 4.2,
        location: 'PICU',
        organSupport: ['Respiratory'],
        laryngoscopy: 'Video',
        laryngoscopeBlade: 'Miller 1',
        airwayGrade: '1',
        ettSize: '3.5',
        ettType: 'Cuffed',
        siteOfEtt: 'Nasal',
        ettFixationLength: 10.5,
        attempts: 1,
        supervision: 'Distant supervision',
        complications: ['None'],
        reflection: 'Pre-oxygenated with high-flow + apneic oxygenation; smooth first-pass nasal intubation with video confirmation.'
      }
    },
    {
      id: 'sample-cvc-1',
      category: 'vascular_access',
      date: fmt(1),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Meningococcal Septic Shock',
        date: fmt(1),
        shift: 'Day',
        age: 3,
        ageUnit: 'Years',
        weight: 14.5,
        vein: 'Internal Jugular',
        side: 'Right',
        size: '5.5Fr',
        length: '8cm',
        attempts: '1',
        supervision: 'Independent',
        organSystems: ['Cardiovascular', 'Respiratory'],
        reflection: 'Clear in-plane ultrasound view; gentle Trendelenburg improved IJ calibre significantly.'
      }
    },
    {
      id: 'sample-art-1',
      category: 'arterial_line',
      date: fmt(1),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Post-op TOF Repair',
        date: fmt(1),
        shift: 'Day',
        age: 6,
        ageUnit: 'Months',
        weight: 6.8,
        artery: 'Radial',
        side: 'Right',
        type: 'Leaderflex',
        adjunctsUsed: 'Ultrasound',
        indication: ['Inotropes', 'Bloods'],
        attempts: '2',
        supervision: 'Distant',
        reflection: 'Out-of-plane dynamic needle tip tracking helped overcome small calibre radial artery.'
      }
    },
    {
      id: 'sample-case-1',
      category: 'case_reviews',
      date: fmt(0),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'DKA with Altered Sensorium',
        date: fmt(0),
        shift: 'Day',
        age: 9,
        ageUnit: 'Years',
        weight: 28,
        encounterType: ['ED', 'Resus', 'Problem solve'],
        organSystems: ['Endocrine', 'Neurology'],
        reflection: 'Early hypertonic saline given for dropping GCS; avoided excess fluid boluses per BSPED guidance. Rapid neurological recovery.'
      }
    },
    {
      id: 'sample-transport-1',
      category: 'transports',
      date: fmt(2),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Refractory Status Asthmaticus',
        date: fmt(2),
        time: '22:15',
        shift: 'Night',
        pccReferralNumber: 'PCC-2026-0842',
        referralType: 'Retrieval / Transfer',
        age: 6,
        ageUnit: 'Years',
        weight: 21,
        transportType: 'DGH - PICU',
        transportMethod: 'Road Ambulance',
        destination: 'Regional PICU',
        pccLevel: 'Level 3 (ICU)',
        managementAdvice: 'Permissive hypercapnia (I:E 1:4), IV aminophylline + ketamine infusion, magnesium bolus prior to transfer.',
        respiratorySupport: ['Intubated / Conventional'],
        cardiovascularSupport: ['Fluid Boluses', 'Peripheral Inotropes'],
        organSystems: ['Respiratory'],
        proceduresByLocal: ['Intubation'],
        proceduresByTransportTeam: ['Central line', 'Insertion arterial line', 'Inotropes'],
        procedureRole: 'Performed',
        sedationInfusion: ['Morphine', 'Ketamine', 'Muscle Relaxant'],
        cpr: 'No',
        safeguardingDocumented: 'No',
        supervision: 'Distant',
        bloodProducts: ['None'],
        outcome: 'Alive',
        sleLink: 'CBD-2026-14',
        assessmentType: ['Assessment completed in PCCS Transport Passport'],
        nurse: 'S. Patel',
        driver: 'M. Evans',
        incidents: 'None',
        notes: 'Smooth stabilisation and transfer; improved air entry on arrival to PICU.'
      }
    },
    {
      id: 'sample-pocus-1',
      category: 'ultrasound',
      date: fmt(3),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Undifferentiated Shock Assessment',
        date: fmt(3),
        shift: 'Day',
        age: 18,
        ageUnit: 'Months',
        weight: 11.2,
        organSystems: ['Heart', 'Lungs'],
        indication: ['Function', 'Fluid status'],
        experience: 'Intermediate',
        findings: 'Hyperdynamic LV with kissing papillary muscles, collapsible IVC >50%, bilateral A-lines. Responded well to 10 ml/kg crystalloid.'
      }
    },
    {
      id: 'sample-acad-1',
      category: 'academics',
      date: fmt(4),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Oxy-PICU & Conservative Oxygen Targets Journal Club',
        date: fmt(4),
        time: '13:00',
        teachingOrLearning: 'Learning',
        mode: 'Face to Face',
        typeOfTeaching: 'Journal Club',
        timeSpentMinutes: 60,
        organiser: 'PICU Education Team',
        venue: 'PICU Seminar Room',
        audience: ['Doctors', 'Nurses'],
        tagChapter: ['Respiratory'],
        takeHomeMsg: 'Targeting SpO2 88-92% vs >94% in ventilated children reduced organ support duration without increased mortality.'
      }
    },
    {
      id: 'sample-comms-1',
      category: 'communication',
      date: fmt(2),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'Updating parents after emergency intubation',
        date: fmt(2),
        persons: 'Parents',
        whatWentWell: 'Used clear non-medical language, acknowledged their fear immediately, brought bedside nurse along for continuity.',
        whatCouldBeImproved: 'Offer written summary of the next 12-hour plan so they can process it at their own pace.',
        myReflection: 'Pausing for silence after explaining mechanical ventilation allowed parents to ask the exact question worrying them most.'
      }
    },
    {
      id: 'sample-research-1',
      category: 'research',
      date: fmt(5),
      isSample: true,
      createdAt: now,
      updatedAt: now,
      data: {
        title: 'PICU Sedation & Delirium Screening QI Project',
        date: fmt(5),
        typeOfResearch: 'QI',
        timeSpentMinutes: 90,
        activity: ['Intervention']
      }
    }
  ];
}
