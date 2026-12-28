import React from "react";
import {
  ProgramSection,
  HeroSection,
  DescriptionSection,
  FeaturesSection,
  OutcomesSection,
  PricingSection,
  FAQSection,
  TestimonialsSection,
  CTASection,
  ImageGallerySection,
  CustomHTMLSection,
  StorySection,
  JourneySection,
  TransformationSection,
  QuoteSection,
  ImmersiveGallerySection,
  PhilosophySection,
  StatsSection,
} from "../../../types/program";
import HeroEditor from "./editors/HeroEditor";
import DescriptionEditor from "./editors/DescriptionEditor";
import FeaturesEditor from "./editors/FeaturesEditor";
import OutcomesEditor from "./editors/OutcomesEditor";
import PricingEditor from "./editors/PricingEditor";
import FAQEditor from "./editors/FAQEditor";
import TestimonialsEditor from "./editors/TestimonialsEditor";
import CTAEditor from "./editors/CTAEditor";
import GalleryEditor from "./editors/GalleryEditor";
import CustomHTMLEditor from "./editors/CustomHTMLEditor";
import StoryEditor from "./editors/StoryEditor";
import JourneyEditor from "./editors/JourneyEditor";
import TransformationEditor from "./editors/TransformationEditor";
import QuoteEditor from "./editors/QuoteEditor";
import ImmersiveGalleryEditor from "./editors/ImmersiveGalleryEditor";
import PhilosophyEditor from "./editors/PhilosophyEditor";
import StatsEditor from "./editors/StatsEditor";

interface SectionEditorProps {
  section: ProgramSection;
  onChange: (updates: Partial<ProgramSection>) => void;
  programId?: string;
}

export default function SectionEditor({ section, onChange, programId }: SectionEditorProps) {
  switch (section.type) {
    case "hero":
      return (
        <HeroEditor
          section={section as HeroSection}
          onChange={onChange as (updates: Partial<HeroSection>) => void}
          programId={programId}
        />
      );
    case "description":
      return (
        <DescriptionEditor
          section={section as DescriptionSection}
          onChange={onChange as (updates: Partial<DescriptionSection>) => void}
        />
      );
    case "features":
      return (
        <FeaturesEditor
          section={section as FeaturesSection}
          onChange={onChange as (updates: Partial<FeaturesSection>) => void}
        />
      );
    case "outcomes":
      return (
        <OutcomesEditor
          section={section as OutcomesSection}
          onChange={onChange as (updates: Partial<OutcomesSection>) => void}
        />
      );
    case "pricing":
      return (
        <PricingEditor
          section={section as PricingSection}
          onChange={onChange as (updates: Partial<PricingSection>) => void}
        />
      );
    case "faq":
      return (
        <FAQEditor
          section={section as FAQSection}
          onChange={onChange as (updates: Partial<FAQSection>) => void}
        />
      );
    case "testimonials":
      return (
        <TestimonialsEditor
          key={section.id}
          section={section as TestimonialsSection}
          onChange={onChange as (updates: Partial<TestimonialsSection>) => void}
        />
      );
    case "cta":
      return (
        <CTAEditor
          section={section as CTASection}
          onChange={onChange as (updates: Partial<CTASection>) => void}
        />
      );
    case "gallery":
      return (
        <GalleryEditor
          section={section as ImageGallerySection}
          onChange={onChange as (updates: Partial<ImageGallerySection>) => void}
          programId={programId}
        />
      );
    case "custom":
      return (
        <CustomHTMLEditor
          section={section as CustomHTMLSection}
          onChange={onChange as (updates: Partial<CustomHTMLSection>) => void}
        />
      );
    case "story":
      return (
        <StoryEditor
          section={section as StorySection}
          onChange={onChange as (updates: Partial<StorySection>) => void}
          programId={programId}
        />
      );
    case "journey":
      return (
        <JourneyEditor
          section={section as JourneySection}
          onChange={onChange as (updates: Partial<JourneySection>) => void}
          programId={programId}
        />
      );
    case "transformation":
      return (
        <TransformationEditor
          section={section as TransformationSection}
          onChange={onChange as (updates: Partial<TransformationSection>) => void}
          programId={programId}
        />
      );
    case "quote":
      return (
        <QuoteEditor
          section={section as QuoteSection}
          onChange={onChange as (updates: Partial<QuoteSection>) => void}
          programId={programId}
        />
      );
    case "immersive-gallery":
      return (
        <ImmersiveGalleryEditor
          section={section as ImmersiveGallerySection}
          onChange={onChange as (updates: Partial<ImmersiveGallerySection>) => void}
          programId={programId}
        />
      );
    case "philosophy":
      return (
        <PhilosophyEditor
          section={section as PhilosophySection}
          onChange={onChange as (updates: Partial<PhilosophySection>) => void}
          programId={programId}
        />
      );
    case "stats":
      return (
        <StatsEditor
          section={section as StatsSection}
          onChange={onChange as (updates: Partial<StatsSection>) => void}
        />
      );
    default:
      return (
        <div className="p-4 text-center text-gray-500 dark:text-gray-400">
          Unknown section type
        </div>
      );
  }
}
