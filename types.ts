import React from 'react';

export interface Testimonial {
  id: number;
  name: string;
  image: string;
  rating: number;
  text: string;
  lost: string;
  medication: string;
  duration: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface BenefitItem {
  title: string;
  description: string;
  icon: React.ReactNode;
}