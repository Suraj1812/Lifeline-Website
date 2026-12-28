/**
 * DEFAULT_CONTACT_LAYOUT — the seeded Ontraport section structure, authored from
 * the live Ontraport contact record. Used when no saved layout doc exists and for
 * "Reset to Ontraport default". Custom fields are referenced by a slug derived from
 * their label; the resolver (useContactLayout) matches a ref to a real custom def by
 * exact key OR by slug(name), so camelCase keys still match. Any custom def not
 * referenced here is auto-appended to an "Additional Information" section so nothing
 * is ever hidden.
 */
import type { ContactLayout, FieldRef, LayoutSection } from "@/types/contactLayout";

/** Normalize a label/key for resilient matching: lowercase, strip non-alphanumerics. */
export function slugifyFieldKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

const core = (key: string): FieldRef => ({ source: "core", key });
/** custom ref by LABEL (stored as a slug; resolver slug-matches to the real def). */
const c = (label: string): FieldRef => ({ source: "custom", key: slugifyFieldKey(label) });

let _id = 0;
const section = (
  name: string,
  columns: 1 | 2 | 3,
  fieldRefs: FieldRef[]
): LayoutSection => ({ id: `seed-${++_id}`, name, columns, fieldRefs });

const SECTIONS: LayoutSection[] = [
  section("Contact Information", 3, [
    core("firstName"), core("lastName"), c("Nickname"), core("email"), c("Title"), c("Company"), c("Status"),
    c("Address"), c("Address 2"), c("City"), c("State"), c("Zip Code"), c("Country"), c("Gender"),
    c("Fax"), core("phone"), core("whatsappOptIn"), c("Office Phone"), c("Birthday"), c("Website"),
    c("Manual SMS Opt-In Link"), c("Profile Image"), c("Full Name"),
  ]),
  section("Guest Intake", 3, [
    c("Challenge Description"), c("Main Language"), c("Health Journey Start Date"), c("Health Journey End Date"),
    c("Program Name"), c("Cost of Program"), c("Transportation Cost"), c("Deposit"), c("Balance_Due"),
    c("Guest Services Notes"), c("Want_to_Pay"),
  ]),
  section("Most Recent Guest Event Details", 3, [
    c("Date of Arrival"), c("Pickup Location"), c("Arrival Time"), c("ETA"), c("Flight Info"),
    c("Date of Departure"), c("Departure Location"), c("Departure Flight Info"), c("Departure Flight Time"),
    c("Room Assignment"), c("Number of Companions"), c("Companion Names"), c("Most Recent Program Month"),
    c("Most recent program year"), c("Most Recent Program"), c("Followup Notes"),
  ]),
  section("Lead Information", 3, [
    core("assignedToName"), c("Bulk Email Status"), c("Bulk SMS Status"), core("score"), c("Sales Stage"),
    c("Priority"), c("Time Since Last Activity"), c("First Campaign"), c("First Lead Source"), c("First Medium"),
    c("First Content"), c("First Term"), c("Last Campaign"), c("Last Lead Source"), c("Last Medium"),
    c("Last Content"), c("Last Term"), c("Referring Page"),
  ]),
  section("SMS Merge Fields", 1, [c("Last Inbound SMS")]),
  section("Evaluation Report Before", 2, [
    c("Program Recommendations"), c("Ext Therapies"), c("Int Therapies"), c("Summary of Therapies"),
    c("Visit Report Summary"), c("Case Manager"), c("Weight (lbs) Before"), c("BMI Before"),
    c("Body Fat % Before"), c("Visceral Fat Before"), c("Body Water % Before"), c("Metabolic Age Before"),
    c("Target Weight (lbs)"), c("Initial Blood Pressure"), c("Glucose Before"), c("Gluten Free"),
    c("Blood_Pic_Start"), c("Blood_Pic_End"),
  ]),
  section("Evaluation Report After", 2, [
    c("Days in Program"), c("Improvements Seen During Program"), c("Weight (lbs) After"), c("BMI After"),
    c("Body Fat % After"), c("Visceral Fat After"), c("Body Water % After"), c("Metabolic Age After"),
    c("Blood Pressure After"), c("Glucose After"),
  ]),
  section("Hand Written Thank You Note", 1, [c("Thank you note"), c("Thank you note text")]),
  section("Lifestyle Questionaire", 3, [
    c("Today's Date"), c("Age"), c("Height"), c("What's your current profession?"), c("Marital Status"),
    c("Health Condition"), c("What is your main problem"), c("Weight Goals"), c("Client Notes"),
    c("Home-made foods with animals products"), c("Mostly eat out"), c("Vegetarian food, with dairy, eggs"),
    c("Vegan, without animal products"), c("Plant-based, no processed foods"), c("Do you eat at regular meal times?"),
    c("Breakfast"), c("Lunch"), c("Dinner"), c("What's your typical breakfast?"), c("What's your typical lunch?"),
    c("What's your typical dinner?"), c("Do you snack?"), c("How often per day?"), c("Do you drink with your meals?"),
    c("Do you currently take any medications?"),
    c("Name of the drug 1"), c("Dosage 1"), c("Frequency 1"), c("Purpose 1"),
    c("Name of the drug 2"), c("Dosage 2"), c("Frequency 2"), c("Purpose 2"),
    c("Name of the drug 3"), c("Dosage 3"), c("Frequency 3"), c("Purpose 3"),
    c("Name of the drug 4"), c("Dosage 4"), c("Frequency 4"), c("Purpose 4"),
    c("Name of the drug 5"), c("Dosage 5"), c("Frequency 5"), c("Purpose 5"),
    c("Do you have any allergies?"), c("How many days a week do you exercise?"), c("For how long each time?"),
    c("How many hours a week do you work?"), c("Do you smoke?"), c("Do you use street drugs?"),
    c("Sleep Behavior"), c("Rate Your Sleep"), c("Hours of sleep?"), c("Normal Bedtime"), c("Normal Wake-Up Time"),
    c("How long does it take for you to fall asleep? (minutes)"), c("Is your sleep disturbed?"),
    c("Do you currently take alternative medications?"), c("Supplements"), c("Rate your daily energy levels"),
    c("Depression Levels"), c("Anxiety Levels"), c("Stress Levels"),
    c("What do you want to achieve from this interview or program?"), c("How does success looks like?"),
    c("Write the name and number of the person to contact in case of emergency"), c("Recommendation of:"),
    c("Facebook/Instagram"), c("Internet"), c("Advertisement"), c("Other"),
  ]),
  section("Scheduling and Form Process", 2, [
    c("Were you able to follow all the steps?"), c("How do you feel now?"),
  ]),
  section("Update Your Info", 1, [c("Manually Reached Out To?")]),
];

export const DEFAULT_CONTACT_LAYOUT: ContactLayout = {
  sections: SECTIONS,
  updatedAt: new Date(0).toISOString(),
};
