import React from "react";
import { CustomHTMLSection } from "../../../types/program";
import { useSafeHtml } from "../../../utils/safeHtml";

interface CustomHTMLSectionRendererProps {
  section: CustomHTMLSection;
}

export default function CustomHTMLSectionRenderer({
  section,
}: CustomHTMLSectionRendererProps) {
  const safeHtml = useSafeHtml();

  if (!section.html) {
    return null;
  }

  return (
    <section className="py-16 md:py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <div
          className="custom-html-content"
          dangerouslySetInnerHTML={{ __html: safeHtml(section.html, "custom") }}
        />
      </div>
    </section>
  );
}
