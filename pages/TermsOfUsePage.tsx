import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Link } from 'react-router-dom';
import {
    FileText,
    Shield,
    Mail,
    Phone,
    AlertCircle,
    Globe,
    Lock,
    Scale,
    RefreshCw,
    ExternalLink,
    UserCheck,
    CreditCard,
    MessageSquare,
    Users
} from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { promoTickerHeight } from '@/utils/promoTickerOffset';

const premiumEase = [0.22, 1, 0.36, 1];

interface SectionProps {
    id: string;
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
    delay?: number;
}

const Section: React.FC<SectionProps> = ({ id, icon, title, children, delay = 0 }) => (
    <MotionInView
        id={id}
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ margin: "-50px" }}
        transition={{ duration: 0.6, delay, ease: premiumEase }}
        className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
    >
        <div className="flex items-start gap-4 mb-6">
            <div className="w-12 h-12 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl flex items-center justify-center flex-shrink-0">
                {icon}
            </div>
            <h2 className="text-xl md:text-2xl font-serif font-bold text-brand-text dark:text-dark-text pt-2">
                {title}
            </h2>
        </div>
        <div className="text-brand-textLight dark:text-dark-textLight leading-relaxed space-y-4 pl-16">
            {children}
        </div>
    </MotionInView>
);

const TABLE_OF_CONTENTS = [
    { id: 'agreement', label: 'User Agreement', icon: FileText },
    { id: 'privacy', label: 'Privacy', icon: Lock },
    { id: 'communications', label: 'Electronic Communications', icon: MessageSquare },
    { id: 'account', label: 'Your Account', icon: UserCheck },
    { id: 'refund', label: 'Cancellation/Refund Policy', icon: CreditCard },
    { id: 'third-party', label: 'Third Party Sites', icon: ExternalLink },
    { id: 'intellectual-property', label: 'Intellectual Property', icon: Shield },
    { id: 'communication-services', label: 'Communication Services', icon: Users },
    { id: 'international', label: 'International Users', icon: Globe },
    { id: 'indemnification', label: 'Indemnification', icon: Scale },
    { id: 'liability', label: 'Liability Disclaimer', icon: AlertCircle },
    { id: 'termination', label: 'Termination', icon: RefreshCw },
];

const TermsOfUsePage: React.FC = () => {
    // Use dynamic site settings with fallback to constants
    const { settings } = useSiteSettings();
    const contactEmail = settings?.contact?.email || CONTACT_INFO.email;
    const contactPhone = settings?.contact?.phone || CONTACT_INFO.phone;

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            const offset = 100 + promoTickerHeight();
            const elementPosition = element.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - offset;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
            <PageHero
                title="Terms of Use"
                subtitle="Legal"
                description="Please read these terms carefully before using our website and services."
                breadcrumbs={[{ label: 'Terms of Use', href: '/terms-of-use' }]}
                height="small"
            />

            {/* Intro Section */}
            <section className="py-12 px-4">
                <div className="max-w-4xl mx-auto">
                    <AnimatedSection>
                        <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-2xl p-6 md:p-8 border border-brand-primary/10">
                            <div className="flex items-start gap-4">
                                <FileText className="w-8 h-8 text-brand-primary flex-shrink-0 mt-1" />
                                <div>
                                    <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-2">
                                        Agreement Between User and atlifeline.org
                                    </h2>
                                    <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                                        Welcome to atlifeline.org. The atlifeline.org website (the "Site") is comprised of various web pages operated by Lifeline Wellness Institute. atlifeline.org is offered to you conditioned on your acceptance without modification of the terms, conditions, and notices contained herein (the "Terms"). Your use of atlifeline.org constitutes your agreement to all such Terms. Please read these terms carefully, and keep a copy of them for your reference.
                                    </p>
                                    <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed mt-4">
                                        atlifeline.org is an E-commerce and Information Site about our programs and our products.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </AnimatedSection>
                </div>
            </section>

            {/* Table of Contents - Desktop Sidebar + Mobile */}
            <section className="px-4 pb-8">
                <div className="max-w-6xl mx-auto">
                    <div className="lg:hidden">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-brand-primary/5 dark:border-dark-border mb-8"
                        >
                            <h3 className="text-sm font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-4">
                                Quick Navigation
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {TABLE_OF_CONTENTS.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => scrollToSection(item.id)}
                                        className="text-left text-sm text-brand-primary hover:text-brand-primaryDark dark:text-dark-primary dark:hover:text-dark-primaryLight transition-colors py-1"
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* Main Content */}
            <section className="px-4 pb-24">
                <div className="max-w-6xl mx-auto">
                    <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                        {/* Sticky Sidebar - Desktop */}
                        <div className="hidden lg:block lg:col-span-3">
                            <div className="sticky top-24" style={{ top: 'calc(6rem + var(--promo-ticker-h, 0px))' }}>
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                                >
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-4">
                                        Contents
                                    </h3>
                                    <nav className="space-y-1">
                                        {TABLE_OF_CONTENTS.map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => scrollToSection(item.id)}
                                                className="w-full text-left flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-primary dark:hover:text-dark-primary transition-colors py-2 px-3 rounded-lg hover:bg-brand-primaryLight/30 dark:hover:bg-dark-primaryLight/20"
                                            >
                                                <item.icon size={14} className="flex-shrink-0" />
                                                <span className="truncate">{item.label}</span>
                                            </button>
                                        ))}
                                    </nav>
                                </motion.div>
                            </div>
                        </div>

                        {/* Content Sections */}
                        <div className="lg:col-span-9 space-y-6">
                            <Section id="agreement" icon={<FileText className="w-6 h-6 text-brand-primary" />} title="User Agreement">
                                <p>
                                    Welcome to atlifeline.org. The atlifeline.org website (the "Site") is comprised of various web pages operated by Lifeline Wellness Institute. atlifeline.org is offered to you conditioned on your acceptance without modification of the terms, conditions, and notices contained herein (the "Terms").
                                </p>
                                <p>
                                    Your use of atlifeline.org constitutes your agreement to all such Terms. Please read these terms carefully, and keep a copy of them for your reference. atlifeline.org is an E-commerce and Information Site about our programs and our products.
                                </p>
                            </Section>

                            <Section id="privacy" icon={<Lock className="w-6 h-6 text-brand-primary" />} title="Privacy" delay={0.05}>
                                <p>
                                    Your use of atlifeline.org is subject to Lifeline Wellness Institute Privacy Policy. Please review our Privacy Policy, which also governs the Site and informs users of our data collection practices.
                                </p>
                            </Section>

                            <Section id="communications" icon={<MessageSquare className="w-6 h-6 text-brand-primary" />} title="Electronic Communications" delay={0.1}>
                                <p>
                                    Visiting atlifeline.org or sending emails to Lifeline Wellness Institute constitutes electronic communications. You consent to receive electronic communications and you agree that all agreements, notices, disclosures and other communications that we provide to you electronically, via email and on the Site, satisfy any legal requirement that such communications be in writing.
                                </p>
                            </Section>

                            <Section id="account" icon={<UserCheck className="w-6 h-6 text-brand-primary" />} title="Your Account" delay={0.15}>
                                <p>
                                    If you use this site, you are responsible for maintaining the confidentiality of your account and password and for restricting access to your computer, and you agree to accept responsibility for all activities that occur under your account or password. You may not assign or otherwise transfer your account to any other person or entity.
                                </p>
                                <p>
                                    You acknowledge that Lifeline Wellness Institute is not responsible for third party access to your account that results from theft or misappropriation of your account. Lifeline Wellness Institute and its associates reserve the right to refuse or cancel service, terminate accounts, or remove or edit content at our sole discretion.
                                </p>
                                <p>
                                    Lifeline Wellness Institute does not knowingly collect, either online or offline, personal information from persons under the age of thirteen. If you are under 18, you may use atlifeline.org only with permission of a parent or guardian.
                                </p>
                            </Section>

                            <Section id="refund" icon={<CreditCard className="w-6 h-6 text-brand-primary" />} title="Cancellation/Refund Policy" delay={0.2}>
                                <p className="font-medium text-brand-text dark:text-dark-text">
                                    Rely on Lifeline Wellness Institute for a 100% Satisfaction Guarantee
                                </p>
                                <p>
                                    You may return any item purchased from Lifeline Wellness Institute if it arrived damaged within thirty (30) days of purchase. For online orders, the product ship date is the date of purchase. You will receive a full refund for unopened items in the original form of payment.
                                </p>
                                <p>
                                    You may bring returns in person to our facility or you may mail the product and receipt to:
                                </p>
                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4 mt-2">
                                    <p className="font-medium text-brand-text dark:text-dark-text">Lifeline Wellness Institute</p>
                                    <p>407 N Hebard St</p>
                                    <p>Knoxville, IL 61448</p>
                                </div>
                                <p>
                                    Shipping and handling charges are non-refundable. For returns via mail, you must carefully package the product, you are responsible for the cost of return shipping, and we must physically receive the return within the 30 day period. Lifeline Wellness Institute reserves the right, at its sole discretion, to reject any return that does not comply with these requirements.
                                </p>
                                <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl p-4 mt-2">
                                    <p className="text-brand-text dark:text-dark-text">
                                        <span className="font-medium">Still have questions?</span> Our professional staff is ready to help you. Please call Customer Service at <span className="font-medium">+1-309-289-2150</span>, Monday - Friday 9:00 AM - 5:00 PM Central Time.
                                    </p>
                                </div>
                            </Section>

                            <Section id="third-party" icon={<ExternalLink className="w-6 h-6 text-brand-primary" />} title="Links to Third Party Sites/Third Party Services" delay={0.25}>
                                <p>
                                    atlifeline.org may contain links to other websites ("Linked Sites"). The Linked Sites are not under the control of Lifeline Wellness Institute and Lifeline Wellness Institute is not responsible for the contents of any Linked Site, including without limitation any link contained in a Linked Site, or any changes or updates to a Linked Site.
                                </p>
                                <p>
                                    Lifeline Wellness Institute is providing these links to you only as a convenience, and the inclusion of any link does not imply endorsement by Lifeline Wellness Institute of the site or any association with its operators.
                                </p>
                                <p>
                                    Certain services made available via atlifeline.org are delivered by third party sites and organizations. By using any product, service or functionality originating from the atlifeline.org domain, you hereby acknowledge and consent that Lifeline Wellness Institute may share such information and data with any third party with whom Lifeline Wellness Institute has a contractual relationship to provide the requested product, service or functionality on behalf of atlifeline.org users and customers.
                                </p>
                            </Section>

                            <Section id="intellectual-property" icon={<Shield className="w-6 h-6 text-brand-primary" />} title="No Unlawful or Prohibited Use/Intellectual Property" delay={0.3}>
                                <p>
                                    You are granted a non-exclusive, non-transferable, revocable license to access and use atlifeline.org strictly in accordance with these terms of use. As a condition of your use of the Site, you warrant to Lifeline Wellness Institute that you will not use the Site for any purpose that is unlawful or prohibited by these Terms.
                                </p>
                                <p>
                                    You may not use the Site in any manner which could damage, disable, overburden, or impair the Site or interfere with any other party's use and enjoyment of the Site. You may not obtain or attempt to obtain any materials or information through any means not intentionally made available or provided for through the Site.
                                </p>
                                <p>
                                    All content included as part of the Service, such as text, graphics, logos, images, as well as the compilation thereof, and any software used on the Site, is the property of Lifeline Wellness Institute or its suppliers and protected by copyright and other laws that protect intellectual property and proprietary rights.
                                </p>
                                <p>
                                    You agree to observe and abide by all copyright and other proprietary notices, legends or other restrictions contained in any such content and will not make any changes thereto. You will not modify, publish, transmit, reverse engineer, participate in the transfer or sale, create derivative works, or in any way exploit any of the content, in whole or in part, found on the Site.
                                </p>
                                <p>
                                    Lifeline Wellness Institute content is not for resale. Your use of the Site does not entitle you to make any unauthorized use of any protected content, and in particular you will not delete or alter any proprietary rights or attribution notices in any content. You will use protected content solely for your personal use, and will make no other use of the content without the express written permission of Lifeline Wellness Institute and the copyright owner.
                                </p>
                                <p>
                                    You agree that you do not acquire any ownership rights in any protected content. We do not grant you any licenses, express or implied, to the intellectual property of Lifeline Wellness Institute or our licensors except as expressly authorized by these Terms.
                                </p>
                            </Section>

                            <Section id="communication-services" icon={<Users className="w-6 h-6 text-brand-primary" />} title="Use of Communication Services" delay={0.35}>
                                <p>
                                    By way of example, and not as a limitation, you agree that when using a Communication Service, you will not:
                                </p>
                                <ul className="list-disc pl-5 space-y-2 mt-2">
                                    <li>Defame, abuse, harass, stalk, threaten or otherwise violate the legal rights (such as rights of privacy and publicity) of others</li>
                                    <li>Publish, post, upload, distribute or disseminate any inappropriate, profane, defamatory, infringing, obscene, indecent or unlawful topic, name, material or information</li>
                                    <li>Upload files that contain software or other material protected by intellectual property laws unless you own or control the rights thereto or have received all necessary consents</li>
                                    <li>Upload files that contain viruses, corrupted files, or any other similar software or programs that may damage the operation of another's computer</li>
                                    <li>Advertise or offer to sell or buy any goods or services for any business purpose, unless such Communication Service specifically allows such messages</li>
                                    <li>Conduct or forward surveys, contests, pyramid schemes or chain letters</li>
                                    <li>Download any file posted by another user of a Communication Service that you know, or reasonably should know, cannot be legally distributed in such manner</li>
                                    <li>Falsify or delete any author attributions, legal or other proper notices or proprietary designations or labels of the origin or source of software or other material</li>
                                    <li>Restrict or inhibit any other user from using and enjoying the Communication Services</li>
                                    <li>Violate any code of conduct or other guidelines which may be applicable for any particular Communication Service</li>
                                    <li>Harvest or otherwise collect information about others, including email addresses, without their consent</li>
                                    <li>Violate any applicable laws or regulations</li>
                                </ul>
                                <p className="mt-4">
                                    Lifeline Wellness Institute has no obligation to monitor the Communication Services. However, Lifeline Wellness Institute reserves the right to review materials posted to a Communication Service and to remove any materials in its sole discretion. Lifeline Wellness Institute reserves the right to terminate your access to any or all of the Communication Services at any time without notice for any reason whatsoever.
                                </p>
                                <p>
                                    Lifeline Wellness Institute reserves the right at all times to disclose any information as necessary to satisfy any applicable law, regulation, legal process or governmental request, or to edit, refuse to post or to remove any information or materials, in whole or in part, at Lifeline Wellness Institute's sole discretion.
                                </p>
                                <p>
                                    Always use caution when giving out any personally identifying information about yourself or your children in any Communication Service. Lifeline Wellness Institute does not control or endorse the content, messages or information found in any Communication Service and, therefore, Lifeline Wellness Institute specifically disclaims any liability with regard to the Communication Services and any actions resulting from your participation in any Communication Service. Managers and hosts are not authorized Lifeline Wellness Institute spokespersons, and their views do not necessarily reflect those of Lifeline Wellness Institute.
                                </p>
                                <p>
                                    Materials uploaded to a Communication Service may be subject to posted limitations on usage, reproduction and/or dissemination. You are responsible for adhering to such limitations if you upload the materials.
                                </p>
                            </Section>

                            <Section id="submissions" icon={<FileText className="w-6 h-6 text-brand-primary" />} title="Materials Provided to Lifeline Wellness Institute" delay={0.4}>
                                <p>
                                    Lifeline Wellness Institute does not claim ownership of the materials you provide to atlifeline.org (including feedback and suggestions) or post, upload, input or submit to any Lifeline Wellness Institute Site or our associated services (collectively "Submissions").
                                </p>
                                <p>
                                    However, by posting, uploading, inputting, providing or submitting your Submission you are granting Lifeline Wellness Institute, our affiliated companies and necessary sublicensees permission to use your Submission in connection with the operation of their Internet businesses including, without limitation, the rights to: copy, distribute, transmit, publicly display, publicly perform, reproduce, edit, translate and reformat your Submission; and to publish your name in connection with your Submission.
                                </p>
                                <p>
                                    No compensation will be paid with respect to the use of your Submission, as provided herein. Lifeline Wellness Institute is under no obligation to post or use any Submission you may provide and may remove any Submission at any time in Lifeline Wellness Institute's sole discretion.
                                </p>
                                <p>
                                    By posting, uploading, inputting, providing or submitting your Submission you warrant and represent that you own or otherwise control all of the rights to your Submission as described in this section including, without limitation, all the rights necessary for you to provide, post, upload, input or submit the Submissions.
                                </p>
                            </Section>

                            <Section id="third-party-accounts" icon={<Users className="w-6 h-6 text-brand-primary" />} title="Third Party Accounts" delay={0.45}>
                                <p>
                                    You will be able to connect your Lifeline Wellness Institute account to third party accounts. By connecting your Lifeline Wellness Institute account to your third party account, you acknowledge and agree that you are consenting to the continuous release of information about you to others (in accordance with your privacy settings on those third party sites). If you do not want information about you to be shared in this manner, do not use this feature.
                                </p>
                            </Section>

                            <Section id="international" icon={<Globe className="w-6 h-6 text-brand-primary" />} title="International Users" delay={0.5}>
                                <p>
                                    The Service is controlled, operated and administered by Lifeline Wellness Institute from our offices within the USA. If you access the Service from a location outside the USA, you are responsible for compliance with all local laws. You agree that you will not use the Lifeline Wellness Institute Content accessed through atlifeline.org in any country or in any manner prohibited by any applicable laws, restrictions or regulations.
                                </p>
                            </Section>

                            <Section id="indemnification" icon={<Scale className="w-6 h-6 text-brand-primary" />} title="Indemnification" delay={0.55}>
                                <p>
                                    You agree to indemnify, defend and hold harmless Lifeline Wellness Institute, its officers, directors, employees, agents and third parties, for any losses, costs, liabilities and expenses (including reasonable attorneys' fees) relating to or arising out of your use of or inability to use the Site or services, any user postings made by you, your violation of any terms of this Agreement or your violation of any rights of a third party, or your violation of any applicable laws, rules or regulations.
                                </p>
                                <p>
                                    Lifeline Wellness Institute reserves the right, at its own cost, to assume the exclusive defense and control of any matter otherwise subject to indemnification by you, in which event you will fully cooperate with Lifeline Wellness Institute in asserting any available defenses.
                                </p>
                            </Section>

                            <Section id="liability" icon={<AlertCircle className="w-6 h-6 text-brand-primary" />} title="Liability Disclaimer" delay={0.6}>
                                <div className="bg-brand-secondary/10 dark:bg-dark-secondary/10 rounded-xl p-5 border border-brand-secondary/20">
                                    <p className="uppercase text-sm font-medium text-brand-text dark:text-dark-text mb-3">
                                        IMPORTANT NOTICE
                                    </p>
                                    <p className="text-sm">
                                        THE INFORMATION, SOFTWARE, PRODUCTS, AND SERVICES INCLUDED IN OR AVAILABLE THROUGH THE SITE MAY INCLUDE INACCURACIES OR TYPOGRAPHICAL ERRORS. CHANGES ARE PERIODICALLY ADDED TO THE INFORMATION HEREIN. LIFELINE WELLNESS INSTITUTE AND/OR ITS SUPPLIERS MAY MAKE IMPROVEMENTS AND/OR CHANGES IN THE SITE AT ANY TIME.
                                    </p>
                                    <p className="text-sm mt-3">
                                        LIFELINE WELLNESS INSTITUTE AND/OR ITS SUPPLIERS MAKE NO REPRESENTATIONS ABOUT THE SUITABILITY, RELIABILITY, AVAILABILITY, TIMELINESS, AND ACCURACY OF THE INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS CONTAINED ON THE SITE FOR ANY PURPOSE. TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, ALL SUCH INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS ARE PROVIDED "AS IS" WITHOUT WARRANTY OR CONDITION OF ANY KIND.
                                    </p>
                                    <p className="text-sm mt-3">
                                        LIFELINE WELLNESS INSTITUTE AND/OR ITS SUPPLIERS HEREBY DISCLAIM ALL WARRANTIES AND CONDITIONS WITH REGARD TO THIS INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS, INCLUDING ALL IMPLIED WARRANTIES OR CONDITIONS OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT.
                                    </p>
                                    <p className="text-sm mt-3">
                                        TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL LIFELINE WELLNESS INSTITUTE AND/OR ITS SUPPLIERS BE LIABLE FOR ANY DIRECT, INDIRECT, PUNITIVE, INCIDENTAL, SPECIAL, CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER INCLUDING, WITHOUT LIMITATION, DAMAGES FOR LOSS OF USE, DATA OR PROFITS, ARISING OUT OF OR IN ANY WAY CONNECTED WITH THE USE OR PERFORMANCE OF THE SITE, WITH THE DELAY OR INABILITY TO USE THE SITE OR RELATED SERVICES, THE PROVISION OF OR FAILURE TO PROVIDE SERVICES, OR FOR ANY INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS OBTAINED THROUGH THE SITE, OR OTHERWISE ARISING OUT OF THE USE OF THE SITE, WHETHER BASED ON CONTRACT, TORT, NEGLIGENCE, STRICT LIABILITY OR OTHERWISE, EVEN IF LIFELINE WELLNESS INSTITUTE OR ANY OF ITS SUPPLIERS HAS BEEN ADVISED OF THE POSSIBILITY OF DAMAGES.
                                    </p>
                                    <p className="text-sm mt-3">
                                        BECAUSE SOME STATES/JURISDICTIONS DO NOT ALLOW THE EXCLUSION OR LIMITATION OF LIABILITY FOR CONSEQUENTIAL OR INCIDENTAL DAMAGES, THE ABOVE LIMITATION MAY NOT APPLY TO YOU. IF YOU ARE DISSATISFIED WITH ANY PORTION OF THE SITE, OR WITH ANY OF THESE TERMS OF USE, YOUR SOLE AND EXCLUSIVE REMEDY IS TO DISCONTINUE USING THE SITE.
                                    </p>
                                </div>
                            </Section>

                            <Section id="termination" icon={<RefreshCw className="w-6 h-6 text-brand-primary" />} title="Termination/Access Restriction" delay={0.65}>
                                <p>
                                    Lifeline Wellness Institute reserves the right, in its sole discretion, to terminate your access to the Site and the related services or any portion thereof at any time, without notice.
                                </p>
                                <p>
                                    To the maximum extent permitted by law, this agreement is governed by the laws of the State of Illinois and you hereby consent to the exclusive jurisdiction and venue of courts in Illinois in all disputes arising out of or relating to the use of the Site.
                                </p>
                                <p>
                                    Use of the Site is unauthorized in any jurisdiction that does not give effect to all provisions of these Terms, including, without limitation, this section. You agree that no joint venture, partnership, employment, or agency relationship exists between you and Lifeline Wellness Institute as a result of this agreement or use of the Site.
                                </p>
                                <p>
                                    Lifeline Wellness Institute's performance of this agreement is subject to existing laws and legal process, and nothing contained in this agreement is in derogation of Lifeline Wellness Institute's right to comply with governmental, court and law enforcement requests or requirements relating to your use of the Site or information provided to or gathered by Lifeline Wellness Institute with respect to such use.
                                </p>
                                <p>
                                    If any part of this agreement is determined to be invalid or unenforceable pursuant to applicable law including, but not limited to, the warranty disclaimers and liability limitations set forth above, then the invalid or unenforceable provision will be deemed superseded by a valid, enforceable provision that most closely matches the intent of the original provision and the remainder of the agreement shall continue in effect.
                                </p>
                                <p>
                                    Unless otherwise specified herein, this agreement constitutes the entire agreement between the user and Lifeline Wellness Institute with respect to the Site and it supersedes all prior or contemporaneous communications and proposals, whether electronic, oral or written, between the user and Lifeline Wellness Institute with respect to the Site.
                                </p>
                                <p>
                                    A printed version of this agreement and of any notice given in electronic form shall be admissible in judicial or administrative proceedings based upon or relating to this agreement to the same extent and subject to the same conditions as other business documents and records originally generated and maintained in printed form. It is the express wish to the parties that this agreement and all related documents be written in English.
                                </p>
                            </Section>

                            <Section id="changes" icon={<RefreshCw className="w-6 h-6 text-brand-primary" />} title="Changes to Terms" delay={0.7}>
                                <p>
                                    Lifeline Wellness Institute reserves the right, in its sole discretion, to change the Terms under which atlifeline.org is offered. The most current version of the Terms will supersede all previous versions. Lifeline Wellness Institute encourages you to periodically review the Terms to stay informed of our updates.
                                </p>
                            </Section>

                            {/* Contact Section */}
                            <MotionInView
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.75, ease: premiumEase }}
                                className="bg-gradient-to-br from-brand-primary to-brand-accent rounded-2xl p-8 text-white"
                            >
                                <h2 className="text-2xl font-serif font-bold mb-4">Contact Us</h2>
                                <p className="text-white/80 mb-6">
                                    Lifeline Wellness Institute welcomes your questions or comments regarding the Terms:
                                </p>
                                <div className="space-y-4">
                                    <a
                                        href={`mailto:${contactEmail}`}
                                        className="flex items-center gap-3 text-white hover:text-white/80 transition-colors"
                                    >
                                        <div className="w-10 h-10 bg-white/20 rounded-full flex flex-shrink-0 items-center justify-center">
                                            <Mail size={18} />
                                        </div>
                                        <span>{contactEmail.split('@')[0]}<wbr />@{contactEmail.split('@')[1]}</span>
                                    </a>
                                    <a
                                        href={`tel:${contactPhone}`}
                                        className="flex items-center gap-3 text-white hover:text-white/80 transition-colors"
                                    >
                                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                                            <Phone size={18} />
                                        </div>
                                        <span>{contactPhone}</span>
                                    </a>
                                </div>
                                <div className="mt-8 pt-6 border-t border-white/20">
                                    <Link
                                        to="/contact"
                                        className="inline-flex items-center gap-2 bg-white text-brand-primary px-6 py-3 rounded-full font-semibold hover:bg-white/90 transition-all"
                                    >
                                        Contact Us
                                    </Link>
                                </div>
                            </MotionInView>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default TermsOfUsePage;
