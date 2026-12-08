import { cloudFrontURL } from '~/constants/defaultValues';

export function galleryPictureUrl(src?: string) {
  return src ? `${cloudFrontURL}${src}` : '';
}
