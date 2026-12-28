/**
 * AutomationTestPanel Component
 * Dry-run test mode for automations - simulates execution without side effects
 */
import { useState } from "react";
import {
  Play,
  Check,
  X,
  Mail,
  Tag,
  ArrowRight,
  GitBranch,
  Timer,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import type { CRMAutomation, AutomationAction } from "../../../types/automation";
import { formatWaitDuration, CONDITION_FIELDS } from "../../../types/automation";

interface AutomationTestPanelProps {
  automation: Partial<CRMAutomation>;
}

interface TestResult {
  step: number;
  actionType: string;
  actionLabel: string;
  status: 'would-execute' | 'skipped' | 'branch-true' | 'branch-false';
  details?: string;
  indent?: number;
}

// Sample leads for testing
const SAMPLE_LEADS = [
  {
    id: 'sample_hot',
    label: 'Hot lead with payment:pending tag',
    data: {
      id: 'test_lead_1',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '+1 5551234567',
      source: 'program-enrollment',
      sourceDetail: 'Wellness Bootcamp',
      programInterest: 'wellness-bootcamp',
      stage: 'new',
      tags: ['source:program-enrollment', 'payment:pending'],
      score: 85,
      temperature: 'hot',
      followUpCount: 0,
    },
  },
  {
    id: 'sample_dropped',
    label: 'Lead with payment:dropped tag',
    data: {
      id: 'test_lead_2',
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane@example.com',
      phone: '+1 5559876543',
      source: 'program-enrollment',
      sourceDetail: 'Health Program',
      programInterest: 'health-program',
      stage: 'new',
      tags: ['source:program-enrollment', 'payment:dropped'],
      score: 70,
      temperature: 'warm',
      followUpCount: 0,
    },
  },
  {
    id: 'sample_cold',
    label: 'Cold lead, no payment tags',
    data: {
      id: 'test_lead_3',
      firstName: 'Alex',
      lastName: 'Johnson',
      email: 'alex@example.com',
      phone: '+44 7911123456',
      source: 'contact-form',
      sourceDetail: '',
      stage: 'contacted',
      tags: [],
      score: 30,
      temperature: 'cold',
      followUpCount: 2,
    },
  },
];

export default function AutomationTestPanel({ automation }: AutomationTestPanelProps) {
  const [selectedLead, setSelectedLead] = useState<string>(SAMPLE_LEADS[0].id);
  const [testResults, setTestResults] = useState<TestResult[] | null>(null);
  const [triggerMatched, setTriggerMatched] = useState<boolean | null>(null);

  const runTest = () => {
    const lead = SAMPLE_LEADS.find(l => l.id === selectedLead)?.data;
    if (!lead || !automation.trigger) return;

    // Check trigger match
    const trigger = automation.trigger;
    let matched = true;

    if (trigger.conditions && trigger.conditions.length > 0) {
      matched = trigger.conditions.every(condition => {
        const fieldValue = getFieldValue(lead, condition.field);
        return evaluateConditionLocal(fieldValue, condition.operator, condition.value, lead);
      });
    }

    setTriggerMatched(matched);

    if (!matched) {
      setTestResults([]);
      return;
    }

    // Simulate action execution
    const results: TestResult[] = [];
    simulateActions(automation.actions || [], lead, results, 0);
    setTestResults(results);
  };

  const simulateActions = (actions: AutomationAction[], lead: any, results: TestResult[], indent: number) => {
    for (const action of actions) {
      if (action.type === 'wait') {
        const minutes = (action.config as any)?.minutes || 60;
        results.push({
          step: results.length + 1,
          actionType: 'wait',
          actionLabel: `Wait ${formatWaitDuration(minutes)}`,
          status: 'would-execute',
          indent,
        });
        continue;
      }

      if (action.type === 'check-condition') {
        const config = action.config as any;
        const fieldValue = getFieldValue(lead, config?.field || '');
        const conditionMet = evaluateConditionLocal(fieldValue, config?.operator || 'equals', config?.value, lead);

        results.push({
          step: results.length + 1,
          actionType: 'check-condition',
          actionLabel: `Check: ${config?.field || ''} ${config?.operator || ''} "${config?.value || ''}"`,
          status: conditionMet ? 'branch-true' : 'branch-false',
          details: conditionMet ? 'Condition TRUE' : 'Condition FALSE',
          indent,
        });

        const branch = conditionMet ? (config?.trueBranch || []) : (config?.falseBranch || []);
        if (branch.length > 0) {
          simulateActions(branch, lead, results, indent + 1);
        } else {
          results.push({
            step: results.length + 1,
            actionType: 'stop',
            actionLabel: conditionMet ? 'Stop (empty true branch)' : 'Stop (empty false branch)',
            status: 'skipped',
            indent: indent + 1,
          });
        }
        return; // Branch takes over
      }

      if (action.type === 'send-email') {
        const config = action.config as any;
        const subject = replaceVars(config?.subject || '', lead);
        results.push({
          step: results.length + 1,
          actionType: 'send-email',
          actionLabel: `Send Email: "${subject}"`,
          status: 'would-execute',
          details: `To: ${lead.email}`,
          indent,
        });
      } else if (action.type === 'add-tag') {
        results.push({
          step: results.length + 1,
          actionType: 'add-tag',
          actionLabel: `Add Tag: "${(action.config as any)?.tagName || ''}"`,
          status: 'would-execute',
          indent,
        });
      } else if (action.type === 'remove-tag') {
        results.push({
          step: results.length + 1,
          actionType: 'remove-tag',
          actionLabel: `Remove Tag: "${(action.config as any)?.tagName || ''}"`,
          status: 'would-execute',
          indent,
        });
      } else if (action.type === 'change-stage') {
        results.push({
          step: results.length + 1,
          actionType: 'change-stage',
          actionLabel: `Change Stage → "${(action.config as any)?.toStage || ''}"`,
          status: 'would-execute',
          indent,
        });
      } else {
        results.push({
          step: results.length + 1,
          actionType: action.type,
          actionLabel: action.type.replace('-', ' '),
          status: 'would-execute',
          indent,
        });
      }
    }
  };

  const getActionIcon = (type: string) => {
    switch (type) {
      case 'send-email': return Mail;
      case 'add-tag': case 'remove-tag': return Tag;
      case 'change-stage': return ArrowRight;
      case 'check-condition': return GitBranch;
      case 'wait': return Timer;
      default: return ChevronRight;
    }
  };

  return (
    <div className="bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-200 dark:border-dark-border p-5">
      <h3 className="font-medium text-gray-900 dark:text-white mb-4">
        Test Automation (Dry Run)
      </h3>

      {/* Lead selector */}
      <div className="mb-4">
        <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">
          Select a sample lead to test with:
        </label>
        <div className="space-y-2">
          {SAMPLE_LEADS.map(sample => (
            <label
              key={sample.id}
              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors
                ${selectedLead === sample.id
                  ? 'border-brand-primary bg-brand-primary/5'
                  : 'border-gray-200 dark:border-dark-border hover:border-gray-300'}`}
            >
              <input
                type="radio"
                name="sample-lead"
                value={sample.id}
                checked={selectedLead === sample.id}
                onChange={() => setSelectedLead(sample.id)}
                className="text-brand-primary"
              />
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                  {sample.label}
                </p>
                <p className="text-xs text-gray-500">
                  {sample.data.email} | Stage: {sample.data.stage} | Tags: [{sample.data.tags.join(', ')}]
                </p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Run button */}
      <button
        onClick={runTest}
        disabled={!automation.trigger || !automation.actions?.length}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-primary text-white
          rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mb-4"
      >
        <Play className="w-4 h-4" />
        Run Test (Dry Run)
      </button>

      {/* Results */}
      {triggerMatched !== null && (
        <div className="border-t border-gray-200 dark:border-dark-border pt-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Test Results
          </h4>

          {/* Trigger match */}
          <div className={`flex items-center gap-2 mb-3 p-2 rounded ${triggerMatched ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
            {triggerMatched ? (
              <Check className="w-4 h-4 text-green-500" />
            ) : (
              <X className="w-4 h-4 text-red-500" />
            )}
            <span className={`text-sm ${triggerMatched ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
              {triggerMatched ? 'Trigger conditions matched' : 'Trigger conditions NOT met - automation would not fire'}
            </span>
          </div>

          {/* Action results */}
          {testResults && testResults.length > 0 && (
            <div className="space-y-2">
              {testResults.map((result, idx) => {
                const Icon = getActionIcon(result.actionType);
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-2"
                    style={{ marginLeft: (result.indent || 0) * 16 }}
                  >
                    <div className={`mt-0.5 ${
                      result.status === 'would-execute' ? 'text-blue-500' :
                      result.status === 'branch-true' ? 'text-green-500' :
                      result.status === 'branch-false' ? 'text-yellow-500' :
                      'text-gray-400'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-700 dark:text-gray-300">
                        {result.status === 'would-execute' && '→ '}
                        {result.actionLabel}
                      </p>
                      {result.details && (
                        <p className="text-xs text-gray-500">{result.details}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {testResults && testResults.length === 0 && triggerMatched && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <AlertCircle className="w-4 h-4" />
              No actions configured
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Helper functions ───

function getFieldValue(lead: any, field: string): any {
  if (field === 'tagAdded') return lead.tags?.[lead.tags?.length - 1] || '';
  return lead[field];
}

function evaluateConditionLocal(fieldValue: any, operator: string, value: any, lead: any): boolean {
  if (operator === 'has-tag') return (lead.tags || []).includes(String(value));
  if (operator === 'not-has-tag') return !(lead.tags || []).includes(String(value));

  switch (operator) {
    case 'equals': return String(fieldValue).toLowerCase() === String(value).toLowerCase();
    case 'not-equals': return String(fieldValue).toLowerCase() !== String(value).toLowerCase();
    case 'contains': return String(fieldValue).toLowerCase().includes(String(value).toLowerCase());
    case 'in': return Array.isArray(value) && value.includes(String(fieldValue));
    case 'not-in': return !Array.isArray(value) || !value.includes(String(fieldValue));
    case 'greater-than': return Number(fieldValue) > Number(value);
    case 'less-than': return Number(fieldValue) < Number(value);
    default: return false;
  }
}

function replaceVars(text: string, lead: any): string {
  return text
    .replace(/\{\{firstName\}\}/g, lead.firstName || '')
    .replace(/\{\{lastName\}\}/g, lead.lastName || '')
    .replace(/\{\{email\}\}/g, lead.email || '')
    .replace(/\{\{programName\}\}/g, lead.sourceDetail || lead.programInterest || '');
}
