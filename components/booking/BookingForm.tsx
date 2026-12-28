import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import PhoneInput from '../ui/PhoneInput';
import type { IntakeQuestion } from '@/types/scheduling';

export interface BookingFormInitialValues {
  name?: string;
  email?: string;
  phone?: string;
  notes?: string;
  answers?: Record<string, unknown>;
}

function textAnswers(answers: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, value] of Object.entries(answers ?? {})) {
    if (typeof value === 'string') out[id] = value;
  }
  return out;
}

interface BookingFormProps {
  customQuestions?: IntakeQuestion[];
  onSubmit: (data: { name: string; email: string; phone?: string; notes?: string; answers?: Record<string, any> }) => void;
  submitting?: boolean;
  error?: string | null;
  primaryColor?: string;
  requirePhone?: boolean;
  submitLabel?: string;
  /** Fills these fields once per new object (e.g. after a return from Stripe). */
  initialValues?: BookingFormInitialValues;
  submitButtonRef?: React.Ref<HTMLButtonElement>;
}

export default function BookingForm({
  customQuestions = [],
  onSubmit,
  submitting = false,
  error = null,
  primaryColor = '#3B82F6',
  requirePhone = false,
  submitLabel,
  initialValues,
  submitButtonRef,
}: BookingFormProps) {
  const [name, setName] = useState(initialValues?.name ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? '');
  const [phone, setPhone] = useState(initialValues?.phone ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [answers, setAnswers] = useState<Record<string, string>>(() => textAnswers(initialValues?.answers));
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const appliedInitialRef = useRef(initialValues);

  useEffect(() => {
    if (!initialValues || appliedInitialRef.current === initialValues) return;
    appliedInitialRef.current = initialValues;
    if (initialValues.name) setName(initialValues.name);
    if (initialValues.email) setEmail(initialValues.email);
    if (initialValues.phone) setPhone(initialValues.phone);
    if (initialValues.notes) setNotes(initialValues.notes);
    if (initialValues.answers) setAnswers(textAnswers(initialValues.answers));
  }, [initialValues]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Name is required';
    if (!email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Invalid email format';
    if (requirePhone && !phone.trim()) errors.phone = 'Phone number is required';

    customQuestions.forEach(q => {
      if (q.required && !answers[q.id]?.trim()) {
        errors[q.id] = `${q.label} is required`;
      }
    });

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      notes: notes.trim() || undefined,
      answers: Object.keys(answers).length > 0 ? answers : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Name */}
      <div>
        <label htmlFor="booking-name" className="block text-sm font-medium text-gray-700 mb-1">
          Name <span className="text-red-500">*</span>
        </label>
        <input
          id="booking-name"
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          className={`w-full px-3 py-2 text-base sm:text-sm border rounded-lg bg-white text-gray-900 ${
            validationErrors.name ? 'border-red-300' : 'border-gray-300'
          }`}
          placeholder="Your name"
        />
        {validationErrors.name && <p className="mt-1 text-xs text-red-600">{validationErrors.name}</p>}
      </div>

      {/* Email */}
      <div>
        <label htmlFor="booking-email" className="block text-sm font-medium text-gray-700 mb-1">
          Email <span className="text-red-500">*</span>
        </label>
        <input
          id="booking-email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className={`w-full px-3 py-2 text-base sm:text-sm border rounded-lg bg-white text-gray-900 ${
            validationErrors.email ? 'border-red-300' : 'border-gray-300'
          }`}
          placeholder="you@example.com"
        />
        {validationErrors.email && <p className="mt-1 text-xs text-red-600">{validationErrors.email}</p>}
      </div>

      {/* Phone */}
      <PhoneInput
        value={phone}
        onChange={setPhone}
        label={requirePhone ? 'Phone' : 'Phone (optional)'}
        required={requirePhone}
        error={validationErrors.phone}
        size="sm"
      />

      {/* Custom Questions */}
      {customQuestions.map(q => (
        <div key={q.id}>
          <label htmlFor={`booking-q-${q.id}`} className="block text-sm font-medium text-gray-700 mb-1">
            {q.label} {q.required && <span className="text-red-500">*</span>}
          </label>
          {q.type === 'textarea' ? (
            <textarea
              id={`booking-q-${q.id}`}
              value={answers[q.id] || ''}
              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
              rows={3}
              className={`w-full px-3 py-2 text-base sm:text-sm border rounded-lg bg-white text-gray-900 resize-none ${
                validationErrors[q.id] ? 'border-red-300' : 'border-gray-300'
              }`}
            />
          ) : q.type === 'select' ? (
            <select
              id={`booking-q-${q.id}`}
              value={answers[q.id] || ''}
              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
              className={`w-full px-3 py-2 text-base sm:text-sm border rounded-lg bg-white text-gray-900 ${
                validationErrors[q.id] ? 'border-red-300' : 'border-gray-300'
              }`}
            >
              <option value="">Select...</option>
              {q.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          ) : (
            <input
              id={`booking-q-${q.id}`}
              type={q.type === 'email' ? 'email' : q.type === 'phone' ? 'tel' : 'text'}
              value={answers[q.id] || ''}
              onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
              className={`w-full px-3 py-2 text-base sm:text-sm border rounded-lg bg-white text-gray-900 ${
                validationErrors[q.id] ? 'border-red-300' : 'border-gray-300'
              }`}
            />
          )}
          {validationErrors[q.id] && <p className="mt-1 text-xs text-red-600">{validationErrors[q.id]}</p>}
        </div>
      ))}

      {/* Notes */}
      <div>
        <label htmlFor="booking-notes" className="block text-sm font-medium text-gray-700 mb-1">
          Additional notes (optional)
        </label>
        <textarea
          id="booking-notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          rows={2}
          className="w-full px-3 py-2 text-base sm:text-sm border border-gray-300 rounded-lg bg-white text-gray-900 resize-none"
          placeholder="Anything you'd like us to know..."
        />
      </div>

      {/* Error */}
      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Submit */}
      <button
        ref={submitButtonRef}
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        style={{ backgroundColor: primaryColor }}
      >
        {submitting && <Loader2 size={14} className="animate-spin" />}
        {submitting ? 'Processing...' : (submitLabel || 'Schedule Event')}
      </button>
    </form>
  );
}
