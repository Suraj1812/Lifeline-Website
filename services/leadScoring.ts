/**
 * Lead Scoring Service
 * Calculates lead scores and determines temperature based on various factors
 */
import type { Lead, LeadTemperature, LeadStage, LeadSource, PipelineType } from "../types/lead";
import { getPipelineForSource } from "../types/lead";

// Score weights for different factors
const SOURCE_SCORES: Record<LeadSource, number> = {
  "program-interest": 25,
  "health-condition": 20,
  checkout: 30, // Highest intent - started payment
  subscription: 30, // High intent - recurring purchase
  "program-enrollment": 30, // High intent - enrolling in program
  "selfcare-assessment": 25, // Completed assessment = high intent
  "callback-request": 20, // Requested a callback
  "workshop-registration": 25, // Signed up for a workshop
  "workshop-subscription": 20, // Subscribed to workshop
  "csv-import": 10, // Imported from CSV
  "contact-form": 15,
  manual: 10,
  "counter-enrollment": 30, // High intent — paid at counter
  "cp-booking": 25, // Booked a CP session
  "landing-page-ads": 25, // Paid campaign lead — warmish, sales team calls within 2 hrs
  "whatsapp-inbound": 20, // Proactively messaged us on WhatsApp — warm inbound signal
  blog: 10, // Joined the email list from an article — early interest, no request yet
};

const PROGRAM_STAGE_SCORES: Record<string, number> = {
  new: 0,
  contacted: 3,
  qualified: 8,
  "consultation-scheduled": 10,
  "consultation-done": 12,
  "proposal-sent": 15,
  enrolled: 15,
  lost: 0,
};

const ECOMMERCE_STAGE_SCORES: Record<string, number> = {
  new: 0,
  "cart-abandoned": 2,
  contacted: 5,
  purchased: 15,
  repeat: 20,
  lost: 0,
};

function getStageScores(pipeline: PipelineType): Record<string, number> {
  return pipeline === 'ecommerce' ? ECOMMERCE_STAGE_SCORES : PROGRAM_STAGE_SCORES;
}

// Backward-compatible alias
const STAGE_SCORES: Record<string, number> = PROGRAM_STAGE_SCORES;

// High-value programs that indicate stronger intent
const HIGH_VALUE_PROGRAMS = ["residential", "TYH at home", "Transform Your Health"];

/**
 * Calculate days between two dates
 */
function daysBetween(date1: Date | string, date2: Date | string): number {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Calculate lead score based on various factors
 * Returns a score from 0-100
 */
export function calculateLeadScore(lead: Partial<Lead>): number {
  let score = 0;

  // 1. Source quality (0-30 points)
  if (lead.source) {
    score += SOURCE_SCORES[lead.source] || 10;
  }

  // 2. Contact completeness (0-20 points)
  if (lead.email) score += 5;
  if (lead.phone) score += 10; // Phone is valuable for app login
  if (lead.firstName && lead.lastName) score += 5;

  // 3. Engagement (0-25 points)
  if (lead.followUpCount && lead.followUpCount > 0) {
    score += Math.min(lead.followUpCount * 5, 15);
  }
  if (lead.lastContactedAt) {
    const daysSinceContact = daysBetween(lead.lastContactedAt, new Date());
    if (daysSinceContact < 7) score += 10;
    else if (daysSinceContact < 14) score += 5;
  }

  // 4. Program interest (0-15 points)
  if (lead.programInterest) {
    const isHighValue = HIGH_VALUE_PROGRAMS.some(
      (p) => lead.programInterest?.toLowerCase().includes(p.toLowerCase())
    );
    if (isHighValue) score += 15;
    else score += 10;
  }

  // 5. Stage progression (0-20 points)
  if (lead.stage) {
    const pipeline = lead.pipeline || (lead.source ? getPipelineForSource(lead.source) : 'program');
    const stageScores = getStageScores(pipeline);
    score += stageScores[lead.stage] || 0;
  }

  // 6. Has health condition interest (bonus 5 points)
  if (lead.healthCondition) {
    score += 5;
  }

  // 7. Has message/concern (shows engagement, bonus 5 points)
  if (lead.message || lead.concern) {
    score += 5;
  }

  // Cap at 100
  return Math.min(score, 100);
}

/**
 * Determine temperature based on score
 */
export function getTemperature(score: number): LeadTemperature {
  if (score >= 70) return "hot";
  if (score >= 40) return "warm";
  return "cold";
}

/**
 * Get score breakdown for display
 */
export function getScoreBreakdown(lead: Partial<Lead>): {
  category: string;
  points: number;
  maxPoints: number;
  description: string;
}[] {
  const breakdown = [];

  // Source
  const sourcePoints = lead.source ? SOURCE_SCORES[lead.source] || 10 : 0;
  breakdown.push({
    category: "Source Quality",
    points: sourcePoints,
    maxPoints: 30,
    description: `Lead from ${lead.source || "unknown source"}`,
  });

  // Contact completeness
  let contactPoints = 0;
  if (lead.email) contactPoints += 5;
  if (lead.phone) contactPoints += 10;
  if (lead.firstName && lead.lastName) contactPoints += 5;
  breakdown.push({
    category: "Contact Info",
    points: contactPoints,
    maxPoints: 20,
    description: `${lead.email ? "Email" : ""}${lead.phone ? (lead.email ? ", Phone" : "Phone") : ""}${lead.firstName ? (lead.email || lead.phone ? ", Name" : "Name") : ""}`,
  });

  // Engagement
  let engagementPoints = 0;
  if (lead.followUpCount && lead.followUpCount > 0) {
    engagementPoints += Math.min(lead.followUpCount * 5, 15);
  }
  if (lead.lastContactedAt) {
    const daysSinceContact = daysBetween(lead.lastContactedAt, new Date());
    if (daysSinceContact < 7) engagementPoints += 10;
    else if (daysSinceContact < 14) engagementPoints += 5;
  }
  breakdown.push({
    category: "Engagement",
    points: engagementPoints,
    maxPoints: 25,
    description: `${lead.followUpCount || 0} follow-ups`,
  });

  // Program interest
  let programPoints = 0;
  if (lead.programInterest) {
    const isHighValue = HIGH_VALUE_PROGRAMS.some(
      (p) => lead.programInterest?.toLowerCase().includes(p.toLowerCase())
    );
    programPoints = isHighValue ? 15 : 10;
  }
  breakdown.push({
    category: "Program Interest",
    points: programPoints,
    maxPoints: 15,
    description: lead.programInterest || "None specified",
  });

  // Stage
  const leadPipeline = lead.pipeline || (lead.source ? getPipelineForSource(lead.source) : 'program');
  const leadStageScores = getStageScores(leadPipeline);
  const stagePoints = lead.stage ? leadStageScores[lead.stage] || 0 : 0;
  const maxStagePoints = leadPipeline === 'ecommerce' ? 20 : 15;
  breakdown.push({
    category: "Pipeline Stage",
    points: stagePoints,
    maxPoints: maxStagePoints,
    description: lead.stage || "New",
  });

  return breakdown;
}

/**
 * Suggest actions to improve lead score
 */
export function getScoreImprovementSuggestions(lead: Partial<Lead>): string[] {
  const suggestions = [];

  if (!lead.phone) {
    suggestions.push("Add phone number for app login capability (+10 points)");
  }

  if (!lead.firstName || !lead.lastName) {
    suggestions.push("Complete contact name (+5 points)");
  }

  if (!lead.lastContactedAt) {
    suggestions.push("Make first contact to boost engagement (+10 points)");
  } else {
    const daysSinceContact = daysBetween(lead.lastContactedAt, new Date());
    if (daysSinceContact > 7) {
      suggestions.push("Follow up soon - recency affects score");
    }
  }

  if (lead.stage === "new") {
    suggestions.push("Move to 'Contacted' stage after reaching out (+3 points)");
  }

  if (!lead.programInterest) {
    suggestions.push("Identify program interest to increase score (+10-15 points)");
  }

  return suggestions;
}

/**
 * Recalculate and return updated lead with new score/temperature
 */
export function updateLeadScore(lead: Lead): Lead {
  const score = calculateLeadScore(lead);
  const temperature = getTemperature(score);
  return {
    ...lead,
    score,
    temperature,
  };
}

export default {
  calculateLeadScore,
  getTemperature,
  getScoreBreakdown,
  getScoreImprovementSuggestions,
  updateLeadScore,
};
