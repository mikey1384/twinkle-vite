import React from 'react';
import type { WebsiteAgentDemoData } from '~/helpers/websiteAgentDemo';
import WandDemoCard from './WandDemoCard';

// The demo a Zero/Ciel reply carries (helpers/websiteAgentDemo.ts), drawn
// under its words in the chat and in the floating Zero/Ciel window.
export default function WebsiteAgentDemo({
  demo
}: {
  demo: WebsiteAgentDemoData;
}) {
  if (demo.kind === 'wand_button') {
    return (
      <WandDemoCard
        persona={demo.persona}
        sponsoredByUsername={demo.sponsoredByUsername}
      />
    );
  }
  return null;
}
