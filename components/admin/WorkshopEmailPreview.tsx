import { useState, useRef, useEffect } from 'react';
import { Monitor, Tablet, Smartphone, Send, Eye, EyeOff, Loader2 } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

type EmailType = 'confirmation' | 'reminder' | 'postWorkshop';
type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_WIDTHS: Record<Viewport, number> = {
  desktop: 600,
  tablet: 480,
  mobile: 320,
};

interface Props {
  emailType: EmailType;
  workshopTitle: string;
  scheduledDate: string;
  durationMinutes: number;
  meetingLink?: string;
  videoUrl?: string;
  customSubject?: string;
  customBody?: string;
  hostNames?: string;
}

export default function WorkshopEmailPreview({
  emailType,
  workshopTitle,
  scheduledDate,
  durationMinutes,
  meetingLink,
  videoUrl,
  customSubject,
  customBody,
  hostNames,
}: Props) {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewSubject, setPreviewSubject] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [showTestForm, setShowTestForm] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (user?.email && !testEmail) {
      setTestEmail(user.email);
    }
  }, [user?.email, testEmail]);

  const fetchPreview = async () => {
    if (!workshopTitle || !scheduledDate) return;
    setLoading(true);
    try {
      const result = await apiRequest<{ subject: string; html: string }>('/email/workshop-preview', {
        method: 'POST',
        requireAuth: true,
        body: {
          emailType,
          workshopTitle,
          scheduledDate: new Date(scheduledDate).toISOString(),
          durationMinutes,
          meetingLink: meetingLink || undefined,
          videoUrl: videoUrl || undefined,
          customSubject: customSubject || undefined,
          customBody: customBody || undefined,
          hostNames: hostNames || undefined,
        },
      });
      setPreviewHtml(result.html);
      setPreviewSubject(result.subject);
    } catch (err: unknown) {
      console.error('Preview fetch error:', err);
      showError('Preview Failed', err instanceof Error ? err.message : 'Could not generate preview');
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePreview = () => {
    if (!isOpen) {
      fetchPreview();
    }
    setIsOpen(!isOpen);
  };

  const handleSendTest = async () => {
    if (!testEmail) return;
    setSending(true);
    try {
      await apiRequest<{ subject: string; html: string; sent: boolean }>('/email/workshop-preview', {
        method: 'POST',
        requireAuth: true,
        body: {
          emailType,
          workshopTitle,
          scheduledDate: new Date(scheduledDate).toISOString(),
          durationMinutes,
          meetingLink: meetingLink || undefined,
          videoUrl: videoUrl || undefined,
          customSubject: customSubject || undefined,
          customBody: customBody || undefined,
          hostNames: hostNames || undefined,
          sendTest: true,
          testEmail,
        },
      });
      success('Test Email Sent', `Sent to ${testEmail}`);
      setShowTestForm(false);
    } catch (err: unknown) {
      console.error('Test email error:', err);
      showError('Send Failed', err instanceof Error ? err.message : 'Could not send test email');
    } finally {
      setSending(false);
    }
  };

  // Sync iframe height to content
  useEffect(() => {
    if (!previewHtml || !iframeRef.current) return;
    const iframe = iframeRef.current;
    const onLoad = () => {
      try {
        const doc = iframe.contentDocument;
        if (doc?.body) {
          iframe.style.height = `${doc.body.scrollHeight + 40}px`;
        }
      } catch {
        // cross-origin fallback
      }
    };
    iframe.addEventListener('load', onLoad);
    return () => iframe.removeEventListener('load', onLoad);
  }, [previewHtml, viewport]);

  const viewportButtons: { key: Viewport; icon: typeof Monitor; label: string }[] = [
    { key: 'desktop', icon: Monitor, label: 'Desktop' },
    { key: 'tablet', icon: Tablet, label: 'Tablet' },
    { key: 'mobile', icon: Smartphone, label: 'Mobile' },
  ];

  return (
    <div className="mt-3 space-y-3">
      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleTogglePreview}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
        >
          {isOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {isOpen ? 'Hide Preview' : 'Preview'}
        </button>
        <button
          type="button"
          onClick={() => setShowTestForm(!showTestForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Send Test Email
        </button>
      </div>

      {/* Send test email inline form */}
      {showTestForm && (
        <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-dark-bg rounded-lg">
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="test@example.com"
            className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
          <button
            type="button"
            onClick={handleSendTest}
            disabled={sending || !testEmail}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-brand-primary text-white hover:bg-opacity-90 transition-colors disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      )}

      {/* Preview area */}
      {isOpen && (
        <div className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden">
          {/* Viewport toggle + subject line */}
          <div className="flex items-center justify-between px-4 py-2 bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-1">
              {viewportButtons.map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setViewport(key)}
                  title={label}
                  className={`p-1.5 rounded transition-colors ${
                    viewport === key
                      ? 'bg-brand-primary text-white'
                      : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-dark-bgTertiary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
            {previewSubject && (
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate ml-3">
                Subject: {previewSubject}
              </p>
            )}
            <button
              type="button"
              onClick={fetchPreview}
              disabled={loading}
              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              Refresh
            </button>
          </div>

          {/* iframe preview */}
          <div className="flex justify-center p-4 bg-gray-100 dark:bg-dark-bg" style={{ minHeight: 300 }}>
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              </div>
            ) : previewHtml ? (
              <iframe
                ref={iframeRef}
                srcDoc={previewHtml}
                sandbox="allow-same-origin"
                title="Email Preview"
                style={{
                  width: VIEWPORT_WIDTHS[viewport],
                  minHeight: 400,
                  border: '1px solid #e5e7eb',
                  borderRadius: 6,
                  background: '#fff',
                  transition: 'width 0.2s ease',
                }}
              />
            ) : (
              <p className="text-sm text-gray-400 py-16">Enter workshop details to generate a preview.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
