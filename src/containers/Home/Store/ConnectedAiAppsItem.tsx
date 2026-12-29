import React from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import ItemPanel from './ItemPanel';

// Settings > Connected AI apps: the always-there way to the Connected AI
// Apps page (/mcp/connections).
export default function ConnectedAiAppsItem() {
  const navigate = useNavigate();

  return (
    <div data-scroll-anchor-id="home-settings:connected-ai-apps" data-twinkle-guide="settings-ai-apps">
      <ItemPanel
        itemKey="connectedAiApps"
        itemName="Connected AI apps"
        itemDescription="See which AI apps (like Claude or ChatGPT) you let into your Twinkle account, what each one can do, and disconnect any of them."
        showDescriptionWhenUnlocked
      >
        <div>
          <Button
            variant="outline"
            color="neutral"
            tone="raised"
            shape="rounded"
            size="md"
            onClick={() => navigate('/mcp/connections')}
          >
            <Icon icon="link" />
            <span>Manage connected AI apps</span>
          </Button>
        </div>
      </ItemPanel>
    </div>
  );
}
