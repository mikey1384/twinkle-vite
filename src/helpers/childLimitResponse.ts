export interface ChildLimitNow {
  connected: boolean;
  decides: boolean;
  state: {
    phase: 'open' | 'soon' | 'finishing' | 'stopped';
    reason: 'time' | 'bedtime' | 'pause' | null;
    // in seconds
    closesAt: number | null;
    opensAt: number | null;
  };
  limits: Array<{
    linkId: number;
    parentName: string;
    limit: { dailyMinutes: number | null; bedtimeStart: number | null; bedtimeEnd: number | null };
    answer: '' | 'yes' | 'no';
    on: boolean;
  }>;
  settings: Array<{
    linkId: number;
    parentName: string;
    kind: 'chat' | 'pause';
    value: 'friends' | 'off' | 'on';
    answer: '' | 'yes' | 'no';
    on: boolean;
  }>;
  // the chat rule that counts now
  chat: '' | 'friends' | 'off';
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nullableNumber(value: unknown) {
  return value === null || Number.isFinite(value);
}

function validState(state: unknown): state is ChildLimitNow['state'] {
  return (
    record(state) &&
    (state.phase === 'open' ||
      state.phase === 'soon' ||
      state.phase === 'finishing' ||
      state.phase === 'stopped') &&
    (state.reason === null ||
      state.reason === 'time' ||
      state.reason === 'bedtime' ||
      state.reason === 'pause') &&
    nullableNumber(state.closesAt) &&
    nullableNumber(state.opensAt)
  );
}

function rule(item: unknown): item is Record<string, unknown> {
  return (
    record(item) &&
    Number.isSafeInteger(item.linkId) &&
    typeof item.parentName === 'string' &&
    typeof item.on === 'boolean' &&
    (item.answer === '' || item.answer === 'yes' || item.answer === 'no')
  );
}

// Disconnection ends polling. Only accept the unrestricted state the server
// sends when there is no parent link, or a bad reply could strand the member.
function disconnectedState(state: ChildLimitNow['state']) {
  return (
    state.phase === 'open' &&
    state.reason === null &&
    state.closesAt === null &&
    state.opensAt === null
  );
}

function validLimits(value: unknown): value is ChildLimitNow {
  return (
    record(value) &&
    typeof value.connected === 'boolean' &&
    typeof value.decides === 'boolean' &&
    validState(value.state) &&
    (value.chat === '' || value.chat === 'off' || value.chat === 'friends') &&
    Array.isArray(value.limits) &&
    Array.isArray(value.settings) &&
    (value.connected ||
      (disconnectedState(value.state) &&
        value.chat === '' &&
        !value.decides &&
        value.limits.length === 0 &&
        value.settings.length === 0)) &&
    value.limits.every(
      (item) =>
        rule(item) &&
        record(item.limit) &&
        nullableNumber(item.limit.dailyMinutes) &&
        nullableNumber(item.limit.bedtimeStart) &&
        nullableNumber(item.limit.bedtimeEnd)
    ) &&
    value.settings.every(
      (item) =>
        rule(item) &&
        ((item.kind === 'chat' && (item.value === 'friends' || item.value === 'off')) ||
          (item.kind === 'pause' && item.value === 'on'))
    )
  );
}

export function readChildLimits(value: unknown): ChildLimitNow {
  if (!validLimits(value)) throw new Error('Could not load limits. Please try again.');
  return value;
}

export function readChildTime(value: unknown): ChildLimitNow | null {
  // /limits/time explicitly exempts standalone Lumine app sessions. Only that
  // endpoint returns this compact disconnected reply without any parent rules.
  if (
    record(value) &&
    value.connected === false &&
    validState(value.state) &&
    disconnectedState(value.state) &&
    value.limits === undefined &&
    value.settings === undefined &&
    value.decides === undefined &&
    value.chat === undefined
  )
    return null;
  return readChildLimits(value);
}
