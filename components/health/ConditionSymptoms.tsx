import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../MotionInView';
import {
  Flame, Activity, CircleDot, PauseCircle, Heart, Clock, AlertTriangle, Droplets,
  Scale, Droplet, TrendingUp, BarChart, Zap, BatteryLow, ShieldPlus, HeartPulse,
  ShieldCheck, Shield, Leaf, Brain, Apple, Circle, Calendar, Thermometer,
  AlertCircle, Coffee, Moon, Layers, Users, TrendingDown, Filter, Cloud
} from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import { AnimatedSection, premiumEase, staggerContainer, cardReveal } from '../AnimatedText';

// Icon mapping
const iconMap: Record<string, React.ReactNode> = {
  'flame': <Flame className="w-6 h-6" />,
  'activity': <Activity className="w-6 h-6" />,
  'circle-dot': <CircleDot className="w-6 h-6" />,
  'pause-circle': <PauseCircle className="w-6 h-6" />,
  'heart': <Heart className="w-6 h-6" />,
  'clock': <Clock className="w-6 h-6" />,
  'alert-triangle': <AlertTriangle className="w-6 h-6" />,
  'droplets': <Droplets className="w-6 h-6" />,
  'scale': <Scale className="w-6 h-6" />,
  'droplet': <Droplet className="w-6 h-6" />,
  'trending-up': <TrendingUp className="w-6 h-6" />,
  'bar-chart': <BarChart className="w-6 h-6" />,
  'zap': <Zap className="w-6 h-6" />,
  'battery-low': <BatteryLow className="w-6 h-6" />,
  'shield-plus': <ShieldPlus className="w-6 h-6" />,
  'heart-pulse': <HeartPulse className="w-6 h-6" />,
  'shield-check': <ShieldCheck className="w-6 h-6" />,
  'shield': <Shield className="w-6 h-6" />,
  'leaf': <Leaf className="w-6 h-6" />,
  'brain': <Brain className="w-6 h-6" />,
  'apple': <Apple className="w-6 h-6" />,
  'circle': <Circle className="w-6 h-6" />,
  'calendar': <Calendar className="w-6 h-6" />,
  'thermometer': <Thermometer className="w-6 h-6" />,
  'alert-circle': <AlertCircle className="w-6 h-6" />,
  'coffee': <Coffee className="w-6 h-6" />,
  'moon': <Moon className="w-6 h-6" />,
  'layers': <Layers className="w-6 h-6" />,
  'users': <Users className="w-6 h-6" />,
  'trending-down': <TrendingDown className="w-6 h-6" />,
  'filter': <Filter className="w-6 h-6" />,
  'cloud': <Cloud className="w-6 h-6" />,
  'pill': <Circle className="w-6 h-6" />, // Placeholder for pill
};

interface ConditionSymptomsProps {
  condition: HealthCondition;
}

const ConditionSymptoms: React.FC<ConditionSymptomsProps> = ({ condition }) => {
  return (
    <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <AnimatedSection className="text-center mb-12">
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: premiumEase }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4"
            style={{ backgroundColor: condition.color + '20' }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: condition.color }}
            />
            <span className="text-sm font-semibold" style={{ color: condition.color }}>
              Conditions We Address
            </span>
          </MotionInView>

          <MotionInView
            as="h2"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6, ease: premiumEase }}
            className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4"
          >
            What We Help Address
          </MotionInView>

          <MotionInView
            as="p"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease: premiumEase }}
            className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto"
          >
            Our programs support those dealing with these common symptoms and conditions
          </MotionInView>
        </AnimatedSection>

        {/* Symptoms Grid */}
        <MotionInView
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6"
          initial="hidden"
          whileInView="visible"
          viewport={{ margin: "-100px" }}
          variants={staggerContainer(0.05)}
        >
          {condition.symptoms.map((symptom, idx) => (
            <motion.div
              key={idx}
              variants={cardReveal}
              whileHover={{ y: -5, scale: 1.02 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-5 border border-brand-text/5 dark:border-dark-border hover:shadow-lg transition-all duration-300 group"
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110"
                style={{ backgroundColor: condition.color + '15' }}
              >
                <span style={{ color: condition.color }}>
                  {iconMap[symptom.icon] || <Circle className="w-6 h-6" />}
                </span>
              </div>
              <h3 className="font-semibold text-brand-text dark:text-dark-text mb-1">
                {symptom.name}
              </h3>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                {symptom.description}
              </p>
            </motion.div>
          ))}
        </MotionInView>

        {/* Disclaimer */}
        <MotionInView
          as="p"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.6 }}
          className="text-center text-sm text-brand-textLight dark:text-dark-textLight mt-10 italic"
        >
          Our programs support natural healing through lifestyle change. They are educational and do not replace medical treatment.
        </MotionInView>
      </div>
    </section>
  );
};

export default ConditionSymptoms;
