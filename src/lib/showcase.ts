import { MediaAsset } from './types';

export const SHOWCASE_ASSETS: MediaAsset[] = [
  {
    id: 'showcase-desert-architecture',
    kind: 'image',
    url: '/src/assets/images/showcase_desert_architecture_1797274588800.jpg',
    mimeType: 'image/jpeg',
    title: 'جناح الحجر الرملي عند الغروب',
    prompt:
      'جناح معماري حديث من الحجر الرملي في وادٍ صحراوي هادئ وقت الساعة الذهبية مع ظلال طويلة درامية وإضاءة شمس دافئة بعدسة سينمائية 35 مم',
    sourceMode: 'text-to-image',
    createdAt: 1734170400000,
    aspectRatio: '16:9',
    quality: '2K',
    isShowcase: true,
  },
  {
    id: 'showcase-saxophonist-portrait',
    kind: 'image',
    url: '/src/assets/images/showcase_portrait_cinema_1797274590698.jpg',
    mimeType: 'image/jpeg',
    title: 'بورتريه عازف السكسفون',
    prompt:
      'بورتريه استوديو سينمائي عالي التباين لعازف جاز يحمل سكسفون نحاسياً في إضاءة دافئة خافتة وخلفية فحمية داكنة مع ملمس فيلم 35 مم',
    sourceMode: 'text-to-image',
    createdAt: 1734170300000,
    aspectRatio: '3:4',
    quality: '2K',
    isShowcase: true,
  },
  {
    id: 'showcase-coastal-cliffs',
    kind: 'image',
    url: '/src/assets/images/showcase_coastal_motion_1797274590911.jpg',
    mimeType: 'image/jpeg',
    title: 'أمواج البازلت عند الفجر',
    prompt:
      'لقطة سينمائية واسعة لأمواج المحيط الداكنة وهي ترتطم بصخور البازلت البركانية وسط ضباب الفجر الخفيف بألوان هادئة وعدسة أنامورفيك',
    sourceMode: 'text-to-image',
    createdAt: 1734170200000,
    aspectRatio: '16:9',
    quality: '2K',
    isShowcase: true,
  },
  {
    id: 'showcase-ceramic-coffee',
    kind: 'image',
    url: '/src/assets/images/showcase_still_life_coffee_1797274590569.jpg',
    mimeType: 'image/jpeg',
    title: 'طبيعة صامتة: قهوة ونحاس',
    prompt:
      'تصوير طبيعة صامتة فاخر لإبريق قهوة خزفي داكن وصينية نحاسية مطروقة على حجر أردوازي مع ضوء نافذة جانبي حاد وظلال هندسية دافئة',
    sourceMode: 'text-to-image',
    createdAt: 1734170100000,
    aspectRatio: '1:1',
    quality: '2K',
    isShowcase: true,
  },
];

export const IMAGE_STYLE_PRESETS = [
  { id: 'none', label: 'طبيعي حر', prompt: '' },
  {
    id: 'cinema',
    label: 'سينمائي 35 مم',
    prompt: 'cinematic 35mm anamorphic film still, natural depth of field, subtle film grain, rich shadow detail',
  },
  {
    id: 'editorial',
    label: 'فوتوغرافي تحريري',
    prompt: 'editorial Leica photography, crisp textures, authentic directional studio lighting, refined color grading',
  },
  {
    id: 'architecture',
    label: 'معماري فاخر',
    prompt: 'architectural digest photography, crisp geometric lines, natural golden hour illumination, ultra-detailed materials',
  },
  {
    id: 'oil',
    label: 'رسم زيتي فني',
    prompt: 'museum-grade expressive oil painting on canvas, visible rich brushwork, chiaroscuro lighting',
  },
  {
    id: '3d',
    label: 'تصميم ثلاثي الأبعاد',
    prompt: 'photorealistic physically based 3D studio render, refined matte materials, soft global illumination',
  },
];

export const MOTION_PRESETS = [
  {
    id: 'slow-push',
    label: 'تقدّم بطيء للكاميرا',
    text: 'حركة كاميرا سينمائية بطيئة وسلسة نحو الأمام مع تفاصيل طبيعية في الضوء والظلال',
  },
  {
    id: 'aerial-pan',
    label: 'استعراض جوي واسع',
    text: 'حركة كاميرا جوية انسيابية بطيئة تنساب فوق المشهد بعمق سينمائي',
  },
  {
    id: 'ambient-life',
    label: 'حركة حيوية هادئة',
    text: 'ثبات الكاميرا مع حركة طبيعية ناعمة للرياح وانعكاسات الضوء والغبار المتطاير في الهواء',
  },
  {
    id: 'orbit',
    label: 'دوران سينمائي',
    text: 'دوران دائري ناعم وبطيء للكاميرا حول العنصر الرئيسي مع إضاءة متغيرة بدقة',
  },
];
