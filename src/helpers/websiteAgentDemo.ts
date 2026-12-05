// A Zero/Ciel reply's feature demo (twinkle-api websiteAgent/featureDemo.ts),
// saved in its settings as websiteAgentDemo, apart from any card: a demo waits
// on nothing and changes nothing. Only demos this website can draw are read;
// anything else is left out (the reply's words still say it all).
export interface WebsiteAgentDemoData {
  kind: 'wand_button';
  persona: 'zero' | 'ciel';
  sponsoredByUsername: string;
}

export function readWebsiteAgentDemo(
  settings: unknown,
  fallbackPersona: 'zero' | 'ciel' = 'zero'
): WebsiteAgentDemoData | null {
  let parsed: any = settings;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  const demo = parsed?.websiteAgentDemo;
  if (!demo || typeof demo !== 'object' || demo.kind !== 'wand_button') {
    return null;
  }
  return {
    kind: 'wand_button',
    persona:
      demo.persona === 'ciel' || demo.persona === 'zero'
        ? demo.persona
        : fallbackPersona,
    sponsoredByUsername:
      typeof demo.sponsoredByUsername === 'string'
        ? demo.sponsoredByUsername.trim().slice(0, 64)
        : ''
  };
}
