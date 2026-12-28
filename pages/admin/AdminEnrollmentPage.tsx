import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import AdminEnrollmentForm from '@/components/admin/enrollments/AdminEnrollmentForm';
import { useRegion } from '@/contexts/RegionContext';

export default function AdminEnrollmentPage() {
  const navigate = useNavigate();
  const { isReadOnly } = useRegion();

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/enrollments')}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 mb-3 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Enrollments
        </button>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
            <GraduationCap className="w-5 h-5 text-primary-600 dark:text-primary-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">New Counter Enrollment</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Enroll a walk-in customer with cash, UPI, or card payment</p>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-6">
        {isReadOnly ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <p className="font-medium">Read-only mode</p>
            <p className="text-sm mt-1">Switch to a specific region to create enrollments.</p>
          </div>
        ) : (
          <AdminEnrollmentForm
            onSuccess={() => navigate('/admin/enrollments')}
            onCancel={() => navigate('/admin/enrollments')}
          />
        )}
      </div>
    </div>
  );
}
