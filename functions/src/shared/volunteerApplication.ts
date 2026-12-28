// Shared by the website and API so required fields and answer choices stay in sync.
export type VolunteerValue = string | string[] | boolean;
export type VolunteerAnswers = Record<string, VolunteerValue>;

export interface VolunteerField {
  key: string;
  sourceId: number;
  label: string;
  type: 'text' | 'email' | 'tel' | 'date' | 'number' | 'textarea' | 'select' | 'radio' | 'multiselect' | 'checkbox';
  required?: boolean;
  options?: string[];
  half?: boolean;
  autoComplete?: string;
  help?: string;
  link?: { label: string; href: string };
  min?: number;
  max?: number;
}

export interface VolunteerSection {
  title: string;
  description?: string;
  fields: VolunteerField[];
}

export const VOLUNTEER_TERMS_URL = 'https://lwi.members-only.online/terms_conditions';
export const VOLUNTEER_FORM_VERSION = '2026-09-15';
const yesNo = ['No', 'Yes'];

export const volunteerSections: VolunteerSection[] = [
  {
    title: 'Contact Details',
    fields: [
      { key: 'firstName', sourceId: 3, label: 'First Name', type: 'text', required: true, half: true, autoComplete: 'given-name' },
      { key: 'lastName', sourceId: 3, label: 'Last Name', type: 'text', required: true, half: true, autoComplete: 'family-name' },
      { key: 'birthDate', sourceId: 7, label: 'Birth Date', type: 'date', half: true, autoComplete: 'bday' },
      { key: 'phone', sourceId: 6, label: 'Phone Number', type: 'tel', required: true, half: true, autoComplete: 'tel' },
      { key: 'email', sourceId: 5, label: 'E-mail Address', type: 'email', autoComplete: 'email' },
      { key: 'addressLine1', sourceId: 4, label: 'Street Address', type: 'text', required: true, autoComplete: 'address-line1' },
      { key: 'addressLine2', sourceId: 4, label: 'Street Address Line 2', type: 'text', autoComplete: 'address-line2' },
      { key: 'city', sourceId: 4, label: 'City', type: 'text', required: true, half: true, autoComplete: 'address-level2' },
      { key: 'state', sourceId: 4, label: 'State / Province', type: 'text', required: true, half: true, autoComplete: 'address-level1' },
      { key: 'postalCode', sourceId: 4, label: 'Postal / Zip Code', type: 'text', required: true, half: true, autoComplete: 'postal-code' },
      { key: 'referralSources', sourceId: 209, label: 'How were you referred to us?', type: 'multiselect', required: true, options: ['I was a previous guest', 'Staff member', 'Friend', 'Website', 'Facebook', 'Other (please specify)'] },
      { key: 'referralOther', sourceId: 210, label: 'Others', type: 'text' },
    ],
  },
  {
    title: 'Spiritual Life',
    description: 'At Lifeline we believe that having a spiritual connection is essential to serve.',
    fields: [
      { key: 'spiritualLife', sourceId: 310, label: 'How do you classify your spiritual life? (Rate from 1-5)', type: 'radio', options: ['1', '2', '3', '4', '5'], help: '1 is Not good, 5 is Great' },
      { key: 'religiousCommunity', sourceId: 311, label: 'Are you related to any religious community? If yes, tell us in what capacity?', type: 'textarea' },
      { key: 'faithGrowth', sourceId: 365, label: 'How have you been growing in your faith and relationship with God?', type: 'textarea' },
    ],
  },
  {
    title: 'Job Skills & Training',
    fields: [
      { key: 'skills', sourceId: 196, label: 'Describe your skills', type: 'textarea', required: true },
      { key: 'training', sourceId: 291, label: 'Training or Certifications', type: 'textarea' },
      { key: 'relievedFromJob', sourceId: 313, label: 'Have you ever been relieved from a job or asked to leave an institution?', type: 'radio', options: yesNo },
      { key: 'relievedFromJobReason', sourceId: 314, label: 'If Yes, for what reasons?', type: 'textarea' },
      { key: 'missedWork', sourceId: 315, label: 'Have you missed work in the last six months due to illness?', type: 'radio', options: yesNo },
      { key: 'missedWorkReason', sourceId: 316, label: 'If yes, describe', type: 'text' },
    ],
  },
  {
    title: 'References & Service',
    description: 'Please list two (2) references that are familiar with your work life.',
    fields: [
      { key: 'reference1FirstName', sourceId: 274, label: 'Reference 1 - First Name', type: 'text', required: true, half: true },
      { key: 'reference1LastName', sourceId: 274, label: 'Reference 1 - Last Name', type: 'text', required: true, half: true },
      { key: 'reference1Phone', sourceId: 276, label: 'Reference 1 - Phone Number', type: 'tel', required: true, half: true },
      { key: 'reference1Email', sourceId: 317, label: 'Reference 1 - Email', type: 'email', half: true },
      { key: 'reference1Years', sourceId: 76, label: 'Reference 1 - Years Known', type: 'number', required: true, min: 1, max: 100, half: true },
      { key: 'reference2FirstName', sourceId: 71, label: 'Reference 2 - First Name', type: 'text', required: true, half: true },
      { key: 'reference2LastName', sourceId: 71, label: 'Reference 2 - Last Name', type: 'text', required: true, half: true },
      { key: 'reference2Phone', sourceId: 221, label: 'Reference 2 - Phone Number', type: 'tel', required: true, half: true },
      { key: 'reference2Email', sourceId: 318, label: 'Reference 2 - Email', type: 'email', half: true },
      { key: 'reference2Years', sourceId: 277, label: 'Reference 2 - Years Known', type: 'number', required: true, min: 1, max: 100, half: true },
      { key: 'volunteerReason', sourceId: 319, label: 'Why do you want to volunteer?', type: 'textarea' },
      { key: 'volunteerDuration', sourceId: 322, label: 'How long would you foresee volunteering?', type: 'select', options: ['1 year or more', '9 months', '6 months', '3 months', '1 month'] },
      { key: 'languages', sourceId: 323, label: 'What languages do you speak?', type: 'text' },
    ],
  },
  {
    title: 'Lifestyle & Education',
    fields: [
      { key: 'nutrition', sourceId: 326, label: 'What type of nutrition do you currently have?', type: 'select', options: ['Plant-based', 'Vegetarian[Lacto-Ovo]', 'Omnivore (Plant-based, Cereals, meats, etc)'] },
      { key: 'smoking', sourceId: 327, label: 'Do you smoke?', type: 'radio', options: yesNo, half: true },
      { key: 'alcohol', sourceId: 328, label: 'Drink alcohol?', type: 'radio', options: yesNo, half: true },
      { key: 'recreationalDrugs', sourceId: 329, label: 'Do you use recreational drugs?', type: 'radio', options: yesNo },
      { key: 'bedtime', sourceId: 331, label: 'What time do you go to bed regularly?', type: 'text' },
      { key: 'education', sourceId: 333, label: "What's your education level?", type: 'multiselect', options: ['No High School Diploma', 'High school Diploma or equivalent', '2 year college', 'Bachelor', 'Masters', 'PHD'] },
      { key: 'degrees', sourceId: 334, label: 'Degree or Certifications?', type: 'text' },
      { key: 'jobExperience1', sourceId: 336, label: 'What is your experience in the labor force?', type: 'text', help: 'Job experience -- Years of service' },
      { key: 'jobExperience2', sourceId: 337, label: 'Job experience -- Years of service (2)', type: 'text' },
      { key: 'jobExperience3', sourceId: 338, label: 'Job experience -- Years of service (3)', type: 'text' },
      { key: 'jobExperience4', sourceId: 339, label: 'Job experience -- Years of service (4)', type: 'text' },
      { key: 'jobExperience5', sourceId: 340, label: 'Job experience -- Years of service (5)', type: 'text' },
    ],
  },
  {
    title: 'Health & Family',
    fields: [
      { key: 'healthIssues', sourceId: 342, label: 'Do you have any health issues?', type: 'radio', options: yesNo },
      { key: 'healthIssuesDetails', sourceId: 343, label: 'If yes, explain', type: 'textarea' },
      { key: 'physicalConditions', sourceId: 344, label: 'List any physical conditions which may limit your ability to work correctly', type: 'textarea' },
      { key: 'familyMembers', sourceId: 345, label: 'If you have other family members that will come with you, list them here', type: 'textarea' },
    ],
  },
  {
    title: 'Personality & Goals',
    fields: [
      { key: 'personality', sourceId: 368, label: 'Describe your personality type and how you would relate to our guest and fellow staff members', type: 'textarea' },
      { key: 'personalityTestCompleted', sourceId: 378, label: 'I took the Personality Test', type: 'checkbox', link: { label: 'Take the personality test', href: 'https://www.16personalities.com/' } },
      { key: 'personalityTestResult', sourceId: 369, label: 'Personality Test Results', type: 'text', required: true, help: 'Type your 5 letter result from the test above (e.g. ENFJ-A).' },
      { key: 'personalGoals', sourceId: 370, label: 'List 3 of your personal goals', type: 'textarea' },
      { key: 'success', sourceId: 371, label: 'When have you felt that you had success?', type: 'textarea' },
      { key: 'expectations', sourceId: 372, label: 'What are your expectations for your time at LWI?', type: 'textarea' },
      { key: 'conflict', sourceId: 373, label: 'How do you typically face adversity or resolve conflict?', type: 'textarea' },
      { key: 'integrity', sourceId: 374, label: 'What is your definition of integrity?', type: 'textarea' },
    ],
  },
  {
    title: 'Availability & Agreement',
    fields: [
      { key: 'availability', sourceId: 382, label: 'How many months can you serve?', type: 'text', help: 'e.g. 1 month, 3 months, 6 months, 1 year, indefinitely' },
      { key: 'startDate', sourceId: 379, label: 'When can you start?', type: 'date', half: true },
      { key: 'termsAccepted', sourceId: 377, label: 'I agree to the terms & conditions', type: 'checkbox', required: true, link: { label: 'Read the terms & conditions', href: VOLUNTEER_TERMS_URL } },
    ],
  },
];

export const volunteerFields = volunteerSections.flatMap(section => section.fields);

export function validateVolunteerAnswers(input: unknown, fields = volunteerFields): {
  answers: VolunteerAnswers;
  errors: Record<string, string>;
} {
  const answers: VolunteerAnswers = {};
  const errors: Record<string, string> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { answers, errors: { form: 'Please complete the application.' } };
  }
  const values = input as Record<string, unknown>;
  for (const field of fields) {
    const raw = values[field.key];
    const empty = raw === undefined || raw === '' || raw === false || (Array.isArray(raw) && raw.length === 0);
    if (empty) {
      if (field.required) errors[field.key] = 'This field is required.';
      continue;
    }
    if (field.type === 'checkbox') {
      if (raw !== true) errors[field.key] = 'Please select this checkbox.';
      else answers[field.key] = true;
    } else if (field.type === 'multiselect') {
      if (!Array.isArray(raw) || !raw.every(value => typeof value === 'string' && field.options?.includes(value))) {
        errors[field.key] = 'Please choose from the listed options.';
      } else answers[field.key] = Array.from(new Set(raw));
    } else if (typeof raw !== 'string') {
      errors[field.key] = 'Please enter a valid answer.';
    } else {
      const value = raw.trim();
      if (!value) {
        if (field.required) errors[field.key] = 'This field is required.';
        continue;
      }
      const limit = field.type === 'textarea' ? 5000 : 300;
      if (value.length > limit) errors[field.key] = `Please use ${limit} characters or fewer.`;
      else if (field.options && !field.options.includes(value)) errors[field.key] = 'Please choose from the listed options.';
      else if (field.type === 'email' && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)) errors[field.key] = 'Please enter a valid email address.';
      else if (field.type === 'tel' && (!/^\+?[\d\s().-]+$/.test(value) || value.replace(/\D/g, '').length < 7 || value.replace(/\D/g, '').length > 15)) errors[field.key] = 'Please enter a valid phone number.';
      else if (field.type === 'number' && (!/^\d+$/.test(value) || Number(value) < (field.min ?? 0) || Number(value) > (field.max ?? 100))) errors[field.key] = `Enter a whole number from ${field.min} to ${field.max}.`;
      else if (field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) errors[field.key] = 'Please enter a valid date.';
      else if (field.key === 'birthDate' && value > new Date().toISOString().slice(0, 10)) errors[field.key] = 'Birth date cannot be in the future.';
      else answers[field.key] = value;
    }
  }
  return { answers, errors };
}

export function formatVolunteerAnswer(value: VolunteerValue | undefined): string {
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return value || 'Not provided';
}
