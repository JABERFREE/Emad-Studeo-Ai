export type StudioTab =
  | 'text-to-image'
  | 'image-edit'
  | 'text-to-video'
  | 'image-to-video'
  | 'video-edit'
  | 'gallery';

export type ImageQuality = 'standard' | '1K' | '2K' | '4K';

export type ImageAspectRatio =
  | '16:9'
  | '1:1'
  | '9:16'
  | '4:3'
  | '3:4'
  | '21:9';

export type VideoAspectRatio = '16:9' | '9:16';
export type VideoResolution = '360p' | '720p' | '1080p';

export interface MediaAsset {
  id: string;
  kind: 'image' | 'video';
  url: string;
  mimeType: string;
  prompt: string;
  sourceMode: StudioTab;
  createdAt: number;
  aspectRatio?: string;
  durationSeconds?: number;
  resolution?: string;
  quality?: string;
  interactionId?: string;
  costUnits?: number;
  isShowcase?: boolean;
  title?: string;
}

export interface CreditPack {
  id: string;
  name: string;
  subtitle: string;
  units: number;
  priceLabel: string;
  extraSecondsEstimate: number;
  featured?: boolean;
}

export interface CreditTransaction {
  id: string;
  type: 'purchase' | 'spend';
  units: number;
  label: string;
  timestamp: number;
}

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  blur: number;
  rotation: number;
  flipX: boolean;
}

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  blur: 0,
  rotation: 0,
  flipX: false,
};
