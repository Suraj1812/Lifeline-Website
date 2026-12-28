import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, AlertCircle } from "lucide-react";
import ScheduleForm from "../../components/admin/schedules/ScheduleForm";
import { firestoreSchedulesApi } from "../../services/firestoreSchedules";
import { ProgramSchedule, ProgramScheduleFormData } from "../../types/programSchedule";

export default function ScheduleEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === "new";

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ProgramSchedule | null>(null);

  useEffect(() => {
    if (!isNew && id) {
      fetchSchedule(id);
    }
  }, [id, isNew]);

  const fetchSchedule = async (scheduleId: string) => {
    try {
      setLoading(true);
      const data = await firestoreSchedulesApi.get(scheduleId);
      if (data) {
        setSchedule(data);
      } else {
        setError("Schedule not found");
      }
    } catch (err: any) {
      setError(err.message || "Failed to load schedule");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (data: ProgramScheduleFormData) => {
    setError(null);
    setSaving(true);

    try {
      // Validation
      if (!data.programId) {
        throw new Error("Please select a program");
      }
      if (!data.startDate || !data.endDate) {
        throw new Error("Please select start and end dates");
      }
      if (new Date(data.endDate) < new Date(data.startDate)) {
        throw new Error("End date must be after start date");
      }

      if (isNew) {
        await firestoreSchedulesApi.create(data);
      } else {
        await firestoreSchedulesApi.update(id!, data);
      }
      navigate("/admin/schedules");
    } catch (err: any) {
      setError(err.message || "Failed to save schedule");
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/admin/schedules")}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isNew ? "Add Schedule" : "Edit Schedule"}
            </h1>
            <p className="text-gray-500 dark:text-gray-400">
              {isNew
                ? "Create a new program schedule"
                : `Editing: ${schedule?.programName || "Schedule"}`}
            </p>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg"
        >
          <AlertCircle className="w-5 h-5 text-red-500" />
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </motion.div>
      )}

      {/* Form */}
      <ScheduleForm
        initialData={schedule || undefined}
        onSubmit={handleSubmit}
        isLoading={saving}
      />

      {/* Cancel Button */}
      <div className="flex justify-start">
        <button
          type="button"
          onClick={() => navigate("/admin/schedules")}
          className="px-6 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                   dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
