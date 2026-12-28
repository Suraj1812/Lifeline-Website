/**
 * Global Settings Page
 *
 * Manage site-wide settings: branding (logos), contact info, social links, SEO defaults.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Save,
  Loader,
  Settings,
  Image,
  Phone,
  Mail,
  MapPin,
  Clock,
  Globe,
  Facebook,
  Instagram,
  Youtube,
  Linkedin,
  Twitter,
  Search,
  AlertCircle,
  CheckCircle,
  Sparkles,
} from 'lucide-react';
import { siteSettingsApi } from '@/services/firestoreSiteContent';
import { SiteSettings, BrandingSettings, ContactSettings, SocialSettings, SEOSettings } from '@/types/siteContent';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';

type TabId = 'branding' | 'contact' | 'social' | 'seo' | 'features';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ReactNode;
}

const tabs: Tab[] = [
  { id: 'branding', label: 'Branding', icon: <Image className="w-4 h-4" /> },
  { id: 'contact', label: 'Contact', icon: <Phone className="w-4 h-4" /> },
  { id: 'social', label: 'Social', icon: <Globe className="w-4 h-4" /> },
  { id: 'seo', label: 'SEO', icon: <Search className="w-4 h-4" /> },
  { id: 'features', label: 'Features', icon: <Sparkles className="w-4 h-4" /> },
];

export default function GlobalSettingsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabId>('branding');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Form states
  const [branding, setBranding] = useState<BrandingSettings>({
    siteName: '',
    tagline: '',
    logoLight: '',
    logoDark: '',
  });
  const [contact, setContact] = useState<ContactSettings>({
    email: '',
    phone: '',
    address: { line1: '', city: '', state: '', zip: '' },
    hours: '',
  });
  const [social, setSocial] = useState<SocialSettings>({});
  const [seo, setSeo] = useState<SEOSettings>({
    defaultTitle: '',
    defaultDescription: '',
  });

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await siteSettingsApi.get();
      if (data) {
        setSettings(data);
        setBranding(data.branding || branding);
        setContact(data.contact || contact);
        setSocial(data.social || {});
        setSeo(data.seo || seo);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      showToast('Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await siteSettingsApi.update({
        branding,
        contact,
        social,
        seo,
      });
      setHasChanges(false);
      showToast('Settings saved successfully', 'success');
    } catch (error) {
      console.error('Error saving settings:', error);
      showToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateBranding = (updates: Partial<BrandingSettings>) => {
    setBranding((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const updateContact = (updates: Partial<ContactSettings>) => {
    setContact((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const updateSocial = (updates: Partial<SocialSettings>) => {
    setSocial((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const updateSeo = (updates: Partial<SEOSettings>) => {
    setSeo((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-brand-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/site-content')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Global Settings</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage site-wide branding, contact info, and SEO
            </p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !hasChanges}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-dark-border mb-6">
        <nav className="flex gap-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-brand-primary text-brand-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {activeTab === 'branding' && (
          <BrandingTab branding={branding} onChange={updateBranding} />
        )}
        {activeTab === 'contact' && (
          <ContactTab contact={contact} onChange={updateContact} />
        )}
        {activeTab === 'social' && (
          <SocialTab social={social} onChange={updateSocial} />
        )}
        {activeTab === 'seo' && (
          <SeoTab seo={seo} onChange={updateSeo} />
        )}
        {activeTab === 'features' && (
          <FeaturesTab settings={settings} />
        )}
      </motion.div>
    </div>
  );
}

// Branding Tab
function BrandingTab({
  branding,
  onChange,
}: {
  branding: BrandingSettings;
  onChange: (updates: Partial<BrandingSettings>) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Site Name & Tagline */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Site Identity</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Site Name
            </label>
            <input
              type="text"
              value={branding.siteName}
              onChange={(e) => onChange({ siteName: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Lifeline Wellness Institute"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tagline
            </label>
            <input
              type="text"
              value={branding.tagline}
              onChange={(e) => onChange({ tagline: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Transform Your Health Naturally"
            />
          </div>
        </div>
      </div>

      {/* Logos */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Logos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Light Logo (for dark backgrounds)
            </label>
            <div className="p-4 bg-gray-800 rounded-lg">
              <SingleImageUpload
                value={branding.logoLight}
                onChange={(url) => onChange({ logoLight: url || '' })}
                folder="site-content/branding"
                aspectRatio="auto"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">Used in navbar over hero sections</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Dark Logo (for light backgrounds)
            </label>
            <div className="p-4 bg-gray-100 rounded-lg">
              <SingleImageUpload
                value={branding.logoDark}
                onChange={(url) => onChange({ logoDark: url || '' })}
                folder="site-content/branding"
                aspectRatio="auto"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">Used in navbar when scrolled</p>
          </div>
        </div>
      </div>

      {/* Favicon & OG Image */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Additional Assets</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Favicon
            </label>
            <SingleImageUpload
              value={branding.favicon}
              onChange={(url) => onChange({ favicon: url })}
              folder="site-content/branding"
              aspectRatio="square"
            />
            <p className="mt-1 text-xs text-gray-500">32x32 or 64x64 PNG recommended</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Default Share Image (OG Image)
            </label>
            <SingleImageUpload
              value={branding.ogImage}
              onChange={(url) => onChange({ ogImage: url })}
              folder="site-content/branding"
              aspectRatio="video"
            />
            <p className="mt-1 text-xs text-gray-500">1200x630 recommended for social sharing</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Contact Tab
function ContactTab({
  contact,
  onChange,
}: {
  contact: ContactSettings;
  onChange: (updates: Partial<ContactSettings>) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Contact Info */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Contact Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <Mail className="w-4 h-4 inline mr-1" />
              Email
            </label>
            <input
              type="email"
              value={contact.email}
              onChange={(e) => onChange({ email: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="contact@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <Phone className="w-4 h-4 inline mr-1" />
              Phone
            </label>
            <input
              type="tel"
              value={contact.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="+1-555-555-5555"
            />
          </div>
        </div>
      </div>

      {/* Address */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          <MapPin className="w-4 h-4 inline mr-1" />
          Address
        </h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Address Line 1
            </label>
            <input
              type="text"
              value={contact.address.line1}
              onChange={(e) =>
                onChange({ address: { ...contact.address, line1: e.target.value } })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="123 Main Street"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Address Line 2 (Optional)
            </label>
            <input
              type="text"
              value={contact.address.line2 || ''}
              onChange={(e) =>
                onChange({ address: { ...contact.address, line2: e.target.value } })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Suite 100"
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                City
              </label>
              <input
                type="text"
                value={contact.address.city}
                onChange={(e) =>
                  onChange({ address: { ...contact.address, city: e.target.value } })
                }
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Knoxville"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                State
              </label>
              <input
                type="text"
                value={contact.address.state}
                onChange={(e) =>
                  onChange({ address: { ...contact.address, state: e.target.value } })
                }
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="IL"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                ZIP Code
              </label>
              <input
                type="text"
                value={contact.address.zip}
                onChange={(e) =>
                  onChange({ address: { ...contact.address, zip: e.target.value } })
                }
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="61448"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hours & Maps */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Hours & Location</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <Clock className="w-4 h-4 inline mr-1" />
              Business Hours
            </label>
            <input
              type="text"
              value={contact.hours}
              onChange={(e) => onChange({ hours: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Monday-Friday | 9 AM - 6 PM"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Google Maps Embed URL
            </label>
            <input
              type="text"
              value={contact.mapEmbedUrl || ''}
              onChange={(e) => onChange({ mapEmbedUrl: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="https://www.google.com/maps/embed?..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Directions URL
            </label>
            <input
              type="text"
              value={contact.directionsUrl || ''}
              onChange={(e) => onChange({ directionsUrl: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="https://www.google.com/maps/dir/..."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Social Tab
function SocialTab({
  social,
  onChange,
}: {
  social: SocialSettings;
  onChange: (updates: Partial<SocialSettings>) => void;
}) {
  const socialLinks = [
    { key: 'facebook', label: 'Facebook', icon: <Facebook className="w-5 h-5" />, placeholder: 'https://facebook.com/yourpage' },
    { key: 'instagram', label: 'Instagram', icon: <Instagram className="w-5 h-5" />, placeholder: 'https://instagram.com/yourhandle' },
    { key: 'youtube', label: 'YouTube', icon: <Youtube className="w-5 h-5" />, placeholder: 'https://youtube.com/@yourchannel' },
    { key: 'linkedin', label: 'LinkedIn', icon: <Linkedin className="w-5 h-5" />, placeholder: 'https://linkedin.com/company/yourcompany' },
    { key: 'twitter', label: 'Twitter/X', icon: <Twitter className="w-5 h-5" />, placeholder: 'https://twitter.com/yourhandle' },
  ] as const;

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Social Media Links</h3>
      <div className="space-y-4">
        {socialLinks.map((link) => (
          <div key={link.key} className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center bg-gray-100 dark:bg-dark-bgTertiary rounded-lg text-gray-600 dark:text-gray-400">
              {link.icon}
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {link.label}
              </label>
              <input
                type="url"
                value={social[link.key] || ''}
                onChange={(e) => onChange({ [link.key]: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder={link.placeholder}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// SEO Tab
function SeoTab({
  seo,
  onChange,
}: {
  seo: SEOSettings;
  onChange: (updates: Partial<SEOSettings>) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Default SEO Settings</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          These defaults are used when a page doesn't have specific SEO settings.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Default Page Title
            </label>
            <input
              type="text"
              value={seo.defaultTitle}
              onChange={(e) => onChange({ defaultTitle: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Lifeline Wellness Institute | Transform Your Health Naturally"
            />
            <p className="mt-1 text-xs text-gray-500">
              {seo.defaultTitle.length}/60 characters (recommended)
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Default Meta Description
            </label>
            <textarea
              value={seo.defaultDescription}
              onChange={(e) => onChange({ defaultDescription: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Discover lifestyle-based programs for lasting health transformation..."
            />
            <p className="mt-1 text-xs text-gray-500">
              {seo.defaultDescription.length}/160 characters (recommended)
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={seo.keywords?.join(', ') || ''}
              onChange={(e) =>
                onChange({
                  keywords: e.target.value
                    .split(',')
                    .map((k) => k.trim())
                    .filter(Boolean),
                })
              }
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="wellness, health transformation, natural healing"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Twitter Handle
            </label>
            <input
              type="text"
              value={seo.twitterHandle || ''}
              onChange={(e) => onChange({ twitterHandle: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="@lifelinewellness"
            />
          </div>
        </div>
      </div>

      {/* SEO Preview */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Search Preview</h3>
        <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
          <p className="text-lg text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
            {seo.defaultTitle || 'Page Title'}
          </p>
          <p className="text-sm text-green-700 dark:text-green-500 mt-1">
            https://atlifeline.org
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
            {seo.defaultDescription || 'Meta description will appear here...'}
          </p>
        </div>
      </div>
    </div>
  );
}

// Features Tab — surgical single-flag toggles. Saves immediately via
// siteSettingsApi.setFeatureFlag (dotted field path) so it can never wipe
// sibling flags like showStore. Independent of the page's main Save button.
function FeaturesTab({ settings }: { settings: SiteSettings | null }) {
  const { showToast, success: showSuccess, error: showError } = useToast();
  const [dyhPromo, setDyhPromo] = useState<boolean>(settings?.features?.dyhStorePromo ?? false);
  const [saving, setSaving] = useState(false);
  const [siteWideStories, setSiteWideStories] = useState<boolean>(settings?.features?.siteWideStories ?? false);

  const toggleSiteWideStories = async () => {
    const next = !siteWideStories;
    setSaving(true);
    setSiteWideStories(next);
    try {
      await siteSettingsApi.setFeatureFlag('siteWideStories', next);
      showSuccess(`Testimonials on program pages turned ${next ? 'on' : 'off'}`, 'Visitors see the change within 5 minutes.');
    } catch (error) {
      console.error('Error updating feature flag:', error);
      setSiteWideStories(!next); // revert on failure
      showError('The switch was not saved', 'Nothing changed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleDyhPromo = async () => {
    const next = !dyhPromo;
    setSaving(true);
    setDyhPromo(next);
    try {
      await siteSettingsApi.setFeatureFlag('dyhStorePromo', next);
      showToast(`DYH store promos ${next ? 'enabled' : 'disabled'}`, 'success');
    } catch (error) {
      console.error('Error updating feature flag:', error);
      setDyhPromo(!next); // revert on failure
      showToast('Failed to update feature flag', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Feature Flags</h3>
        <div className="flex items-center justify-between gap-4 py-2">
          <div>
            <p className="font-medium text-gray-900 dark:text-white">DYH store cross-sell promos</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Shows soft "Detox Your Health" nudges across the store journey (checkout, product pages, dashboard).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={dyhPromo}
            disabled={saving}
            onClick={toggleDyhPromo}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
              dyhPromo ? 'bg-brand-primary' : 'bg-gray-300 dark:bg-dark-border'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                dyhPromo ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
        <div className="flex items-center justify-between gap-4 py-2 mt-2 border-t border-gray-100 dark:border-dark-border">
          <div>
            <p className="font-medium text-gray-900 dark:text-white">Testimonials on every program page</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              One testimonial list for the Programs page, the health pages and a stories block above the sign-up box
              on every program page. Off: those pages behave as before. Visitors see a change within 5 minutes.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={siteWideStories}
            aria-label="Testimonials on every program page"
            disabled={saving}
            onClick={toggleSiteWideStories}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
              siteWideStories ? 'bg-brand-primary' : 'bg-gray-300 dark:bg-dark-border'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                siteWideStories ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
