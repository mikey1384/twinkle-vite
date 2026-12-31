import React from 'react';
import {
  GPT_IMAGE_2_6_FLARE,
  GPT_IMAGE_2_6_SUNBURST,
  NANO_BANANA_3_LABEL
} from '~/helpers/aiImageModels';

// The one list of image models a member can pick: OpenAI Flare/Sunburst
// first (the default), then Nano Banana 3. The select's value is 'gemini' for
// Nano Banana 3 and the OpenAI model id otherwise.
export default function AiImageModelOptions() {
  return (
    <>
      <option value={GPT_IMAGE_2_6_FLARE}>Flare 2.6</option>
      <option value={GPT_IMAGE_2_6_SUNBURST}>Sunburst 2.6</option>
      <option value="gemini">{NANO_BANANA_3_LABEL}</option>
    </>
  );
}
