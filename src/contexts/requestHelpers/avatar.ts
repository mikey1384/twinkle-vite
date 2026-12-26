import request from './axiosInstance';
import URL from '~/constants/URL';
import {
  bindRequestToRequiredAccount,
  isAccountChangedError
} from '~/helpers/authTokenIdentity';
import type { AvatarDesign, FrameChoice } from '~/components/Avatar/catalog';

// Every request is bound to the member whose editor is open: another tab
// signing in as someone else never loads or changes that person's avatar here.
export default function avatarRequestHelpers({
  auth,
  handleError
}: {
  auth: () => any;
  handleError: (error: unknown) => Promise<never>;
}) {
  return {
    async loadMyAvatar(userId: number) {
      try {
        const binding = bindRequestToRequiredAccount(auth, userId);
        const { data } = await request.get(
          `${URL}/user/avatar`,
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async saveMyAvatar({
      userId,
      design
    }: {
      userId: number;
      design: AvatarDesign;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, userId);
        const { data } = await request.put(
          `${URL}/user/avatar`,
          { design },
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    // Photo or avatar as the profile picture, and the hover effect
    async saveAvatarShown({
      userId,
      shows,
      hover,
      hoverTransition,
      frameStyle
    }: {
      userId: number;
      shows?: 'photo' | 'avatar';
      hover?: 'off' | 'stay' | 'peek';
      hoverTransition?: 'fade' | 'flip' | 'pixels';
      frameStyle?: 'match' | 'painted' | 'pixel';
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, userId);
        const { data } = await request.put(
          `${URL}/user/avatar/shown`,
          { shows, hover, hoverTransition, frameStyle },
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async saveAvatarFrame({
      userId,
      choice
    }: {
      userId: number;
      choice: FrameChoice;
    }) {
      try {
        const binding = bindRequestToRequiredAccount(auth, userId);
        const { data } = await request.put(
          `${URL}/user/avatar/frame`,
          { choice },
          binding.config
        );
        binding.assertStillBound();
        return data;
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    }
  };
}
