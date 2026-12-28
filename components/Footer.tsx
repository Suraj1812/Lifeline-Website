import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Instagram, Facebook, Youtube, Linkedin } from 'lucide-react';
import { CONTACT_INFO } from '../constants';
import GoogleTranslate from './GoogleTranslate';
import DonationBox from './DonationBox';
import FooterLinks from './FooterLinks';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { useAuth } from '@/contexts/AuthContext';
import { trackNavLinkClicked } from '@/services/analytics/engagement';
import { blogWebsiteEnabled } from '@/services/blogPublicApi';

interface FooterProps {
   /** The public website's footer (styles/site.css): contact details under the logo, as links. The blog's stays as it was. */
   isMainSite?: boolean;
}

const Footer: React.FC<FooterProps> = ({ isMainSite = false }) => {
   const { t } = useTranslation();
   const { pathname } = useLocation();
   const { user } = useAuth();
   const isAuthed = !!user;

   // Hide donation box on admin/POS/account/checkout/donate flows — it's a public-page widget.
   const showDonationBox =
      !pathname.startsWith('/admin') &&
      !pathname.startsWith('/pos') &&
      !pathname.startsWith('/account') &&
      !pathname.startsWith('/checkout') &&
      !pathname.startsWith('/donate') &&
      !pathname.startsWith('/book/') &&
      !pathname.startsWith('/cp/') &&
      !pathname.startsWith('/cp-crm/');

   // Use dynamic site settings with fallback to constants
   const { settings } = useSiteSettings();

   // Get contact info from settings or fall back to constants
   const contactInfo = useMemo(() => {
      if (settings?.contact) {
         return {
            phone: settings.contact.phone || CONTACT_INFO.phone,
            email: settings.contact.email || CONTACT_INFO.email,
         };
      }
      return CONTACT_INFO;
   }, [settings]);

   // Get social links from settings or use defaults
   const socialLinks = useMemo(() => {
      if (settings?.social) {
         const links = [];
         if (settings.social.facebook) {
            links.push({ name: 'Facebook', icon: Facebook, href: settings.social.facebook });
         }
         if (settings.social.instagram) {
            links.push({ name: 'Instagram', icon: Instagram, href: settings.social.instagram });
         }
         if (settings.social.youtube) {
            links.push({ name: 'YouTube', icon: Youtube, href: settings.social.youtube });
         }
         if (settings.social.linkedin) {
            links.push({ name: 'LinkedIn', icon: Linkedin, href: settings.social.linkedin });
         }
         if (links.length > 0) return links;
      }
      // Default social links
      return [
         { name: 'Facebook', icon: Facebook, href: 'https://www.facebook.com/LifelineWellnessInstitute?ref=embed_page' },
         { name: 'Instagram', icon: Instagram, href: 'https://www.instagram.com/lifelinewellnessinstitute/?igsh=MXBtbnNuNDIoN2Vhag%3D%3D#' },
         { name: 'YouTube', icon: Youtube, href: 'https://www.youtube.com/@lifelinewellnessinstitute' },
      ];
   }, [settings]);

   const atHomePrograms = [
      { name: t('footer.kyhProgram'), to: '/programs/kyh' },
      { name: t('footer.tyhProgram'), to: '/programs/tyh' },
      { name: t('footer.syhProgram'), to: '/programs/syh' },
      { name: t('footer.dyhProgram'), to: '/programs/dyh' },
   ];

   const residentialPrograms = [
      { name: t('footer.tyhResidential'), to: '/programs/tyh-residential' },
      { name: t('footer.cancerWellness'), to: '/programs/cancer-wellness' },
      { name: t('footer.lifeRefresh'), to: '/programs/life-refresh' },
      { name: t('footer.fourDayBoost'), to: '/programs/4-day-boost' },
   ];

   const resourceLinks = [
      ...(blogWebsiteEnabled ? [{ name: 'Blogs', to: '/blog' }] : []),
      { name: t('nav.howItWorks'), to: '/how-it-works' },
      { name: t('nav.testimonials'), to: '/testimonials' },
      { name: t('footer.wellnessLibrary'), to: '/laws-of-nature' },
      { name: t('footer.shippingReturns'), to: '/shipping-returns' },
   ];

   const companyLinks = [
      { name: t('nav.aboutUs'), to: '/about' },
      { name: t('nav.ourFacilities'), to: '/facilities' },
      { name: t('footer.becomePartner'), to: '/care-partners' },
      { name: t('nav.contact'), to: '/contact' },
   ];

   return (
      <footer className="bg-brand-text text-white pt-20 pb-8 px-4 rounded-t-[3rem] mt-10">
         <div className="max-w-7xl mx-auto">

            {/* Main Footer Content */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">

               {/* Brand */}
               <div className="lg:col-span-4">
                  <div className="flex items-center gap-2 mb-6">
                     <img
                        src="/logo.png"
                        alt="Lifeline Wellness Institute"
                        className="h-12 w-auto object-contain"
                     />
                  </div>
                  <p className="text-white/60 mb-6 max-w-sm leading-relaxed">
                     {t('footer.description')}
                  </p>
                  {isMainSite && (
                     <div className="foot-contact">
                        <a href={`tel:${contactInfo.phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden="true" />{contactInfo.phone}</a>
                        <a href={`mailto:${contactInfo.email}`}><Mail size={17} aria-hidden="true" />{contactInfo.email}</a>
                     </div>
                  )}
                  <div className="flex gap-3">
                     <Link to="/app">
                        <motion.div
                           whileHover={{ scale: 1.05 }}
                           className="bg-brand-primary hover:bg-brand-accent text-white px-5 py-2.5 rounded-full font-semibold text-sm transition-all"
                        >
                           {t('footer.getStarted')}
                        </motion.div>
                     </Link>
                     <Link to="/contact">
                        <motion.div
                           whileHover={{ scale: 1.05 }}
                           className="border border-white/20 hover:bg-white/10 px-5 py-2.5 rounded-full font-semibold text-sm transition-all"
                        >
                           {t('footer.contactUs')}
                        </motion.div>
                     </Link>
                  </div>

                  {/* Social Media Icons */}
                  <div className="flex gap-3 mt-6">
                     {socialLinks.map((social) => (
                        <motion.a
                           key={social.name}
                           href={social.href}
                           target="_blank"
                           rel="noopener noreferrer"
                           whileHover={{ scale: 1.1, y: -2 }}
                           whileTap={{ scale: 0.95 }}
                           className="w-10 h-10 rounded-full bg-white/10 hover:bg-brand-primary flex items-center justify-center transition-colors"
                           aria-label={social.name}
                        >
                           <social.icon size={18} />
                        </motion.a>
                     ))}
                  </div>
               </div>

               {/* At Home Programs */}
               <div className="lg:col-span-2">
                  <FooterLinks title={t('footer.atHomePrograms')} links={atHomePrograms} canFold={isMainSite} />
               </div>

               {/* Residential Programs */}
               <div className="lg:col-span-2">
                  <FooterLinks title={t('footer.residentialPrograms')} links={residentialPrograms} canFold={isMainSite} />
               </div>

               {/* Resources */}
               <div className="lg:col-span-2">
                  <FooterLinks title={t('footer.resources')} links={resourceLinks} canFold={isMainSite} />
               </div>

               {/* Company */}
               <div className="lg:col-span-2">
                  <FooterLinks title={t('footer.company')} links={companyLinks} canFold={isMainSite} listClassName="space-y-3 mb-6" />

                  {/* Contact Info */}
                  {!isMainSite && (
                     <div className="space-y-2 text-sm text-white/50">
                        <div className="flex items-center gap-2">
                           <Phone size={14} />
                           <span>{contactInfo.phone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                           <Mail size={14} />
                           <span className="break-all text-xs">{contactInfo.email}</span>
                        </div>
                     </div>
                  )}
               </div>
            </div>

            {/* Donation Box (public pages only) */}
            {showDonationBox && <DonationBox />}

            {/* Language Selector */}
            <div className="py-6 border-b border-white/10">
               <GoogleTranslate variant="footer" hasFlags={isMainSite} />
            </div>

            {/* Bottom Bar */}
            <div className="pt-6 flex flex-col md:flex-row items-center justify-between gap-6">
               <p className="text-white/30 text-sm text-center md:text-left">
                  {t('footer.copyright', { year: new Date().getFullYear() })} <span className="text-white/20">v2.3.145</span>
               </p>

               <div className="flex flex-wrap justify-center gap-6 text-sm text-white/50">
                  <Link to="/privacy-policy" className="hover:text-white transition-colors">{t('footer.privacyPolicy')}</Link>
                  <Link to="/terms-of-use" className="hover:text-white transition-colors">{t('footer.termsOfUse')}</Link>
                  <Link to="/admin/login" className="hover:text-white transition-colors text-white/30">Admin</Link>
               </div>
            </div>

            {/* Disclaimer */}
            <p className="text-center text-white/20 text-xs mt-8 max-w-3xl mx-auto leading-relaxed">
               {t('footer.disclaimerText')}
            </p>
         </div>
      </footer>
   );
};

export default Footer;
