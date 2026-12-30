import request from './axiosInstance';
import URL from '~/constants/URL';
import { RequestHelpers } from '~/types';
import { trackEvent } from '~/helpers/analytics';
import {
  emitPromptStudioCloneConfirmed,
  emitSystemPromptTopicUpdated
} from '~/constants/systemPrompt';

export default function missionRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  return {
    async approveGrammarQuestion({
      questionId,
      isApproved
    }: {
      questionId: number;
      isApproved: boolean;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/grammar/question/approve?isApproved=${isApproved}`,
          { questionId },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteGrammarQuestion(questionId: number) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/mission/grammar/question?questionId=${questionId}`,
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async checkMissionStatus(missionId: number) {
      try {
        const {
          data: { filePath, feedback, status, reviewer, reviewTimeStamp }
        } = await request.get(
          `${URL}/mission/status?missionId=${missionId}`,
          auth()
        );
        return Promise.resolve({
          filePath,
          feedback,
          status,
          reviewer,
          reviewTimeStamp
        });
      } catch (error) {
        return handleError(error);
      }
    },
    async editGrammarQuestion({
      leftSideText,
      rightSideText,
      correctChoice,
      wrongChoice1,
      wrongChoice2,
      wrongChoice3,
      questionId
    }: {
      leftSideText: string;
      rightSideText: string;
      correctChoice: string;
      wrongChoice1: string;
      wrongChoice2: string;
      wrongChoice3: string;
      questionId: number;
    }) {
      try {
        const {
          data: { question }
        } = await request.put(
          `${URL}/mission/grammar/question`,
          {
            leftSideText,
            rightSideText,
            correctChoice,
            wrongChoice1,
            wrongChoice2,
            wrongChoice3,
            questionId
          },
          auth()
        );
        return Promise.resolve(question);
      } catch (error) {
        return handleError(error);
      }
    },
    async formatCode(code: string) {
      try {
        const {
          data: { formattedCode }
        } = await request.put(`${URL}/mission/formatCode`, { code });
        return Promise.resolve(formattedCode);
      } catch (error) {
        return handleError(error);
      }
    },
    async lintCode(code: string) {
      try {
        const {
          data: { results }
        } = await request.post(`${URL}/mission/lintCode`, { code });
        return Promise.resolve(results);
      } catch (error) {
        return handleError(error);
      }
    },
    async processAst(ast: string) {
      try {
        const {
          data: { result }
        } = await request.post(`${URL}/mission/processAst`, {
          ast
        });
        return Promise.resolve(result);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGitHubData(code: string) {
      try {
        const {
          data: { githubUsername }
        } = await request.get(`${URL}/mission/github?code=${code}`, auth());
        return Promise.resolve(githubUsername);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarAttempts() {
      try {
        const { data } = await request.get(
          `${URL}/mission/grammar/attempt`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreGrammarAttempts({
      activeTab,
      lastTimeStamp
    }: {
      activeTab: string;
      lastTimeStamp: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/mission/grammar/attempt/more?activeTab=${activeTab}&lastTimeStamp=${lastTimeStamp}`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarCategories() {
      try {
        const {
          data: { categories, categoryObj }
        } = await request.get(`${URL}/mission/grammar/category`, auth());
        return Promise.resolve({ categories, categoryObj });
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteGrammarCategory(category: string) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/mission/grammar/category?category=${category}`,
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarCategoryQuestions(category: string) {
      try {
        const {
          data: { questions }
        } = await request.get(
          `${URL}/mission/grammar/category/questions?category=${category}`,
          auth()
        );
        return Promise.resolve(questions);
      } catch (error) {
        return handleError(error);
      }
    },
    async editGrammarCategory({
      category,
      newCategory
    }: {
      category: string;
      newCategory: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/grammar/category`,
          { category, newCategory },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadGrammarCategory(category: string) {
      try {
        await request.post(
          `${URL}/mission/grammar/category`,
          { category },
          auth()
        );
        return Promise.resolve();
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGrammarQuestions({
      activeTab,
      lastQuestionId
    }: {
      activeTab: string;
      lastQuestionId: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/mission/grammar/question?activeTab=${activeTab}${
            lastQuestionId ? `&lastQuestionId=${lastQuestionId}` : ''
          }`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async updateGrammarQuestionCategory({
      questionId,
      category
    }: {
      questionId: number;
      category: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/grammar/question/category`,
          { questionId, category },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMission({
      missionId,
      isTask
    }: {
      missionId: number;
      isTask: boolean;
    }) {
      try {
        const {
          data: { page, myAttempts }
        } = await request.get(
          `${URL}/mission/page?missionId=${missionId}${
            isTask ? '&isTask=1' : ''
          }`,
          auth()
        );
        return Promise.resolve({ page, myAttempts });
      } catch (error) {
        return handleError(error);
      }
    },
    async updateMissionData(missionId: number) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/page/update`,
          { missionId },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMissionRankings(missionId: number) {
      try {
        const { data } = await request.get(
          `${URL}/mission/ranking?missionId=${missionId}&_t=${Date.now()}`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMissionAttempts({
      activeTab,
      lastAttemptId,
      lastAttemptReviewTimeStamp
    }: {
      activeTab: string;
      lastAttemptId: number;
      lastAttemptReviewTimeStamp: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/mission/attempt?activeTab=${activeTab}${
            lastAttemptId ? `&lastAttemptId=${lastAttemptId}` : ''
          }${
            lastAttemptReviewTimeStamp
              ? `&lastAttemptReviewTimeStamp=${lastAttemptReviewTimeStamp}`
              : ''
          }`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMissionAttemptsForPage({
      activeTab,
      missionId,
      lastAttemptId,
      lastAttemptReviewTimeStamp
    }: {
      activeTab: string;
      missionId: number;
      lastAttemptId: number;
      lastAttemptReviewTimeStamp: number;
    }) {
      try {
        const { data } = await request.get(
          `${URL}/mission/page/attempt?activeTab=${activeTab}&missionId=${missionId}${
            lastAttemptId ? `&lastAttemptId=${lastAttemptId}` : ''
          }${
            lastAttemptReviewTimeStamp
              ? `&lastAttemptReviewTimeStamp=${lastAttemptReviewTimeStamp}`
              : ''
          }`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadLockedFeatures() {
      try {
        const { data } = await request.get(`${URL}/mission/locked-features`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async openPromo(promo: string) {
      try {
        const { data } = await request.post(`${URL}/mission/promo`, { promo }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMakerMission() {
      try {
        const { data } = await request.get(`${URL}/mission/maker`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async lookAtMakerApp(body: { buildId: number; wrong?: string }) {
      try {
        const { data } = await request.post(`${URL}/mission/maker/look`, body, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async submitMakerGoal(goal: string) {
      try {
        const { data } = await request.post(`${URL}/mission/maker/goal`, { goal }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async chooseMakerPush(index: number) {
      try {
        const { data } = await request.post(`${URL}/mission/maker/choose`, { index }, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async checkMakerApp(body: { note?: string }) {
      try {
        const { data } = await request.post(`${URL}/mission/maker/check`, body, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async claimMakerRewards() {
      try {
        const { data } = await request.post(`${URL}/mission/maker/claim`, {}, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMemberMission(missionType: string) {
      try {
        const { data } = await request.get(`${URL}/mission/chapters/${missionType}`, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async startMemberChapter({ missionType, key }: { missionType: string; key: string }) {
      try {
        const { data } = await request.post(`${URL}/mission/chapters/${missionType}/${key}/start`, {}, auth());
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async finishMemberChapter({ missionType, key, answer }: { missionType: string; key: string; answer: any }) {
      try {
        const { data } = await request.post(`${URL}/mission/chapters/${missionType}/${key}/finish`, { answer }, auth());
        return data;
      } catch (error: any) {
        const { wrong, hints, odd, tasks } = error?.response?.data || {};
        return handleError(error).catch((e: any) => Promise.reject({ ...e, wrong, hints, odd, tasks }));
      }
    },
    async loadMissionList() {
      try {
        const { data } = await request.get(`${URL}/mission`, auth());
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMissionTypeIdHash() {
      try {
        const { data } = await request.get(`${URL}/mission/typeIdHash`, auth());
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadGoogleMissionQuestions({ missionId }: { missionId: number }) {
      try {
        const { data } = await request.get(
          `${URL}/mission/question?missionId=${missionId}`,
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async updateCurrentMission(missionId: number) {
      try {
        await request.put(
          `${URL}/mission/current`,
          { missionId: Number(missionId) },
          auth()
        );
        return Promise.resolve();
      } catch (error) {
        return handleError(error);
      }
    },
    async updateMissionStatus({
      missionType,
      newStatus
    }: {
      missionType: string;
      newStatus: { [key: string]: any };
    }) {
      try {
        await request.put(
          `${URL}/user/state/mission`,
          { missionType, newStatus },
          auth()
        );
        return Promise.resolve();
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadGoogleQuestion({
      missionId,
      questionText
    }: {
      missionId: number;
      questionText: string;
    }) {
      try {
        const {
          data: { alreadyExists, questionId, question }
        } = await request.post(
          `${URL}/mission/google/question`,
          { missionId, questionText },
          auth()
        );
        return Promise.resolve({ alreadyExists, question, questionId });
      } catch (error) {
        return handleError(error);
      }
    },
    async approveGoogleQuestion(questionId: number) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/google/question/approve`,
          { questionId },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async disapproveGoogleQuestion(questionId: number) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/google/question/disapprove`,
          { questionId },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async deleteGoogleQuestion(questionId: number) {
      try {
        const {
          data: { success }
        } = await request.delete(
          `${URL}/mission/google/question?questionId=${questionId}`,
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadGrammarQuestion({
      leftSideText,
      rightSideText,
      correctChoice,
      wrongChoice1,
      wrongChoice2,
      wrongChoice3
    }: {
      leftSideText: string;
      rightSideText: string;
      correctChoice: string;
      wrongChoice1: string;
      wrongChoice2: string;
      wrongChoice3: string;
    }) {
      try {
        const {
          data: { alreadyExists, question }
        } = await request.post(
          `${URL}/mission/grammar/question`,
          {
            leftSideText,
            rightSideText,
            correctChoice,
            wrongChoice1,
            wrongChoice2,
            wrongChoice3
          },
          auth()
        );
        return Promise.resolve({ alreadyExists, question });
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadGrammarAttempt({
      result,
      questionId
    }: {
      result: boolean;
      questionId: number;
    }) {
      try {
        await request.post(
          `${URL}/mission/grammar/attempt`,
          { result, questionId },
          auth()
        );
        return Promise.resolve();
      } catch (error) {
        return handleError(error);
      }
    },
    async runSystemPromptPreview({
      promptTitle,
      systemPrompt,
      messages
    }: {
      promptTitle: string;
      systemPrompt: string;
      messages: { role: string; content: string }[];
    }) {
      try {
        const { data } = await request.post(
          `${URL}/mission/systemPrompt/chat`,
          {
            promptTitle,
            systemPrompt,
            messages
          },
          auth()
        );
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async applySystemPromptToAIChat({
      promptTitle,
      systemPrompt,
      target,
      topicId,
      emitRefreshEvent = true
    }: {
      promptTitle: string;
      systemPrompt: string;
      target: 'zero' | 'ciel';
      topicId?: number;
      emitRefreshEvent?: boolean;
    }) {
      try {
        const { data } = await request.post(
          `${URL}/mission/systemPrompt/apply`,
          {
            promptTitle,
            systemPrompt,
            target,
            topicId
          },
          auth()
        );
        if (emitRefreshEvent) {
          emitSystemPromptTopicUpdated({
            topicId: data?.topicId,
            channelId: data?.channelId
          });
        }
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async cloneSharedSystemPrompt({
      sharedTopicId,
      target
    }: {
      sharedTopicId: number;
      target: 'zero' | 'ciel';
    }) {
      try {
        const { data } = await request.post(
          `${URL}/mission/systemPrompt/cloneShared`,
          {
            sharedTopicId,
            target
          },
          auth()
        );
        if (
          typeof data?.subjectId === 'number' &&
          typeof data?.channelId === 'number'
        ) {
          emitPromptStudioCloneConfirmed({
            sharedTopicId,
            topicId: data.subjectId,
            channelId: data.channelId
          });
        }
        return Promise.resolve(data);
      } catch (error) {
        return handleError(error);
      }
    },
    async loadSystemPromptProgress() {
      try {
        const {
          data: { progress }
        } = await request.get(`${URL}/mission/systemPrompt/progress`, auth());
        return Promise.resolve(progress);
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadMissionAttempt({
      missionId,
      attempt
    }: {
      missionId: number;
      attempt: object;
    }) {
      try {
        const {
          data: { success, newXpAndRank, newCoins, deduped }
        } = await request.post(
          `${URL}/mission/attempt`,
          {
            missionId: Number(missionId),
            attempt
          },
          auth()
        );
        // deduped means the mission was already passed before this request —
        // not a new completion.
        if (success && !deduped && (attempt as any)?.status === 'pass') {
          trackEvent('mission_complete', { mission_id: Number(missionId) });
        }
        return Promise.resolve({ success, newXpAndRank, newCoins });
      } catch (error) {
        return handleError(error);
      }
    },
    async uploadMissionFeedback({
      attemptId,
      feedback,
      status
    }: {
      attemptId: number;
      feedback: string;
      status: string;
    }) {
      try {
        const {
          data: { success }
        } = await request.put(
          `${URL}/mission/attempt`,
          {
            attemptId,
            feedback,
            status
          },
          auth()
        );
        return Promise.resolve(success);
      } catch (error) {
        return handleError(error);
      }
    }
  };
}
