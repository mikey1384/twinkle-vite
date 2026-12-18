import request from './axiosInstance';
import URL from '~/constants/URL';
import { RequestHelpers } from '~/types';

export default function newspaperRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  return {
    async getNewspaperCurrent() {
      try {
        const { data } = await request.get(`${URL}/newspaper/current`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async listNewspaperEditions({
      limit,
      cursor
    }: {
      limit?: number;
      cursor?: number | string | null;
    } = {}) {
      try {
        const { data } = await request.get(`${URL}/newspaper/editions`, {
          ...auth(),
          params: {
            ...(limit != null ? { limit } : {}),
            ...(cursor != null ? { cursor } : {})
          }
        });
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async getNewspaperEdition({
      dayIndex,
      revisionNumber,
      includeYesterday
    }: {
      dayIndex: number;
      revisionNumber?: number | null;
      includeYesterday?: boolean;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/newspaper/editions/${dayIndex}`,
          {
            ...auth(),
            params: {
              ...(revisionNumber != null ? { revision: revisionNumber } : {}),
              ...(includeYesterday ? { includeYesterday: '1' } : {})
            }
          }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },

    async generateNewspaperEdition({
      refresh = false
    }: {
      refresh?: boolean;
    } = {}) {
      const { data } = await request.post(
        `${URL}/newspaper/generate`,
        { refresh },
        auth()
      );
      return data;
    },

    async getNewspaperNotificationPreferences() {
      const { data } = await request.get(
        `${URL}/newspaper/notification-preferences`,
        auth()
      );
      return data;
    },

    async updateNewspaperNotificationPreferences(updates: {
      newEdition?: boolean;
      frontPageFeature?: boolean;
      quotedComment?: boolean;
    }) {
      const { data } = await request.put(
        `${URL}/newspaper/notification-preferences`,
        updates,
        auth()
      );
      return data;
    },

    async getNewspaperPoll({
      dayIndex,
      includeYesterday
    }: {
      dayIndex: number;
      includeYesterday?: boolean;
    }) {
      const { data } = await request.get(
        `${URL}/newspaper/editions/${dayIndex}/poll`,
        {
          ...auth(),
          params: includeYesterday ? { includeYesterday: '1' } : {}
        }
      );
      return data;
    },

    async voteNewspaperPoll({
      dayIndex,
      optionIndex,
      includeYesterday = false
    }: {
      dayIndex: number;
      optionIndex: number;
      includeYesterday?: boolean;
    }) {
      const { data } = await request.post(
        `${URL}/newspaper/editions/${dayIndex}/poll/vote`,
        { optionIndex, includeYesterday },
        auth()
      );
      return data;
    },

    async setNewspaperPollQuestion({
      dayIndex,
      question,
      options,
      includeYesterday = false
    }: {
      dayIndex: number;
      question: string;
      options: string[];
      includeYesterday?: boolean;
    }) {
      const { data } = await request.put(
        `${URL}/newspaper/editions/${dayIndex}/poll/question`,
        { question, options, includeYesterday },
        auth()
      );
      return data;
    }
  };
}
