/** Static vocabulary the generator draws from. Kept apart so the generator reads as logic. */

export const FIRST_NAMES = [
  'Carla', 'Marcus', 'Priya', 'Devon', 'Naomi', 'Elias', 'Rosa', 'Tomas', 'Ingrid', 'Hassan',
  'Mei', 'Owen', 'Yara', 'Lucas', 'Freya', 'Amir', 'Nadia', 'Curtis', 'Simone', 'Adeola',
  'Jonas', 'Petra', 'Rafael', 'Hana', 'Bruno', 'Talia', 'Emeka', 'Sylvie', 'Kofi', 'Marta',
  'Anton', 'Leila', 'Desmond', 'Anya', 'Vikram', 'Clara', 'Idris', 'Beatriz', 'Soren', 'Nour',
];

export const LAST_NAMES = [
  'Ramirez', 'Webb', 'Raman', 'Okafor', 'Lindqvist', 'Ferreira', 'Nakamura', 'Osei', 'Delgado',
  'Whitfield', 'Bauer', 'Costa', 'Ibrahim', 'Novak', 'Sandoval', 'Petrov', 'Hollis', 'Duarte',
  'Achebe', 'Marchetti', 'Kowalski', 'Bergstrom', 'Haddad', 'Vance', 'Moreau', 'Silva',
  'Ashworth', 'Dimitriou', 'Kaur', 'Lundgren', 'Boateng', 'Rossi', 'Ferrand', 'Nilsen',
];

export const BUSINESS_NAMES = [
  'Dutton Freight', 'Harbor & Vine', 'Northgate Dental', 'Cedarline Studios', 'Ovett Manufacturing',
  'Blue Ridge Analytics', 'Kestrel Property Group', 'Sunmark Cafés', 'Ardent Logistics',
  'Foxglove Interiors', 'Ironwood Contracting', 'Marlowe Veterinary', 'Pinehurst Realty',
  'Quarry Lane Brewing', 'Sablefish Imports', 'Tessellate Design', 'Upland Orchards',
  'Verity Consulting', 'Westbrook Optical', 'Yardley Fabrication',
];

export const EMPLOYERS = [
  'Acme Robotics', 'Beta Logistics', 'Cascade Health Systems', 'Delmar Foods', 'Everline Media',
  'Fairmount University', 'Granite Peak Insurance', 'Halcyon Software', 'Iris Biotech',
  'Junction Rail', 'Kingsley Retail', 'Lambert Aerospace', 'Meridian Hospital',
  'Northwind Utilities', 'Orchard Bank', 'Pallas Energy', 'Quill Publishing', 'Redstone Mining',
];

export const BANKS = [
  'Orchard Bank', 'First Cascadia Credit Union', 'Harborline Savings', 'Meridian Trust',
  'Pinnacle Federal', 'Sunmark Financial', 'Vantage Securities', 'Westbrook Brokerage',
];

/** Form 1040 skeleton. Real line numbers and labels — the screen has to survive a CPA's glance. */
export const FORM_1040 = [
  { section: 'income', line: '1a', label: 'Total amount from Form(s) W-2, box 1' },
  { section: 'income', line: '1z', label: 'Add lines 1a through 1h' },
  { section: 'income', line: '2a', label: 'Tax-exempt interest' },
  { section: 'income', line: '2b', label: 'Taxable interest' },
  { section: 'income', line: '3a', label: 'Qualified dividends' },
  { section: 'income', line: '3b', label: 'Ordinary dividends' },
  { section: 'income', line: '4b', label: 'IRA distributions — taxable amount' },
  { section: 'income', line: '5b', label: 'Pensions and annuities — taxable amount' },
  { section: 'income', line: '7', label: 'Capital gain or (loss)' },
  { section: 'income', line: '8', label: 'Additional income from Schedule 1, line 10' },
  { section: 'income', line: '9', label: 'Total income' },
  { section: 'adjustments', line: '10', label: 'Adjustments to income from Schedule 1, line 26' },
  { section: 'adjustments', line: '11', label: 'Adjusted gross income' },
  { section: 'deductions', line: '12', label: 'Standard deduction or itemized deductions' },
  { section: 'deductions', line: '13', label: 'Qualified business income deduction' },
  { section: 'deductions', line: '14', label: 'Add lines 12 and 13' },
  { section: 'deductions', line: '15', label: 'Taxable income' },
  { section: 'tax-credits', line: '16', label: 'Tax' },
  { section: 'tax-credits', line: '17', label: 'Amount from Schedule 2, line 3' },
  { section: 'tax-credits', line: '18', label: 'Add lines 16 and 17' },
  { section: 'tax-credits', line: '19', label: 'Child tax credit or credit for other dependents' },
  { section: 'tax-credits', line: '20', label: 'Amount from Schedule 3, line 8' },
  { section: 'tax-credits', line: '22', label: 'Subtract line 21 from line 18' },
  { section: 'tax-credits', line: '23', label: 'Other taxes from Schedule 2, line 21' },
  { section: 'tax-credits', line: '24', label: 'Total tax' },
  { section: 'payments', line: '25a', label: 'Federal income tax withheld from Form(s) W-2' },
  { section: 'payments', line: '25b', label: 'Federal income tax withheld from Form(s) 1099' },
  { section: 'payments', line: '26', label: '2025 estimated tax payments' },
  { section: 'payments', line: '32', label: 'Total other payments and refundable credits' },
  { section: 'payments', line: '33', label: 'Total payments' },
  { section: 'outcome', line: '34', label: 'Amount overpaid' },
  { section: 'outcome', line: '35a', label: 'Amount to be refunded to you' },
  { section: 'outcome', line: '37', label: 'Amount you owe' },
] as const;

export const SECTIONS = [
  { key: 'income', title: 'Income', order: 1 },
  { key: 'adjustments', title: 'Adjustments', order: 2 },
  { key: 'deductions', title: 'Deductions', order: 3 },
  { key: 'tax-credits', title: 'Tax and Credits', order: 4 },
  { key: 'payments', title: 'Payments', order: 5 },
  { key: 'outcome', title: 'Refund or Amount Owed', order: 6 },
] as const;

export const QUESTION_BANK = [
  { section: 'income', prompt: 'Did you receive income from any source not covered by the documents you uploaded?', help: 'Cash work, hobby income, and foreign accounts all count.' },
  { section: 'income', prompt: 'Did you sell any stocks, bonds, or cryptocurrency during 2025?' },
  { section: 'deductions', prompt: 'Did you make any charitable contributions over $250?', help: 'We will need a written acknowledgement from the organisation for each one.' },
  { section: 'deductions', prompt: 'Did you pay mortgage interest on a primary or secondary residence?' },
  { section: 'deductions', prompt: 'Did you have qualifying medical expenses exceeding 7.5% of your income?' },
  { section: 'tax-credits', prompt: 'Did any dependents live with you for more than half of 2025?' },
  { section: 'tax-credits', prompt: 'Did you pay for childcare so you could work or look for work?' },
  { section: 'payments', prompt: 'Did you make any estimated tax payments during 2025?' },
  { section: 'income', prompt: 'Did you receive any state or local tax refund in 2025?' },
  { section: 'deductions', prompt: 'Did you contribute to a Health Savings Account?' },
  { section: 'income', prompt: 'Did you own rental property at any point during 2025?' },
  { section: 'tax-credits', prompt: 'Did you install any energy-efficient home improvements?' },
] as const;

export const TASK_TITLES_CLIENT = [
  'Upload your 2025 W-2',
  'Upload 1099-INT from {bank}',
  'Confirm your dependent information',
  'Answer 3 questions about deductions',
  'Sign Form 8879 (e-file authorisation)',
  'Confirm your mailing address',
  'Provide charitable contribution receipts',
  'Verify your bank details for direct deposit',
];

export const TASK_TITLES_FIRM = [
  'Reconcile W-2 wages against payroll summary',
  'Review low-confidence extractions',
  'Verify Schedule C expense categorisation',
  'Confirm depreciation schedule carryforward',
  'Second-review before client sign-off',
  'Resolve conflicting 1099-DIV values',
  'Check prior-year carryforward figures',
  'Prepare e-file submission package',
];

export const THREAD_SUBJECTS = [
  'Which employer does this W-2 belong to?',
  'Missing 1099-INT for the joint account',
  'Charitable contribution over $250 — need receipt',
  'Dependent care expenses — clarification',
  'Second home mortgage interest',
  'Crypto disposals in Q3',
  'State refund treatment',
  'Estimated payment on 15 Jan — confirm amount',
];
