// Every field has an explicit serializer. Never spread an input object onto the wire.
// GA4 reserves these parameter names for traffic-acquisition attribution or
// page context. Sending e.g. `source` on a custom event overwrites
// `session_source` with `medium = (not set)`, forcing the session into
// `Unassigned`. Custom event schemas must never declare them; analytics.ts
// attaches campaign and page context fields explicitly.
export const GA4_RESERVED_ATTRIBUTION_KEYS: ReadonlySet<string> = new Set([
  'source',
  'medium',
  'campaign',
  'term',
  'content',
  'campaign_source',
  'campaign_medium',
  'campaign_name',
  'campaign_term',
  'campaign_content',
  'campaign_id',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
  'dclid',
  'srsltid',
  'wbraid',
  'gbraid',
  'page_location',
  'page_referrer',
  'page_path',
  'page_title',
  'content_group',
  'ignore_referrer'
]);
const number = (v: unknown) =>
  typeof v === 'number' &&
  Number.isFinite(v) &&
  v >= 0 &&
  v <= Number.MAX_SAFE_INTEGER
    ? v
    : undefined;
const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
function oneOf<const T extends string[]>(...choices: T) {
  return (v: unknown) =>
    typeof v === 'string' && choices.includes(v) ? (v as T[number]) : undefined;
}
const tier = oneOf('standard', 'annual', 'founding_50');
export type PassTier = NonNullable<ReturnType<typeof tier>>;
const flow = oneOf('self', 'guardian', 'upgrade');
const audience = oneOf('public', 'beta');
const boostTier = (v: unknown) =>
  v === 1 || v === 2 || v === 3 ? v : undefined;
const band = oneOf('0', '1', '2', '3_plus');
const content = oneOf(
  'build',
  'video',
  'subject',
  'url',
  'link',
  'comment',
  'reply',
  'user',
  'aiCard',
  'aiStory',
  'rewardDigest',
  'publicGroup',
  'mission',
  'playlist',
  'dailyReflection',
  'app',
  'card',
  'newspaper',
  'magazine',
  'trade',
  'none'
);
const method = oneOf('password', 'google', 'class_code', 'lumine_app');
const mode = oneOf('manual', 'initial', 'auto');
const surface = oneOf(
  'home',
  'home_spotlight',
  'explore',
  'profile',
  'desktop',
  'mobile',
  'wand',
  'chat',
  'feed',
  'showcase'
);
const showcase = {
  surface,
  position_band: band,
  host_class: oneOf('lumine_subdomain', 'custom_domain'),
  lang: oneOf('en', 'ko'),
  audience,
  entry_source: oneOf('direct', 'badge', 'stage5', 'showcase')
};
const verbs = oneOf(
  'open',
  'visit',
  'join',
  'play',
  'talk',
  'watch',
  'gone',
  'say_hi',
  'chat',
  'knock',
  'challenge',
  'spectate',
  'next'
);
export function passOffer(variant: PassTier, price: number) {
  return {
    currency: 'USD' as const,
    value: price,
    items: [
      {
        item_id: 'builder_pass' as const,
        item_name: 'Lumine Builder Pass' as const,
        item_variant: variant,
        price,
        quantity: 1 as const
      }
    ]
  };
}
function items(v: unknown) {
  if (!Array.isArray(v) || v.length !== 1) return;
  const item = v[0];
  const variant = tier(item?.item_variant);
  const price = number(item?.price);
  if (
    variant &&
    price !== undefined &&
    item.quantity === 1 &&
    item.item_id === 'builder_pass' &&
    item.item_name === 'Lumine Builder Pass'
  )
    return passOffer(variant, price).items;
}
const offer = { currency: oneOf('USD'), value: number, items, audience };
const difficulty = (v: unknown) =>
  number(v) ?? oneOf('easy', 'normal', 'medium', 'hard', 'expert')(v);
// Campaign language describes acquisition. An edition can change while
// reading, so every magazine action carries its displayed edition.
const magazine = { issue_number: number, edition: oneOf('en', 'ko') };
export const analyticsEventSchemas = {
  magazine_read: magazine,
  magazine_interior: magazine,
  magazine_page: { ...magazine, page_number: number },
  magazine_launch: {
    ...magazine,
    page_number: number,
    app_id: number,
    destination: oneOf(
      'app', 'home', 'videos', 'build', 'community', 'grammarbles',
      'word_master', 'ai_cards', 'reflection'
    )
  },
  magazine_download: magazine,
  login: { method },
  sign_up: {
    method,
    user_type: oneOf('student', 'teacher', 'parent', 'mentor')
  },
  logout: {},
  sign_in_open: {},
  sign_up_email_verify: { method },
  guardian_consent_request: {},
  guardian_consent_decision: {
    decision: oneOf('approve', 'decline', 'approved', 'declined')
  },
  chat_message_send: {
    channel_type: oneOf('ai_zero', 'ai_ciel', 'dm', 'group'),
    has_attachment: bool,
    is_first_message: bool
  },
  vocab_word_collect: { is_new_word: bool },
  video_play: { video_id: number },
  search: {
    search_filter: oneOf(
      'all',
      'subjects',
      'videos',
      'links',
      'users',
      'builds',
      'playlists'
    ),
    result_count_band: band
  },
  ai_card_summon: {
    card_quality: oneOf(
      'common',
      'superior',
      'rare',
      'elite',
      'legendary',
      '???'
    ),
    is_mystery_card: bool,
    is_total_mystery_card: bool
  },
  content_post: {
    content_type: content,
    parent_content_type: content,
    has_attachment: bool
  },
  content_like: { content_type: content, is_unlike: bool },
  content_recommend: { content_type: content, is_unrecommend: bool },
  ai_story_start: {
    difficulty,
    story_type: oneOf('fiction', 'nonfiction', 'story')
  },
  ai_story_complete: { is_passed: bool, num_correct: number, difficulty },
  mission_complete: { mission_id: number },
  daily_reward_collect: { coins_earned: number },
  build_view: { build_id: number },
  build_create: { build_id: number },
  build_fork: { source_build_id: number, build_id: number },
  build_publish: { build_id: number },
  build_reward_review_request: { build_id: number },
  lumine_request_send: {
    build_id: number,
    model: oneOf('default', 'fast', 'pro'),
    reasoning_effort: oneOf('low', 'medium', 'high', 'xhigh'),
    is_owner: bool,
    has_plan_action: bool
  },
  daily_reflection_submit: {
    grade: oneOf(
      'S',
      'A',
      'B',
      'C',
      'Picture',
      'Keyword',
      'Masterpiece',
      'Thoughtful'
    ),
    masterpiece_type: oneOf('original', 'creative', 'insightful'),
    streak: number,
    streak_multiplier: number,
    xp_awarded: number,
    used_repair: bool
  },
  daily_reflection_share: {
    target: oneOf('public', 'chat', 'profile', 'friend'),
    version: oneOf('original', 'refined', 'both')
  },
  wordle_complete: {
    solved: bool,
    guesses: number,
    strict: bool,
    word_level: difficulty,
    xp_awarded: number
  },
  grammarbles_complete: {
    questions: number,
    perfect: bool,
    all_levels_cleared: bool
  },
  chess_puzzle_complete: {
    solved: bool,
    mode: oneOf('normal', 'promotion', 'time_attack')
  },
  spend_virtual_currency: {
    virtual_currency_name: oneOf('Twinkle Coins'),
    item_name: oneOf(
      'ai_card',
      'build_generation_reset',
      'chat_topic',
      'chat_theme',
      'ai_energy_recharge',
      'daily_reflection_streak_repair',
      'daily_task_repair',
      'daily_task_streak_repair'
    ),
    value: number
  },
  ai_card_buy: { card_id: number },
  ai_card_list: { card_id: number, price: number },
  ai_card_offer: { card_id: number, price: number },
  ai_card_sell: { offer_id: number },
  featured_click: {
    content_id: number,
    content_type: (value: unknown) =>
      value === 'moment' ? value : content(value),
    position: number,
    board_size: number,
    surface,
    selection_mode: mode,
    position_band: band
  },
  feed_item_open: {
    content_type: content,
    position: number,
    action: oneOf(
      'open',
      'comment',
      'reply',
      'expand',
      'view',
      'reward',
      'recommend',
      'nested'
    ),
    surface
  },
  notification_open: {
    notification_type: oneOf(
      'task',
      'other',
      'comment',
      'reply',
      'like',
      'reward_coin'
    ),
    destination: oneOf(
      'chat',
      'content',
      'profile',
      'subject',
      'video',
      'build'
    ),
    is_today: bool
  },
  earn_app_open: {
    build_id: number,
    placement: oneOf('top_pick', 'recommended', 'recent', 'card', 'row'),
    rank: number,
    is_new: bool
  },
  live_now_shown: { apps: number, people: number, multiplayer_apps: number },
  live_now_tap: {
    target: oneOf('more', 'avatar', 'app', 'join', 'row'),
    app_id: number
  },
  live_now_join: {
    app_id: number,
    people: number,
    multiplayer: bool,
    position: number,
    action: verbs,
    picker_position: number
  },
  live_now_picker_shown: { app_id: number, verb: verbs, people: number },
  live_now_picker_choose: {
    app_id: number,
    verb: verbs,
    position: number,
    people: number
  },
  live_now_picker_dismiss: {
    app_id: number,
    how: oneOf('escape', 'outside', 'close', 'back'),
    people: number
  },
  social_walkup: {
    app_id: number,
    intent: verbs,
    outcome: oneOf(
      'drop-in',
      'pending',
      'accepted',
      'declined',
      'busy',
      'gone',
      'joined',
      'waiting',
      'later',
      'watch',
      'unavailable',
      'matched',
      'released',
      'missed',
      'timed_out',
      'cancelled',
      'retry'
    ),
    entry_surface: oneOf('live_now', 'profile', 'card')
  },
  social_card_shown: { app_id: number, new_thread: bool, first_chat: bool },
  social_card_again: { app_id: number, action: verbs },
  post_video_discovery_shown: {
    video_id: number,
    trigger: oneOf('ended', 'credits_pause', 'playlist_complete'),
    build_count: number
  },
  post_video_discovery_play_click: {
    video_id: number,
    build_id: number,
    position: number
  },
  post_video_discovery_build_cta_click: {
    video_id: number,
    target: oneOf('build_studio', 'browse_builds')
  },
  post_video_discovery_dismiss: { video_id: number },
  showcase_view: showcase,
  showcase_play_click: showcase,
  showcase_frame_loaded: showcase,
  app_play_engaged: showcase,
  nudge_click: showcase,
  badge_popover_click: showcase,
  start_idea_submitted: showcase,
  consent_request_intent: showcase,
  pass_cta_click: showcase,
  voice_call_start: { has_topic: bool },
  exception: {
    fatal: bool,
    error_kind: oneOf('dom_mutation', 'render', 'stale_bundle')
  },
  view_item: offer,
  begin_checkout: { ...offer, flow },
  pass_parent_request: { tier, audience },
  pass_trial_start: { tier, audience },
  spotlight_shown: { surface, board_size_band: band },
  spotlight_browse: {
    manual_next_band: band,
    max_manual_depth_band: band,
    exit_kind: oneOf('open', 'leave')
  },
  discover_select: {
    shelf: oneOf(
      'newspaper_hero',
      'trade_market_report',
      'subjects',
      'videos',
      'links',
      'cards',
      'apps',
      'playlists',
      'reflections'
    ),
    action: oneOf('open', 'tab', 'see_all', 'scroll', 'cta'),
    tab: oneOf(
      'featured',
      'for_sale',
      'all',
      'read_today',
      'past_issues',
      'magazine',
      'project_shares',
      'ai_cards',
      'materials',
      'tape'
    ),
    content_type: content
  },
  explore_navigate: {
    tab: oneOf(
      'discover',
      'newspaper',
      'ai_cards',
      'trade',
      'subjects',
      'videos',
      'links',
      'reflections'
    ),
    entry_surface: oneOf(
      'tab_bar',
      'top_nav',
      'see_all',
      'hero',
      'market_report',
      'redirect',
      'direct'
    )
  },
  newspaper_read: {
    day_index: number,
    is_today: bool,
    revision_number: number,
    page_key: oneOf(
      'front',
      'community',
      'notices',
      'scores',
      'marketplace',
      'other'
    ),
    entry_surface: oneOf(
      'discover_hero',
      'explore_tab',
      'spotlight',
      'notification',
      'embed',
      'legacy_app_redirect',
      'direct'
    )
  },
  newspaper_story_open: {
    page_key: oneOf(
      'front',
      'community',
      'notices',
      'scores',
      'marketplace',
      'other'
    ),
    story_category: oneOf(
      'announcement',
      'subject',
      'daily_reflection',
      'build_release',
      'build_collaboration',
      'shared_prompt',
      'public_chat',
      'ai_card_sale',
      'daily_reward',
      'wordle',
      'grammarbles',
      'roundup',
      'other'
    ),
    open_mode: oneOf('drawer', 'route')
  },
  newspaper_archive_open: {
    action: oneOf(
      'open_drawer',
      'select_edition',
      'switch_revision',
      'back_to_today'
    ),
    day_index: number
  },
  recommendation_outcome: {
    action: oneOf('note', 'recommend', 'boost'),
    result: oneOf(
      'awarded',
      'already_awarded',
      'saved',
      'denied',
      'unlocked',
      'pending',
      'no_note'
    ),
    boost_tier: boostTier
  },
  wand_action: {
    surface,
    action: oneOf('open', 'accept'),
    persona: oneOf('zero', 'ciel')
  },
  arena_exam_complete: { mode: oneOf('timed', 'untimed') },
  word_battle_complete: { result: oneOf('win', 'loss') },
  grammarbles_quest_complete: { result: oneOf('complete') },
  ai_card_action: { action: oneOf('flip', 'distill', 'burn') },
  trade_action: {
    action: oneOf(
      'accept',
      'list',
      'buy',
      'forge',
      'bid',
      'instant_sell',
      'feed_sale',
      'feed_listing',
      'feed_wanted'
    )
  },
  onboarding_step: {
    flow: oneOf('tour', 'topic_tour', 'parent_dashboard'),
    step: oneOf('start', 'finish', 'loaded')
  }
};
export type AnalyticsEventName = keyof typeof analyticsEventSchemas;
type Schema<K extends AnalyticsEventName> = (typeof analyticsEventSchemas)[K];
type Value<F> = F extends (v: unknown) => infer V
  ? Exclude<V, undefined>
  : never;
// Older components receive string categories from the API. Validate those at
// runtime while enforcing the event's field names and primitive shapes here.
type Input<V> = V extends string ? string : V;
type Fields<K extends AnalyticsEventName> = {
  [P in keyof Schema<K>]?: Input<Value<Schema<K>[P]>> | null;
};
type RequiredFields<K extends AnalyticsEventName> = {
  [P in keyof Schema<K>]: Value<Schema<K>[P]>;
};
type TerminalEvent =
  | 'spotlight_browse'
  | 'spotlight_shown'
  | 'discover_select'
  | 'explore_navigate'
  | 'newspaper_read'
  | 'newspaper_story_open'
  | 'newspaper_archive_open'
  | 'wand_action'
  | 'arena_exam_complete'
  | 'word_battle_complete'
  | 'grammarbles_quest_complete'
  | 'trade_action'
  | 'ai_card_action'
  | 'onboarding_step'
  | 'pass_parent_request'
  | 'pass_trial_start';
type Ecommerce = ReturnType<typeof passOffer> & { audience: 'public' | 'beta' };
export type EventPayload<K extends AnalyticsEventName> =
  K extends 'begin_checkout'
    ? [Ecommerce & { flow: 'self' | 'guardian' | 'upgrade' }]
    : K extends 'view_item'
      ? [Ecommerce]
      : K extends TerminalEvent
        ? [RequiredFields<K>]
        : K extends 'recommendation_outcome'
          ? [Omit<RequiredFields<K>, 'boost_tier'> & { boost_tier?: number }]
          : keyof Schema<K> extends never
            ? []
            : [params?: Fields<K>];
export function validateEvent(name: AnalyticsEventName, raw: unknown) {
  if (!Object.prototype.hasOwnProperty.call(analyticsEventSchemas, name))
    return null;
  const input =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result: Record<string, unknown> = {};
  for (const [key, parse] of Object.entries(analyticsEventSchemas[name])) {
    if (GA4_RESERVED_ATTRIBUTION_KEYS.has(key)) continue;
    const value = parse(input[key]);
    if (value !== undefined) result[key] = value;
  }
  if (
    (name === 'view_item' || name === 'begin_checkout') &&
    (!result.currency ||
      !result.items ||
      result.value === undefined ||
      result.value !== items(input.items)?.[0].price ||
      (name === 'begin_checkout' && !result.flow))
  )
    return null;
  return result;
}
export const countBand = (n: number) =>
  n >= 3 ? '3_plus' : n === 2 ? '2' : n === 1 ? '1' : '0';

export function recommendationResult(reward?: {
  status?: string;
  alreadyAwarded?: boolean;
  rejectCode?: string | null;
}) {
  if (reward?.status === 'awarded')
    return reward.alreadyAwarded ? 'already_awarded' : 'awarded';
  if (reward?.status === 'rejected' || reward?.rejectCode) return 'denied';
  if (reward?.status === 'own' || reward?.status === 'skipped') return 'saved';
  if (reward?.status === 'pending') return 'pending';
}
