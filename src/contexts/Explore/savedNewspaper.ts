import type { NormalizedNewspaperEdition } from '~/containers/Newspaper/helpers';

// One newspaper edition as last shown. Explore keeps them by viewer, and by
// the day and run the link asked for (newspaperEditionKey), so coming back
// shows the same paper at the same place.
export interface SavedNewspaperEdition {
  edition: NormalizedNewspaperEdition | null;
  todayDayIndex: number | null;
  generationStatus: string;
  revisions: any[];
  selectedRevisionNumber: number | null;
  poll: any;
}
