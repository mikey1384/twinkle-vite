// What a member's first words turn into when a project starts on Lumine's page.
export const HELP_ME_THINK = 'Help me think of something to make!';

// Said to Lumine along with the first message; the member doesn't see it.
const NAME_LATER =
  'This project was just started from your own page, where the member typed their idea without choosing a name. The project title is only the first words they typed, so never treat it as their choice. Once there is something they can try, suggest one fitting name in a short sentence and say they can change the title with Edit details in the project menu. You cannot change it yourself.';
const THINK_TOGETHER =
  'The member pressed "Help me think of one": they have no idea yet. Do not build, write files or plan yet. In one or two short friendly sentences, ask what they like doing and whether something bugs them that an app could fix. The idea should come from their answers, not from you.';

export function lumineStart(idea: string) {
  const text = idea.trim();
  return text
    ? { prompt: text, context: NAME_LATER }
    : { prompt: HELP_ME_THINK, context: `${THINK_TOGETHER}\n\n${NAME_LATER}` };
}

// The member's own projects. The server sends them latest work first, without
// branches.
export function projectsToContinue(builds: any[], userId: number) {
  return (Array.isArray(builds) ? builds : [])
    .filter(
      (build) =>
        Number(build?.id) > 0 && Number(build?.userId) === Number(userId)
    )
    .slice(0, 3);
}

export function workedAt(build: any) {
  return Number(
    build?.lastActivityAt || build?.updatedAt || build?.createdAt || 0
  );
}
