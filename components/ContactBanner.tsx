import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnimatedText, premiumEase } from './AnimatedText';
import MotionInView from './MotionInView';
import '@/styles/home.css';

const ContactBanner: React.FC = () => (
    <section className="begin on-dark">
        <div>
            <h3 className="display"><AnimatedText text="Not sure where to begin?" /></h3>
            <MotionInView
                as="p"
                className="lede"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.9, ease: premiumEase }}
            >
                Fill out the form and a Care Partner will help guide your first step toward measurable transformation.
            </MotionInView>
            <Link to="/contact" className="btn btn--light">Talk to Us <ArrowRight size={20} aria-hidden="true" /></Link>
        </div>
    </section>
);

export default ContactBanner;
