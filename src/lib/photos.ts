/**
 * Default site photography (women's training, modest athletic wear).
 * Source: Unsplash (Unsplash License: free for commercial use, no attribution required).
 * The admin can replace hero/coach photos from Settings → site content (hero_photo, coach_photo).
 */
export type SitePhoto = { src: string; ar: string; en: string; credit: string };

const u = (id: string) => `https://images.unsplash.com/photo-${id}`;

export const PHOTOS = {
  hero: { src: u("1750698544894-1f012e37e5e6"), ar: "متدربة بالحجاب تتمرّن على جهاز الكيبل", en: "A woman in a hijab training on the cable machine", credit: "Assomyron · Unsplash" },
  coach: { src: u("1750698544798-9a84bd76e919"), ar: "متدربتان بثقة داخل الجيم", en: "Two women standing confidently in the gym", credit: "Assomyron · Unsplash" },
  login: { src: u("1750698544869-8ba9f5f0b720"), ar: "متدربتان بالجيم بإضاءة خافتة", en: "Two women in a dimly lit gym", credit: "Assomyron · Unsplash" },
  strip: [
    { src: u("1750698544885-d132f9745954"), ar: "متدربتان بين الأوزان", en: "Two women among the weights", credit: "Assomyron · Unsplash" },
    { src: u("1578704311507-15aa141d9a8e"), ar: "إطالة قبل التمرين", en: "Stretching before the session", credit: "Unsplash" },
    { src: u("1584863431255-3997371dcc01"), ar: "تمرين بالدمبلز", en: "Dumbbell training", credit: "Unsplash" },
    { src: u("1750698544794-bf1cd7038f92"), ar: "فريق واحد", en: "One team", credit: "Assomyron · Unsplash" },
  ],
} satisfies Record<string, SitePhoto | SitePhoto[]>;
